# Leaf disease classifier

A first-check image model for the Check your crop screen. It is a transfer learning model: an ImageNet-pretrained MobileNetV2 (frozen) with a small softmax head, trained on PlantVillage leaf photos and exported to ONNX (`server/models/leaf-disease.onnx`, metadata in `leaf-disease.json`). The Node server runs it with `onnxruntime-node` (`server/disease.mjs`).

## How it is used

1. The farmer picks a photo. The app centre-crops it to 160 x 160 pixels in the browser and sends the raw RGB bytes to `POST /api/disease/classify` (sign-in required). The farmer sees the top 3 classes with confidence, and a warning below 60%.
2. When the farmer submits the expert request, the same pixels go with it. The server runs the model again and stores the result as `modelCheck` on the consultation, so the stored result is the server's, not the browser's.
3. The expert sees "Leaf model first check (unverified)" next to the photo.

## Data

PlantVillage (Mohanty, Hughes and Salathé, 2016, Frontiers in Plant Science 7:1419), `raw/color` from https://github.com/spMohanty/PlantVillage-Dataset, licensed CC BY-SA 3.0. 38 classes across 14 crops: apple, blueberry, cherry, maize (corn), grape, orange, peach, bell pepper, potato, raspberry, soybean, squash, strawberry and tomato.

The 2026-12-11 model used 150 random photos per class (5,700 images). Get the data with:

```powershell
git clone --depth 1 https://github.com/spMohanty/PlantVillage-Dataset C:\data\PlantVillage-Dataset
```

## Train and export

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r ml/disease_classifier/requirements.txt
python ml/disease_classifier/train.py --data C:\data\PlantVillage-Dataset\raw\color --per-class 150
```

MobileNetV2 ImageNet weights download automatically from Google's Keras storage the first time. Use a larger `--per-class` (up to about 150 for the smallest class, more for others) for a better model; training on CPU takes a few minutes. `server/disease.test.mjs` checks that ONNX in Node gives the same probabilities as TensorFlow.

## Results and limits

- 2026-12-11: 91.1% top-1 and 98.7% top-3 accuracy on 1,140 held-out PlantVillage photos (random 80/20 split). Per-class accuracy is in `leaf-disease.json`.
- The split is random, not grouped by leaf, so photos of the same leaf can be in both parts and the accuracy may be optimistic.
- PlantVillage photos are single leaves on a plain background in a lab. Accuracy on real field photos is known to be much lower. Main Indian crops such as rice, wheat, cotton, sugarcane, chilli and onion are not covered.
- The app therefore labels the result as a first check, shows the supported crops, and always sends the request to a human expert.

## Next steps

- Collect field photos from local farms (with consent) and have experts label them, then fine-tune on them.
- Add rice, wheat and cotton disease datasets once the team has a properly licensed source.
- Group the train/test split by leaf using the dataset's leaf grouping files.
