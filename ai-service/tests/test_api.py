"""Owner: A. Checks the demo endpoints against synthetic inputs."""
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health():
    assert client.get("/health").json()["kbRows"] == 10

def test_matching_and_parsing():
    match = client.post("/match/drug", json={"text": "FeverEase 500"}).json()
    assert match["candidates"][0]["drugId"] == "demo-001"
    parsed = client.post("/parse/prescription", json={"text": "Tab FeverEase 500 mg BD x 5 days"}).json()
    assert parsed["timesPerDay"] == 2
    assert parsed["durationDays"] == 5
    assert client.post("/parse/prescription", json={"text": "???"}).json()["unresolved"]

def test_mock_read_and_invalid_file(monkeypatch):
    monkeypatch.setenv("ROSETTA_OCR_ENGINE", "mock")
    assert client.post("/ocr/read", files={"image": ("demo.png", b"demo", "image/png")}).json()["engine"] == "mock"
    assert client.post("/ocr/read", files={"image": ("demo.txt", b"demo", "text/plain")}).status_code == 400

def test_duplicate_stub():
    result = client.post("/patients/duplicate-score", json={"nameA": "Demo One", "nameB": "Demo One", "dobA": "1980-01-01", "dobB": "1980-01-01"}).json()
    assert result["probability"] == 1

def test_unclear_name_remains_unresolved():
    result = client.post("/parse/prescription", json={"text": "Tab qzxvjk 12 mg BD"}).json()
    assert result["name"] is None
    assert "Medicine name needs manual review." in result["unresolved"]
    assert result["strengthMg"] == 12
    assert result["timesPerDay"] == 2
