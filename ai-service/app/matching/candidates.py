"""@file ai-service/app/matching/candidates.py - Ranks supplied demo names.
@owner A
@author A (written with ChatGPT)
@explain A small model trained on generated spelling variations orders suggestions.
@dependsOn name features, demo KB and saved ranker weights
@usedBy parsing and API
@contract candidate response in docs/CONTRACTS.md
@status real
"""
import json
import math
from functools import lru_cache
from pathlib import Path
from app.matching.features import normalize, name_features
from app.matching.kb import load_drugs

MODEL_PATH = Path(__file__).resolve().parents[2] / "models" / "name-ranker.json"


@lru_cache(maxsize=1)
def load_ranker():
    if not MODEL_PATH.exists():
        return None
    return json.loads(MODEL_PATH.read_text(encoding="utf-8"))


def rank_score(features, model):
    value = model["bias"] + sum(weight * feature for weight, feature in zip(model["weights"], features))
    return 1 / (1 + math.exp(-max(-40, min(40, value))))


def match_drug(text):
    query = normalize(text)
    if not query:
        return []
    model = load_ranker()
    candidates = []
    for row in load_drugs():
        features = name_features(query, row)
        score = rank_score(features, model) if model else features[0]
        candidates.append({"drugId": row["drugId"], "label": row["brand"], "score": round(score, 4)})
    return sorted(candidates, key=lambda entry: entry["score"], reverse=True)[:5]
