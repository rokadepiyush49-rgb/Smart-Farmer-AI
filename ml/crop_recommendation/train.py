"""Train the Smart Farmer AI crop recommendation model.

Reads data/Crop_recommendation.csv, trains a random forest, reports held-out
and cross-validated accuracy, and exports the forest as plain JSON to
server/models/crop-recommendation.json so the Node server can run it with no
Python or native dependency at request time.

Usage (from the repository root):
    python -m venv .venv && .venv\\Scripts\\activate   (Windows)
    pip install -r ml/crop_recommendation/requirements.txt
    python ml/crop_recommendation/train.py
"""
import csv
import hashlib
import json
import sys
from datetime import date
from pathlib import Path

import numpy as np
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split

HERE = Path(__file__).resolve().parent
DATA = HERE / "data" / "Crop_recommendation.csv"
OUT = HERE.parents[1] / "server" / "models" / "crop-recommendation.json"
FEATURES = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
SEED = 42
PARAMS = dict(n_estimators=40, max_depth=12, min_samples_leaf=2, random_state=SEED, n_jobs=-1)


def load():
    with DATA.open(newline="") as f:
        rows = list(csv.DictReader(f))
    x = np.array([[float(r[c]) for c in FEATURES] for r in rows])
    y = np.array([r["label"] for r in rows])
    return x, y


def export_tree(tree, classes_index):
    t = tree.tree_
    nodes = []
    for i in range(t.node_count):
        if t.children_left[i] == -1:
            counts = t.value[i][0]
            probs = counts / counts.sum()
            nodes.append({"leaf": [round(float(p), 5) for p in probs]})
        else:
            nodes.append({"f": int(t.feature[i]), "t": round(float(t.threshold[i]), 6),
                          "l": int(t.children_left[i]), "r": int(t.children_right[i])})
    return nodes


def main():
    x, y = load()
    x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=0.2, stratify=y, random_state=SEED)
    model = RandomForestClassifier(**PARAMS).fit(x_train, y_train)
    held_out = accuracy_score(y_test, model.predict(x_test))
    cv = cross_val_score(RandomForestClassifier(**PARAMS), x, y, cv=StratifiedKFold(5, shuffle=True, random_state=SEED))
    print(classification_report(y_test, model.predict(x_test), digits=3))
    print(f"Held-out accuracy (20% split): {held_out:.4f}")
    print(f"5-fold CV accuracy: {cv.mean():.4f} +/- {cv.std():.4f}")

    # Final model is trained on all rows; reported metrics come from the splits above.
    final = RandomForestClassifier(**PARAMS).fit(x, y)
    classes = [str(c) for c in final.classes_]
    sample = x_test[:25]
    model_json = {
        "name": "crop-recommendation-random-forest",
        "trainedOn": date.today().isoformat(),
        "sklearnVersion": sklearn.__version__,
        "params": {k: v for k, v in PARAMS.items() if k != "n_jobs"},
        "dataset": {
            "file": "ml/crop_recommendation/data/Crop_recommendation.csv",
            "sha256": hashlib.sha256(DATA.read_bytes()).hexdigest(),
            "rows": int(len(y)),
            "source": "Public 'Crop Recommendation' dataset (22 crops x 100 rows, India). See ml/crop_recommendation/README.md.",
        },
        "metrics": {"heldOutAccuracy": round(float(held_out), 4), "cvAccuracyMean": round(float(cv.mean()), 4), "cvAccuracyStd": round(float(cv.std()), 4)},
        "features": FEATURES,
        "featureRanges": {c: [round(float(x[:, i].min()), 3), round(float(x[:, i].max()), 3)] for i, c in enumerate(FEATURES)},
        "classes": classes,
        "trees": [export_tree(e, classes) for e in final.estimators_],
        "parityCheck": {"inputs": sample.round(6).tolist(), "probabilities": final.predict_proba(sample).round(5).tolist()},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(model_json, separators=(",", ":")))
    print(f"Wrote {OUT} ({OUT.stat().st_size // 1024} KB, {len(final.estimators_)} trees, {len(classes)} crops)")


if __name__ == "__main__":
    sys.exit(main())
