# Leaf disease classifier

A first-check image model for the Check your crop screen. It is a transfer learning model: an ImageNet-pretrained MobileNetV2 (frozen) with a small softmax head, trained on PlantVillage plus rice, wheat, cotton, sugarcane and black gram leaf photos and exported to ONNX (`server/models/leaf-disease.onnx`, metadata in `leaf-disease.json`). The Node server runs it with `onnxruntime-node` (`server/disease.mjs`).

## How it is used

1. The farmer picks a photo. The app centre-crops it to 160 x 160 pixels in the browser and sends the raw RGB bytes to `POST /api/disease/classify` (sign-in required). The farmer sees the top 3 classes with confidence, and a warning below 60%.
2. When the farmer submits the expert request, the same pixels go with it. The server runs the model again and stores the result as `modelCheck` on the consultation, so the stored result is the server's, not the browser's.
3. The expert sees "Leaf model first check (unverified)" next to the photo.

## Data

| Crop | Dataset | Classes used | License |
|---|---|---|---|
| 14 crops (apple, blueberry, cherry, maize, grape, orange, peach, bell pepper, potato, raspberry, soybean, squash, strawberry, tomato) | PlantVillage `raw/color` (Mohanty, Hughes and Salathé, 2016, Frontiers in Plant Science 7:1419), https://github.com/spMohanty/PlantVillage-Dataset | 38 | CC BY-SA 3.0 |
| Rice | Rice Leaf Diseases Dataset, https://data.mendeley.com/datasets/dwtn3c6w6p/1 | bacterial leaf blight, blast, brown spot (no healthy class) | CC BY 4.0 |
| Wheat | Wheat Leaf Dataset, https://data.mendeley.com/datasets/wgd66f8n6h/1 | healthy, septoria leaf blotch, stripe (yellow) rust | CC BY 4.0 |
| Cotton | SAR-CLD-2024, original images, https://data.mendeley.com/datasets/b3jy2p6k8w/2 | healthy, bacterial blight, curl virus, herbicide damage, jassid damage, leaf reddening, leaf variegation | CC BY 4.0 |
| Sugarcane | Sugarcane Leaf Disease Dataset, https://data.mendeley.com/datasets/9424skmnrk/1 | healthy, mosaic, red rot, rust, yellow leaf | CC BY 4.0 |
| Black gram (urad) | BPLD, https://data.mendeley.com/datasets/zfcv9fmrgv/3 | healthy, anthracnose, leaf crinkle, powdery mildew, yellow mosaic | CC BY 4.0 |

Notes on the extra datasets:

- The rice archive's `Leafsmut` folder contains files named `BLAST*.jpg` that show blast lesions, so `train.py` labels that folder "Blast". The rice set has no healthy leaves, so the model always names a rice disease; the app says so. Many rice photos are rotated copies of each other.
- Wheat has only about 400 photos in total. The sugarcane archive repeats some photos under different names; `train.py` drops exact duplicates (151 files skipped).
- Photos are centre-cropped to a square and resized to 160 x 160, the same way the app does it in the browser.

Get the data (PowerShell):

```powershell
git clone --depth 1 https://github.com/spMohanty/PlantVillage-Dataset C:\data\PlantVillage-Dataset
# Download each Mendeley dataset above with its "Download All" button and unzip it under C:\data
```

## Train and export

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r ml/disease_classifier/requirements.txt
python ml/disease_classifier/train.py --data C:\data\PlantVillage-Dataset\raw\color --per-class 200 `
  --crop "Rice=C:\data\rice leaf diseases dataset" --crop "Wheat=C:\data\wheat_leaf" `
  --crop "Cotton=C:\data\Original Dataset" --crop "Sugarcane=C:\data\Sugarcane Leaf Disease Dataset" `
  --crop "Black gram (urad)=C:\data\BPLD Dataset"
```

MobileNetV2 ImageNet weights download automatically the first time. Training on CPU takes about 5 minutes and needs about 6 GB of RAM. `server/disease.test.mjs` checks that ONNX in Node gives the same probabilities as TensorFlow.

## Results and limits

2026-12-11 model: 61 classes, 19 crops, 11,794 photos (up to 200 per class), random 80/20 split. 92.2% top-1 and 98.9% top-3 on 2,359 held-out photos. Per-crop accuracy (disease right / crop right):

| Crop | Held-out photos | Disease right | Crop right |
|---|---|---|---|
| Rice | 120 | 90.8% | 96.7% |
| Wheat | 80 | 95.0% | 100% |
| Cotton | 263 | 92.8% | 99.2% |
| Sugarcane | 195 | 79.0% | 98.5% |
| Black gram (urad) | 191 | 92.1% | 98.4% |
| Tomato | 407 | 84.0% | 98.3% |
| Potato | 96 | 95.8% | 95.8% |
| Corn (maize) | 175 | 94.3% | 99.4% |
| Other PlantVillage crops | | 96 to 100% | |

Per-class numbers are in `server/models/leaf-disease.json`.

- The split is random, not grouped by leaf or field, and some datasets contain rotated copies of the same photo, so these numbers are optimistic. Expect lower accuracy on farmers' own phone photos.
- PlantVillage photos are single leaves on a plain background. The newer crop datasets are mostly field close-ups, which is closer to real use.
- Not covered by the model: groundnut, chilli, onion, chickpea, pigeon pea (tur), mustard, millets and others. For these the app offers an optional, clearly labelled Gemini look at the photo, and the request always goes to a human expert.

## Next steps

- Collect field photos from local farms (with consent) and have experts label them, then fine-tune on them.
- Add groundnut, chilli and onion datasets (CC BY 4.0 sets exist on Mendeley Data, for example groundnut x6x5jkk873) and a healthy rice class.
- Group the train/test split by leaf using the dataset's leaf grouping files.
