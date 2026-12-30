"""Evaluate fictional image samples without making clinical accuracy claims."""
import argparse
import json
from pathlib import Path

from app.ocr.reader import read_image_bytes, selected_engine
from app.parsing.prescription_parser import parse_prescription, FREQUENCIES


def evaluate_line(label, parsed):
    candidates = parsed.get("candidates") or []
    trace = parsed.get("parseTrace") or {}
    return {
        "name": bool(candidates) and candidates[0]["drugId"] == label["drugId"],
        "strength": parsed.get("strengthMg") == label["strengthMg"],
        "frequency": trace.get("frequency") == label["frequency"]
        and parsed.get("timesPerDay") == FREQUENCIES.get(label["frequency"]),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--labels", type=Path, default=Path(__file__).resolve().parents[1] / "evaluation/samples/labels.json")
    parser.add_argument("--output", type=Path, default=Path("evaluation-report.json"))
    args = parser.parse_args()
    if selected_engine() != "rapidocr":
        parser.error("Install the OCR dependencies and enable the real reader for evaluation.")
    labels = json.loads(args.labels.read_text(encoding="utf-8-sig"))
    if not labels:
        parser.error("The label file must contain at least one sample.")
    errors = {field: 0 for field in ("name", "strength", "frequency")}
    results = []
    for label in labels:
        image = (args.labels.parent / label["file"]).read_bytes()
        reading = read_image_bytes(image)
        text = " ".join(line["text"] for line in reading["lines"])
        matches = evaluate_line(label, parse_prescription(text))
        for field, matched in matches.items():
            errors[field] += int(not matched)
        results.append({"file": label["file"], "engine": reading["engine"], "matches": matches})
    report = {"sampleCount": len(labels), "errors": errors, "samples": results,
              "limitations": "Fictional samples. Name measures the top suggestion. No clinical validation."}
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {args.output} for {len(labels)} samples.")


if __name__ == "__main__":
    main()
