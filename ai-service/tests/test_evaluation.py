from training.evaluate_reader import evaluate_line


def test_fields_are_scored_independently():
    label = {"drugId": "demo-001", "strengthMg": 500, "frequency": "BD"}
    parsed = {"candidates": [{"drugId": "demo-001"}], "strengthMg": None,
              "timesPerDay": 2, "parseTrace": {"frequency": "BD"}}
    assert evaluate_line(label, parsed) == {"name": True, "strength": False, "frequency": True}
