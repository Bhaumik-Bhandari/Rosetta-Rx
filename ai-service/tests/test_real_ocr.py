"""@file ai-service/tests/test_real_ocr.py - Exercises the optional CPU reader.
@owner A
@author A (written with ChatGPT)
@explain Images are drawn from existing fictional demo text.
@dependsOn RapidOCR, Pillow and the OCR endpoint
@usedBy pytest
@contract OCR read response
@status real
"""
from io import BytesIO
import pytest
from fastapi.testclient import TestClient
from app.main import app


def test_real_reader_recognizes_synthetic_text(monkeypatch):
    pytest.importorskip("rapidocr")
    pytest.importorskip("openvino")
    from PIL import Image, ImageDraw, ImageFont

    monkeypatch.setenv("ROSETTA_OCR_ENGINE", "rapidocr")
    image = Image.new("RGB", (1100, 220), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.load_default(size=40)
    draw.text((35, 35), "Tab FeverEase 500 mg BD x 5 days", fill="black", font=font)
    draw.text((35, 105), "Tab ColdAway Plus 1-0-1", fill="black", font=font)
    data = BytesIO()
    image.save(data, format="PNG")
    response = TestClient(app).post("/ocr/read", files={"image": ("demo.png", data.getvalue(), "image/png")})
    assert response.status_code == 200
    result = response.json()
    assert result["engine"] in {"rapidocr", "tesseract"}
    assert any("feverease" in line["text"].lower().replace(" ", "") for line in result["lines"])
    assert all(0 <= line["confidence"] <= 1 for line in result["lines"])


def test_invalid_image_is_reported(monkeypatch):
    pytest.importorskip("rapidocr")
    pytest.importorskip("openvino")
    monkeypatch.setenv("ROSETTA_OCR_ENGINE", "rapidocr")
    response = TestClient(app).post("/ocr/read", files={"image": ("demo.png", b"not an image", "image/png")})
    assert response.status_code == 400