"""@file ai-service/tests/test_ranker.py - Checks the synthetic name ranker.
@owner A
@author A (written with ChatGPT)
@explain The tests use variations of fictional names from the supplied demo KB.
@dependsOn the saved ranker and matching modules
@usedBy pytest
@contract candidate response
@status real
"""
from app.matching.candidates import load_ranker, match_drug
from app.matching.kb import load_drugs
from training.train_ranker import variations


def test_ranker_orders_demo_names():
    assert load_ranker() is not None
    for row in load_drugs():
        assert match_drug(row["brand"])[0]["drugId"] == row["drugId"]


def test_ranker_orders_generated_variants():
    rows = load_drugs()
    results = []
    for row in rows:
        query = variations(row["brand"])[-1]
        results.append(match_drug(query)[0]["drugId"] == row["drugId"])
    assert sum(results) >= len(rows) - 1