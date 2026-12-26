"""@file ai-service/app/matching/features.py - Computes name-matching features.
@owner A
@author A (written with ChatGPT)
@explain These features compare text against supplied demo names and aliases.
@dependsOn rapidfuzz
@usedBy candidate ranking and training
@contract none
@status real
"""
import re
from rapidfuzz import fuzz


def normalize(text):
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def name_features(query, row):
    query = normalize(query)
    names = [normalize(name) for name in [row["brand"], *row["aliases"].split("|")] if normalize(name)]
    name = max(names, key=lambda candidate: fuzz.WRatio(query, candidate))
    return [
        fuzz.ratio(query, name) / 100,
        fuzz.WRatio(query, name) / 100,
        fuzz.token_sort_ratio(query, name) / 100,
        float(query == name),
        float(name.startswith(query) or query.startswith(name)),
        min(len(query), len(name)) / max(1, len(query), len(name)),
    ]
