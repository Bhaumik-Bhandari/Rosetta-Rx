"""@file ai-service/app/ocr/tesseract_reader.py - Reads images with Tesseract.
@owner A
@author A (written with ChatGPT)
@explain The optional English reader groups recognized words into lines.
@dependsOn tesserocr, Pillow and the bundled English model
@usedBy app.ocr.reader
@contract OCR line text and confidence
@status real
"""
from importlib.util import find_spec
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parents[2] / "models" / "tessdata"


def available():
    return find_spec("tesserocr") is not None and (DATA_DIR / "eng.traineddata").is_file()


def lines_from_tsv(tsv):
    groups = {}
    for row in tsv.splitlines():
        columns = row.split("\t", 11)
        if len(columns) != 12 or columns[0] != "5" or not columns[11].strip():
            continue
        try:
            confidence = max(0.0, min(1.0, float(columns[10]) / 100))
        except ValueError:
            continue
        key = tuple(columns[1:5])
        groups.setdefault(key, []).append((columns[11].strip(), confidence))
    lines = []
    for words in groups.values():
        size = sum(len(word) for word, _ in words)
        confidence = sum(len(word) * score for word, score in words) / max(1, size)
        lines.append({"text": " ".join(word for word, _ in words), "confidence": round(confidence, 4)})
    return lines


def read_tesseract(image):
    from PIL import Image
    from tesserocr import PyTessBaseAPI, PSM

    rgb = Image.fromarray(image[:, :, ::-1].copy())
    with PyTessBaseAPI(path=str(DATA_DIR), lang="eng", psm=PSM.AUTO) as reader:
        reader.SetImage(rgb)
        return lines_from_tsv(reader.GetTSVText(0))
