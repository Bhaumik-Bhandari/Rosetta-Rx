"""Owner: A. Reads the supplied demo drug names and aliases."""
import csv
from app.config import DRUGS_CSV

def load_drugs():
    with DRUGS_CSV.open(encoding="utf-8", newline="") as source:
        return list(csv.DictReader(source))
