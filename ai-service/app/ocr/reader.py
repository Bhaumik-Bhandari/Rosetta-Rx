"""@file ai-service/app/ocr/reader.py - Reads synthetic prescription images.
@owner A
@author A (written with ChatGPT)
@explain The optional CPU reader compares original and contrast-adjusted images when confidence is low.
@dependsOn RapidOCR, OpenCV and NumPy when installed
@usedBy app/main.py
@contract OCR read response in docs/CONTRACTS.md
@status real optional reader with explicit mock fallback
"""
from functools import lru_cache
from importlib.util import find_spec
from threading import Lock
from app.ocr.tesseract_reader import available as tesseract_available, read_tesseract
from app.ocr.medgemma_reader import read_medgemma_bytes
import os

_lock = Lock()


def selected_engine():
    mode = os.environ.get("ROSETTA_OCR_ENGINE", "auto").lower()
    if mode == "mock":
        return "mock"
    if mode == "medgemma2":
        return "medgemma2"
    available = find_spec("rapidocr") is not None and find_spec("openvino") is not None
    if mode == "rapidocr":
        return "rapidocr" if available else "unavailable"
    return "rapidocr" if available else "mock"


def mock_read():
    return {"engine": "mock", "lines": [
        {"text": "Tab FeverEase 500 mg BD x 5 days", "confidence": 0.82},
        {"text": "Tab ColdAway Plus 1-0-1", "confidence": 0.68},
        {"text": "Tab PainGo 400 mg OD", "confidence": 0.74},
    ]}


@lru_cache(maxsize=1)
def _reader():
    from rapidocr import RapidOCR
    from rapidocr.utils.typings import EngineType
    from pathlib import Path
    from importlib.util import find_spec
    model_dir = Path(find_spec("rapidocr").origin).parent / "models"
    return RapidOCR(params={
        "Det.engine_type": EngineType.OPENVINO,
        "Cls.engine_type": EngineType.OPENVINO,
        "Rec.engine_type": EngineType.OPENVINO,
        "Det.model_path": str(model_dir / "PP-OCRv6_det_small.onnx"),
        "Cls.model_path": str(model_dir / "ch_ppocr_mobile_v2.0_cls_mobile.onnx"),
        "Rec.model_path": str(model_dir / "PP-OCRv6_rec_small.onnx"),
    })


def _lines(result):
    return [
        {"text": str(text), "confidence": round(max(0.0, min(1.0, float(score))), 4)}
        for text, score in zip(result.txts or (), result.scores or ())
        if str(text).strip()
    ]


def _quality(lines):
    if not lines:
        return 0.0
    return sum(len(line["text"]) * line["confidence"] for line in lines) / max(1, sum(len(line["text"]) for line in lines))


def compare_readings(readings):
    sizes = {engine: sum(len(line["text"]) for line in lines) for engine, lines in readings.items()}
    largest = max(sizes.values(), default=0)
    scores = {engine: _quality(lines) * (0.5 + 0.5 * sizes[engine] / max(1, largest))
              for engine, lines in readings.items()}
    winner = max(scores, key=scores.get)
    return {"engine": winner, "lines": readings[winner],
            "comparison": [{"engine": engine, "score": round(scores[engine], 4), "lineCount": len(lines)}
                           for engine, lines in readings.items()]}


def comparison_available():
    return os.environ.get("ROSETTA_OCR_COMPARE", "1") != "0" and tesseract_available()


def read_image_bytes(image_bytes, content_type="image/png"):
    engine = selected_engine()
    if engine == "mock":
        return mock_read()
    if engine == "medgemma2":
        try:
            return read_medgemma_bytes(image_bytes, mime_type=content_type)
        except Exception:
            if os.environ.get("ROSETTA_OCR_FALLBACK", "0") != "1":
                raise
            if find_spec("rapidocr") is None or find_spec("openvino") is None:
                raise
            engine = "rapidocr"
    if engine != "rapidocr":
        raise RuntimeError("The image reader is unavailable.")
    import cv2
    import numpy as np
    if not image_bytes:
        raise ValueError("The image could not be read.")
    try:
        image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    except cv2.error as error:
        raise ValueError("The image could not be read.") from error
    if image is None:
        raise ValueError("The image could not be read.")
    height, width = image.shape[:2]
    if max(height, width) > 2000:
        scale = 2000 / max(height, width)
        image = cv2.resize(image, (max(1, round(width * scale)), max(1, round(height * scale))), interpolation=cv2.INTER_AREA)
    with _lock:
        reader = _reader()
        original = _lines(reader(image))
        if _quality(original) < 0.8:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            adjusted = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)
            contrast = _lines(reader(cv2.cvtColor(adjusted, cv2.COLOR_GRAY2BGR)))
            if _quality(contrast) > _quality(original):
                original = contrast
        if comparison_available():
            try:
                second = read_tesseract(image)
            except Exception:
                return {"engine": "rapidocr", "lines": original, "comparisonStatus": "unavailable"}
            return compare_readings({"rapidocr": original, "tesseract": second})
    return {"engine": "rapidocr", "lines": original}
