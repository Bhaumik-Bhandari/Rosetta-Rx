"""@file ai-service/training/train_ranker.py - Trains a demo name ranker.
@owner A
@author A (written with ChatGPT)
@explain The training examples are spelling variations of existing fictional names.
@dependsOn demo KB, rapidfuzz and app.matching.features
@usedBy python -m training.train_ranker
@contract models/name-ranker.json
@status real
"""
import json
import math
from pathlib import Path
from app.matching.features import name_features, normalize
from app.matching.kb import load_drugs


def variations(name):
    compact = normalize(name).replace(" ", "")
    if len(compact) < 4:
        return [normalize(name)]
    mid = len(compact) // 2
    return list(dict.fromkeys([
        normalize(name), compact, compact[:-1],
        compact[:mid] + compact[mid + 1:],
        compact[:mid - 1] + compact[mid] + compact[mid - 1] + compact[mid + 1:],
        compact[:mid] + " " + compact[mid:],
    ]))


def examples(rows, held_out=False):
    result = []
    for row in rows:
        names = [row["brand"], *row["aliases"].split("|")]
        for name in names:
            variants = variations(name)
            selected = variants[-1:] if held_out else variants[:-1]
            for query in selected:
                for candidate in rows:
                    target = int(candidate["drugId"] == row["drugId"])
                    result.append((name_features(query, candidate), target))
    return result


def train():
    rows = load_drugs()
    training = examples(rows)
    weights = [0.0] * len(training[0][0])
    bias = 0.0
    rate = 0.12
    for _ in range(500):
        dw = [0.0] * len(weights)
        db = 0.0
        total = 0.0
        for features, target in training:
            value = bias + sum(w * x for w, x in zip(weights, features))
            prediction = 1 / (1 + math.exp(-max(-40, min(40, value))))
            importance = 4.0 if target else 1.0
            error = (prediction - target) * importance
            db += error
            total += importance
            for index, feature in enumerate(features):
                dw[index] += error * feature
        bias -= rate * db / total
        weights = [w - rate * (gradient / total + 0.001 * w) for w, gradient in zip(weights, dw)]
    model = {"version": 1, "source": "Generated spelling variations of the fictional demo KB",
             "weights": weights, "bias": bias, "trainingPairs": len(training)}
    path = Path(__file__).resolve().parents[1] / "models" / "name-ranker.json"
    path.write_text(json.dumps(model, indent=2) + "\n", encoding="utf-8")
    return path


if __name__ == "__main__":
    print(train())
