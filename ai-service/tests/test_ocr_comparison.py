"""@file ai-service/tests/test_ocr_comparison.py - Checks OCR comparison.
@owner A
@author A (written with ChatGPT)
@explain Synthetic text checks both engines and their selection.
@dependsOn OCR readers and Pillow
@usedBy pytest
@contract OCR read response
@status real
"""
from io import BytesIO
import pytest
from app.ocr.reader import compare_readings, read_image_bytes
from app.ocr.tesseract_reader import available, lines_from_tsv


def test_tsv_groups_words_and_ignores_nonwords():
    tsv = "4\t1\t1\t1\t1\t0\t0\t0\t1\t1\t-1\t\n"
    tsv += "5\t1\t1\t1\t1\t1\t0\t0\t1\t1\t90\tDemo\n"
    tsv += "5\t1\t1\t1\t1\t2\t0\t0\t1\t1\t80\ttext\n"
    assert lines_from_tsv(tsv) == [{"text": "Demo text", "confidence": 0.85}]


def test_comparison_accounts_for_missing_text():
    first = [{"text": "A", "confidence": 0.99}]
    second = [{"text": "Demo text", "confidence": 0.90}]
    result = compare_readings({"rapidocr": first, "tesseract": second})
    assert result["engine"] == "tesseract"
    assert result["lines"] == second
    assert len(result["comparison"]) == 2


def test_both_engines_read_the_synthetic_scan(monkeypatch):
    pytest.importorskip("rapidocr")
    pytest.importorskip("openvino")
    if not available():
        pytest.skip("Tesseract comparison is not installed")
    from pathlib import Path
    monkeypatch.setenv("ROSETTA_OCR_ENGINE", "rapidocr")
    monkeypatch.setenv("ROSETTA_OCR_COMPARE", "1")
    scan = Path(__file__).resolve().parents[2] / "data" / "synthetic_prescriptions" / "demo-scan.png"
    result = read_image_bytes(scan.read_bytes())
    assert {entry["engine"] for entry in result["comparison"]} == {"rapidocr", "tesseract"}
    assert any("feverease" in line["text"].lower() for line in result["lines"])
