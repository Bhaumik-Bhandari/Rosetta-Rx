"""Owner: A. Scores synthetic names and dates for human review."""
from rapidfuzz import fuzz

def duplicate_score(data):
    name_score = fuzz.ratio(data.nameA.strip().lower(), data.nameB.strip().lower()) / 100
    date_match = bool(data.dobA and data.dobA == data.dobB)
    return {"probability": round((name_score + float(date_match)) / 2, 3),
            "features": {"nameSimilarity": name_score, "birthDateMatch": date_match}}
