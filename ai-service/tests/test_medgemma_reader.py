"""Tests for MedGemma 2 multimodal medicine and diagnosis extraction."""
import json
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.ocr.medgemma_reader import build_chat_payload, parse_medgemma_content

client = TestClient(app)


SAMPLE_MODEL_JSON = json.dumps({
    "diagnosis": {
        "primary": "Acute viral fever",
        "secondary": ["Mild allergic rhinitis"],
        "symptoms": ["fever", "body ache"],
        "notes": "Hydrate well and review in 3 days",
        "confidence": 0.91,
    },
    "medicines": [
        {
            "rawText": "Tab FeverEase 500 mg BD x 5 days",
            "name": "FeverEase",
            "strength": "500 mg",
            "frequency": "BD",
            "duration": "5 days",
            "instructions": "After food",
            "confidence": 0.93,
            "uncertain": [],
        },
        {
            "rawText": "Tab PainGo 400 mg OD",
            "name": "PainGo",
            "strength": "400 mg",
            "frequency": "OD",
            "duration": None,
            "instructions": None,
            "confidence": 0.84,
            "uncertain": ["duration"],
        },
    ],
})


def test_parse_medgemma_strips_thinking_and_fences():
    wrapped = f"<|channel>thought\nChecking prescription lines...\n<channel|>\n```json\n{SAMPLE_MODEL_JSON}\n```"
    parsed = parse_medgemma_content(wrapped)
    assert parsed.diagnosis.primary == "Acute viral fever"
    assert parsed.diagnosis.symptoms == ["fever", "body ache"]
    assert len(parsed.medicines) == 2
    assert parsed.medicines[0].name == "FeverEase"
    assert parsed.medicines[1].uncertain == ["duration"]


def test_parse_medgemma_rejects_invalid_json():
    with pytest.raises(ValueError):
        parse_medgemma_content("not json at all")


def test_build_chat_payload_places_image_before_text():
    payload = build_chat_payload(b"\x89PNG\r\n", "image/png", "medgemma2:e4b")
    user_content = payload["messages"][1]["content"]
    assert user_content[0]["type"] == "image_url"
    assert user_content[0]["image_url"]["url"].startswith("data:image/png;base64,")
    assert user_content[1]["type"] == "text"


def test_ocr_read_and_extract_with_medgemma2(monkeypatch):
    class FakeResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {"choices": [{"message": {"content": SAMPLE_MODEL_JSON}}]}

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, *args, **kwargs):
            return FakeResponse()

    monkeypatch.setenv("ROSETTA_OCR_ENGINE", "medgemma2")
    monkeypatch.setenv("MEDGEMMA_MODEL", "medgemma2:e4b")
    monkeypatch.setattr("app.ocr.medgemma_reader.httpx.Client", FakeClient)

    health = client.get("/health").json()
    assert health["models"]["ocr"] == "medgemma2"
    assert health["models"]["medgemma2"] is True

    ocr_res = client.post("/ocr/read", files={"image": ("rx.png", b"fake-png", "image/png")})
    assert ocr_res.status_code == 200
    body = ocr_res.json()
    assert body["engine"] == "medgemma2"
    assert len(body["lines"]) == 2
    assert body["extraction"]["diagnosis"]["primary"] == "Acute viral fever"

    extract_res = client.post("/extract/prescription", files={"image": ("rx.png", b"fake-png", "image/png")})
    assert extract_res.status_code == 200
    extracted = extract_res.json()
    assert extracted["diagnosis"]["primary"] == "Acute viral fever"
    assert extracted["medicines"][0]["candidates"][0]["drugId"] == "demo-001"
    assert extracted["medicines"][0]["parsed"]["timesPerDay"] == 2
