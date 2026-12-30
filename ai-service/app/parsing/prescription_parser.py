"""Owner: A. Extracts the demo notation and leaves unknown fields unresolved."""
import re
from app.config import T_HIGH, T_LOW, GAP_MIN
from app.matching.candidates import match_drug

FREQUENCIES = {"OD": 1, "BD": 2, "BID": 2, "TDS": 3, "TID": 3, "QID": 4, "HS": 1}

def parse_prescription(text):
    upper = text.upper()
    frequency = re.search(r"\b(OD|BD|BID|TDS|TID|QID|HS)\b", upper)
    pattern = re.search(r"\b\d+(?:-\d+){2,3}\b", upper)
    strength = re.search(r"\b(\d+(?:\.\d+)?)\s*MG\b", upper)
    duration = re.search(r"\bX\s*(\d+)\s*DAYS?\b", upper)
    name = re.split(r"\b(?:OD|BD|BID|TDS|TID|QID|HS|X)\b|\b\d+(?:\.\d+)?\s*MG\b|\b\d+(?:-\d+){2,3}\b", text, maxsplit=1, flags=re.I)[0]
    name = re.sub(r"^\s*(TAB|CAP)\s+", "", name, flags=re.I).strip()
    candidates = match_drug(name)
    top = candidates[0]["score"] if candidates else 0
    gap = top - (candidates[1]["score"] if len(candidates) > 1 else 0)
    tier = "high" if top >= T_HIGH and gap >= GAP_MIN else "low" if top < T_LOW else "review"
    unresolved = []
    if tier != "high":
        unresolved.append("Medicine name needs manual review.")
    if not frequency and not pattern:
        unresolved.append("Frequency could not be parsed.")
    if not strength:
        unresolved.append("Strength could not be parsed.")
    return {
        "name": name if name and tier == "high" else None, "strengthMg": float(strength.group(1)) if strength else None,
        "timesPerDay": FREQUENCIES[frequency.group(1)] if frequency else None,
        "pattern": pattern.group() if pattern else None,
        "durationDays": int(duration.group(1)) if duration else None,
        "candidates": candidates, "tier": tier, "unresolved": unresolved,
        "parseTrace": {"frequency": frequency.group(1) if frequency else None, "pattern": pattern.group() if pattern else None},
    }
