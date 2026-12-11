# Crop recommendation model

A random forest that ranks 22 crops from soil nutrients (N, P, K), soil pH, temperature, humidity and rainfall. It powers the "Soil and climate match" card on the Plan next crop screen through `POST /api/recommend/crop` (`server/croprec.mjs`).

## Data

`data/Crop_recommendation.csv` is the widely used public "Crop Recommendation" dataset: 2,200 rows, 100 per crop, columns `N, P, K, temperature, humidity, ph, rainfall, label`. Its publisher describes it as built by augmenting Indian rainfall, climate and fertilizer data, and its figshare listing (https://figshare.com/articles/dataset/Crop_Recommendation_dataset/26308696) says it can be used publicly. The copy here was taken from a public GitHub mirror; its SHA-256 is recorded in the exported model.

Known limits, which the app states to farmers:

- The data is augmented, not field trial records, and each crop has the same number of rows, so it says nothing about how common or profitable a crop is.
- The units of N, P, K and the period of `rainfall` are not documented by the publisher. Soil Health Card values (kg/ha of available nutrients) can be on a different scale. The API flags any input outside the training range.
- It knows nothing about season, irrigation, market prices, pests or local varieties. Wheat, sugarcane, soybean, onion and many other Indian crops are not in the 22 labels.

## Train and export

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r ml/crop_recommendation/requirements.txt
python ml/crop_recommendation/train.py
```

The script prints a per-crop report, the held-out accuracy (20% stratified split) and 5-fold cross-validation accuracy, then trains the final model on all rows and writes `server/models/crop-recommendation.json`. The Node server walks the exported trees itself, so production needs no Python. `server/croprec.test.mjs` checks that the Node predictions match scikit-learn's to within 0.001 on 25 held-out rows.

Result on 2026-12-11 (scikit-learn 1.x, seed 42, 40 trees, max depth 12): 99.1% held-out accuracy, 99.5% ± 0.2% cross-validated. These numbers measure agreement with the dataset only, not with outcomes in real fields.

## Next steps

- Replace or extend the data with real Indian sources (Soil Health Card summaries, ICAR crop calendars, district rainfall normals) once the team has access, and retrain.
- Add season and irrigation as inputs.
- Have an agricultural expert review the top-3 output on real farm records before presenting it as advice.
