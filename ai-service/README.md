<!-- Owner: A | describes the reader service and its runtime. -->
# AI service

The FastAPI service exposes the reader, matching, parsing and duplicate-score endpoints described in docs/CONTRACTS.md. The default OCR mode selects RapidOCR with OpenVINO when installed and otherwise uses fixed fictional demo lines.

Install `requirements.txt` and `requirements-ocr.txt` in the same virtual environment for real CPU OCR. Run `npm run dev:ai` from the repository root. With tesserocr installed, the reader compares RapidOCR with the bundled English Tesseract model. Review shows the selected reader and heuristic comparison scores. Set ROSETTA_OCR_COMPARE=0 to disable comparison. The health endpoint reports the active mode and comparison availability. Set `ROSETTA_OCR_ENGINE=mock` for fixed lines or `rapidocr` to require the real reader.

The sample scan is in data/synthetic_prescriptions/demo-scan.png. OCR results require patient review. The current reader has no clinical validation.
