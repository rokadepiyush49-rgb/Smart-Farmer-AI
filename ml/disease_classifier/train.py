"""Train the Smart Farmer AI leaf disease classifier and export it to ONNX.

Transfer learning: an ImageNet-pretrained MobileNetV2 (frozen) extracts features,
and a small softmax head is trained on PlantVillage leaf photos. The exported
ONNX model takes a float32 NHWC tensor [1, 160, 160, 3] of RGB values 0-255
(preprocessing is inside the model) and returns class probabilities.

Besides PlantVillage, extra crop datasets (rice, wheat, cotton, sugarcane, black gram)
are added with --crop "Name=<folder with one sub-folder per condition>".

Usage (from the repository root, after getting the datasets, see README.md):
    pip install -r ml/disease_classifier/requirements.txt
    python ml/disease_classifier/train.py --data <PlantVillage-Dataset>/raw/color --per-class 200 \
        --crop "Rice=<rice leaf diseases dataset>" --crop "Wheat=<wheat_leaf>" ...
"""
import argparse
import base64
import hashlib
import json
import random
from datetime import date
from pathlib import Path

import numpy as np
import tensorflow as tf
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "server" / "models"
SIZE = 160
SEED = 42


# Folder names in the extra datasets that need a clearer condition name.
RENAME = {
    "bacterialblight": "Bacterial leaf blight", "brownspot": "Brown spot",
    # The rice "Leafsmut" folder holds files named BLAST*.jpg showing blast lesions, so it is labelled blast.
    "leafsmut": "Blast",
    "septoria": "Septoria leaf blotch", "stripe_rust": "Stripe (yellow) rust",
    "redrot": "Red rot", "yellow": "Yellow leaf", "leaf crinckle": "Leaf crinkle",
    "leaf hopper jassids": "Leaf hopper (jassid) damage", "leaf redding": "Leaf reddening",
}


DATASETS = [
    {"crop": "PlantVillage", "name": "PlantVillage raw/color (14 crops)", "license": "CC BY-SA 3.0", "citation": "Mohanty, Hughes, Salathe (2016) Frontiers in Plant Science 7:1419", "url": "https://github.com/spMohanty/PlantVillage-Dataset"},
    {"crop": "Rice", "name": "Rice Leaf Diseases Dataset", "license": "CC BY 4.0", "url": "https://data.mendeley.com/datasets/dwtn3c6w6p/1"},
    {"crop": "Wheat", "name": "Wheat Leaf Dataset", "license": "CC BY 4.0", "url": "https://data.mendeley.com/datasets/wgd66f8n6h/1"},
    {"crop": "Cotton", "name": "SAR-CLD-2024 cotton leaf disease dataset (original images)", "license": "CC BY 4.0", "url": "https://data.mendeley.com/datasets/b3jy2p6k8w/2"},
    {"crop": "Sugarcane", "name": "Sugarcane Leaf Disease Dataset", "license": "CC BY 4.0", "url": "https://data.mendeley.com/datasets/9424skmnrk/1"},
    {"crop": "Black gram (urad)", "name": "BPLD black gram plant leaf disease dataset", "license": "CC BY 4.0", "url": "https://data.mendeley.com/datasets/zfcv9fmrgv/3"},
]


def condition_name(folder):
    name = " ".join(w for w in folder.replace("_", " ").split() if not w.isdigit())  # "Anthracnose 230" -> "Anthracnose"
    if name.lower().startswith("healthy"):
        return "healthy"
    name = RENAME.get(folder.lower(), RENAME.get(name.lower(), name))
    return (name[0].upper() + name[1:]).replace(" ", "_")


def read_square(path):
    """Centre-crop to a square and resize, the same way the app does in the browser."""
    image = Image.open(path)
    image.draft("RGB", (SIZE * 2, SIZE * 2))
    image = image.convert("RGB")
    side = min(image.size)
    left, top = (image.width - side) // 2, (image.height - side) // 2
    return np.asarray(image.crop((left, top, left + side, top + side)).resize((SIZE, SIZE), Image.BILINEAR), dtype=np.uint8)


def class_folders(data_dir, crop=None):
    """(label, folder) pairs. PlantVillage folders are already "Crop___condition"."""
    for folder in sorted(p for p in Path(data_dir).iterdir() if p.is_dir()):
        yield (f"{crop}___{condition_name(folder.name)}" if crop else folder.name), folder


def load_images(sources, per_class):
    rng = random.Random(SEED)
    seen = set()
    groups = {}
    for label, folder in sources:
        groups.setdefault(label, []).extend(f for f in folder.rglob("*") if f.suffix.lower() in {".jpg", ".jpeg", ".png"})
    classes = sorted(groups)
    x, y, skipped = [], [], 0
    for index, label in enumerate(classes):
        files = sorted(groups[label])
        rng.shuffle(files)
        taken = 0
        for f in files:
            if taken == per_class:
                break
            data = f.read_bytes()
            digest = hashlib.sha1(data).hexdigest()
            if digest in seen:  # some datasets repeat the same photo under different names
                skipped += 1
                continue
            try:
                pixels = read_square(f)
            except Exception:
                skipped += 1
                continue
            seen.add(digest)
            x.append(pixels)
            y.append(index)
            taken += 1
    print(f"Skipped {skipped} duplicate or unreadable files")
    return np.stack(x), np.array(y), classes


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True, help="Folder with one sub-folder per class (PlantVillage raw/color)")
    parser.add_argument("--crop", action="append", default=[], help='Extra crop dataset, "Crop name=folder with one sub-folder per condition"')
    parser.add_argument("--per-class", type=int, default=200)
    parser.add_argument("--epochs", type=int, default=25)
    args = parser.parse_args()
    tf.keras.utils.set_random_seed(SEED)

    sources = list(class_folders(args.data))
    for item in args.crop:
        crop, folder = item.split("=", 1)
        sources += list(class_folders(folder, crop.strip()))
    x, y, classes = load_images(sources, args.per_class)
    order = np.random.default_rng(SEED).permutation(len(y))
    x, y = x[order], y[order]
    split = int(len(y) * 0.8)
    print(f"{len(y)} images, {len(classes)} classes, {split} train / {len(y) - split} held out")

    base = tf.keras.applications.MobileNetV2(input_shape=(SIZE, SIZE, 3), include_top=False, weights="imagenet", pooling="avg")
    base.trainable = False
    preprocess = tf.keras.Sequential([tf.keras.layers.Rescaling(1 / 127.5, offset=-1)])
    # uint8 images, features extracted in chunks to keep memory low
    features = np.concatenate([base.predict(preprocess(x[i:i + 512].astype(np.float32)), batch_size=64, verbose=0) for i in range(0, len(x), 512)])

    head = tf.keras.Sequential([
        tf.keras.Input(shape=(features.shape[1],)),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(len(classes), activation="softmax", kernel_regularizer=tf.keras.regularizers.l2(1e-4)),
    ])
    head.compile(optimizer=tf.keras.optimizers.Adam(1e-3), loss="sparse_categorical_crossentropy", metrics=["accuracy"])
    head.fit(features[:split], y[:split], validation_data=(features[split:], y[split:]), epochs=args.epochs, batch_size=64, verbose=2)
    probabilities = head.predict(features[split:], verbose=0)
    predicted = probabilities.argmax(1)
    held_out = float((predicted == y[split:]).mean())
    top3 = float(np.mean([y[split:][i] in np.argsort(p)[-3:] for i, p in enumerate(probabilities)]))
    per_class = {classes[c]: round(float((predicted[y[split:] == c] == c).mean()), 3) for c in range(len(classes)) if (y[split:] == c).any()}
    crop_of = lambda label: " ".join(label.split("___")[0].replace("_", " ").split()).rstrip(",")  # same as describeLabel in server/disease.mjs
    crops = sorted({crop_of(c) for c in classes})
    test_crop = np.array([crop_of(classes[c]) for c in y[split:]])
    per_crop = {}
    for crop in crops:
        mask = test_crop == crop
        right_crop = np.array([crop_of(classes[p]) == crop for p in predicted[mask]])
        per_crop[crop] = {"heldOut": int(mask.sum()), "accuracy": round(float((predicted[mask] == y[split:][mask]).mean()), 3), "cropIdentified": round(float(right_crop.mean()), 3)}
    print(f"Held-out accuracy: {held_out:.4f}, top-3: {top3:.4f}")
    for crop, row in per_crop.items():
        print(f"  {crop:28s} {row['accuracy']:.3f} (crop right {row['cropIdentified']:.3f}, n={row['heldOut']})")

    inputs = tf.keras.Input(shape=(SIZE, SIZE, 3), name="image")
    outputs = head(base(preprocess(inputs), training=False), training=False)
    model = tf.keras.Model(inputs, outputs)

    import tf2onnx
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    onnx_path = OUT_DIR / "leaf-disease.onnx"
    spec = (tf.TensorSpec((1, SIZE, SIZE, 3), tf.float32, name="image"),)
    tf2onnx.convert.from_keras(model, input_signature=spec, opset=17, output_path=str(onnx_path))

    sample = x[split:split + 1].astype(np.float32)
    meta = {
        "name": "leaf-disease-mobilenetv2",
        "trainedOn": date.today().isoformat(),
        "input": {"name": "image", "shape": [1, SIZE, SIZE, 3], "layout": "NHWC RGB 0-255 float32"},
        "dataset": {"name": "PlantVillage (raw/color) plus extra crop datasets", "sources": [s for s in DATASETS if s["crop"] in crops or s["crop"] == "PlantVillage"], "imagesUsed": int(len(y)), "perClass": args.per_class},
        "metrics": {"heldOutAccuracy": round(held_out, 4), "heldOutTop3": round(top3, 4), "heldOutImages": int(len(y) - split), "perCropAccuracy": per_crop, "perClassAccuracy": per_class},
        "classes": classes,
        "parityCheck": {"inputBase64": base64.b64encode(sample[0].astype(np.uint8).tobytes()).decode(), "probabilities": model.predict(sample, verbose=0)[0].round(5).tolist()},
    }
    (OUT_DIR / "leaf-disease.json").write_text(json.dumps(meta, separators=(",", ":")))
    print(f"Wrote {onnx_path} ({onnx_path.stat().st_size // 1024} KB) and leaf-disease.json")


if __name__ == "__main__":
    main()
