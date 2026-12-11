"""Train the Smart Farmer AI leaf disease classifier and export it to ONNX.

Transfer learning: an ImageNet-pretrained MobileNetV2 (frozen) extracts features,
and a small softmax head is trained on PlantVillage leaf photos. The exported
ONNX model takes a float32 NHWC tensor [1, 160, 160, 3] of RGB values 0-255
(preprocessing is inside the model) and returns class probabilities.

Usage (from the repository root, after getting the dataset, see README.md):
    pip install -r ml/disease_classifier/requirements.txt
    python ml/disease_classifier/train.py --data <PlantVillage-Dataset>/raw/color --per-class 150
"""
import argparse
import base64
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


def load_images(data_dir, per_class):
    classes = sorted(p.name for p in Path(data_dir).iterdir() if p.is_dir())
    rng = random.Random(SEED)
    x, y = [], []
    for index, name in enumerate(classes):
        files = sorted(f for f in (Path(data_dir) / name).iterdir() if f.suffix.lower() in {".jpg", ".jpeg", ".png"})
        rng.shuffle(files)
        for f in files[:per_class]:
            image = Image.open(f).convert("RGB").resize((SIZE, SIZE), Image.BILINEAR)
            x.append(np.asarray(image, dtype=np.float32))
            y.append(index)
    return np.stack(x), np.array(y), classes


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True, help="Folder with one sub-folder per class (PlantVillage raw/color)")
    parser.add_argument("--per-class", type=int, default=150)
    parser.add_argument("--epochs", type=int, default=25)
    args = parser.parse_args()
    tf.keras.utils.set_random_seed(SEED)

    x, y, classes = load_images(args.data, args.per_class)
    order = np.random.default_rng(SEED).permutation(len(y))
    x, y = x[order], y[order]
    split = int(len(y) * 0.8)
    print(f"{len(y)} images, {len(classes)} classes, {split} train / {len(y) - split} held out")

    base = tf.keras.applications.MobileNetV2(input_shape=(SIZE, SIZE, 3), include_top=False, weights="imagenet", pooling="avg")
    base.trainable = False
    preprocess = tf.keras.Sequential([tf.keras.layers.Rescaling(1 / 127.5, offset=-1)])
    features = base.predict(preprocess(x), batch_size=64, verbose=0)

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
    print(f"Held-out accuracy: {held_out:.4f}, top-3: {top3:.4f}")

    inputs = tf.keras.Input(shape=(SIZE, SIZE, 3), name="image")
    outputs = head(base(preprocess(inputs), training=False), training=False)
    model = tf.keras.Model(inputs, outputs)

    import tf2onnx
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    onnx_path = OUT_DIR / "leaf-disease.onnx"
    spec = (tf.TensorSpec((1, SIZE, SIZE, 3), tf.float32, name="image"),)
    tf2onnx.convert.from_keras(model, input_signature=spec, opset=17, output_path=str(onnx_path))

    sample = x[split:split + 1]
    meta = {
        "name": "leaf-disease-mobilenetv2",
        "trainedOn": date.today().isoformat(),
        "input": {"name": "image", "shape": [1, SIZE, SIZE, 3], "layout": "NHWC RGB 0-255 float32"},
        "dataset": {"name": "PlantVillage (raw/color)", "license": "CC BY-SA 3.0", "citation": "Mohanty, Hughes, Salathe (2016) Frontiers in Plant Science 7:1419", "imagesUsed": int(len(y)), "perClass": args.per_class},
        "metrics": {"heldOutAccuracy": round(held_out, 4), "heldOutTop3": round(top3, 4), "perClassAccuracy": per_class},
        "classes": classes,
        "parityCheck": {"inputBase64": base64.b64encode(sample[0].astype(np.uint8).tobytes()).decode(), "probabilities": model.predict(sample, verbose=0)[0].round(5).tolist()},
    }
    (OUT_DIR / "leaf-disease.json").write_text(json.dumps(meta, separators=(",", ":")))
    print(f"Wrote {onnx_path} ({onnx_path.stat().st_size // 1024} KB) and leaf-disease.json")


if __name__ == "__main__":
    main()
