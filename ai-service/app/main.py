"""@file ai-service/app/main.py - Exposes the local demo API.
@owner A
@author A (written with ChatGPT during the foundation task)
@explain The service serves OCR, matching, parsing and duplicate-score endpoints. OCR uses the selected real or mock reader.
@dependsOn app schemas, matching, parsing, OCR and duplicate modules
@usedBy browser AI client
@contract docs/CONTRACTS.md AI service API
@status real reader with optional mock fallback
@nextOwner D
"""
import os
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from app.schemas import TextRequest, DuplicateRequest
from app.matching.kb import load_drugs
from app.matching.candidates import load_ranker, match_drug
from app.parsing.prescription_parser import parse_prescription
from app.ocr.reader import read_image_bytes, selected_engine, comparison_available
from app.ocr.medgemma_reader import medgemma_configured, read_medgemma_bytes
from starlette.concurrency import run_in_threadpool
from app.duplicates.model import duplicate_score

app = FastAPI(title="Rosetta Rx reading service")
app.add_middleware(CORSMiddleware, allow_origins=[os.environ.get("CORS_ORIGIN", "http://localhost:5173")], allow_methods=["GET", "POST"], allow_headers=["*"])

@app.exception_handler(RequestValidationError)
async def invalid_request(_request, _error):
    return JSONResponse(status_code=400, content={"error": {"code": "INVALID_REQUEST", "message": "Request fields are invalid."}})

@app.get("/health")
def health():
    return {
        "status": "ok",
        "models": {
            "ocr": selected_engine(),
            "ocrComparison": comparison_available(),
            "medgemma2": medgemma_configured(),
            "ranker": load_ranker() is not None,
            "duplicates": False,
        },
        "kbRows": len(load_drugs()),
    }

@app.post("/ocr/read")
async def read_image(image: UploadFile = File(...)):
    if image.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        return JSONResponse(status_code=400, content={"error": {"code": "INVALID_IMAGE", "message": "Choose a JPEG, PNG, or WebP image."}})
    image_bytes = await image.read(5 * 1024 * 1024 + 1)
    if len(image_bytes) > 5 * 1024 * 1024:
        return JSONResponse(status_code=400, content={"error": {"code": "IMAGE_TOO_LARGE", "message": "Image exceeds 5 MB."}})
    try:
        return await run_in_threadpool(read_image_bytes, image_bytes, image.content_type)
    except ValueError:
        return JSONResponse(status_code=400, content={"error": {"code": "INVALID_IMAGE", "message": "The image could not be read."}})
    except Exception:
        return JSONResponse(status_code=503, content={"error": {"code": "READER_UNAVAILABLE", "message": "The image reader is unavailable. Enter the lines manually."}})


def _extract_and_enrich(image_bytes: bytes, content_type: str):
    result = read_medgemma_bytes(image_bytes, mime_type=content_type)
    enriched_medicines = []
    for med in result["extraction"]["medicines"]:
        query_name = (med.get("name") or med.get("rawText") or "").strip()
        raw_text = (med.get("rawText") or query_name).strip()
        candidates = match_drug(query_name) if query_name else []
        parsed = parse_prescription(raw_text) if raw_text else None
        enriched_medicines.append({
            **med,
            "candidates": candidates,
            "parsed": parsed,
        })
    return {
        "engine": result["engine"],
        "model": result["model"],
        "lines": result["lines"],
        "diagnosis": result["extraction"]["diagnosis"],
        "medicines": enriched_medicines,
    }


@app.post("/extract/prescription")
async def extract_prescription(image: UploadFile = File(...)):
    if image.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        return JSONResponse(status_code=400, content={"error": {"code": "INVALID_IMAGE", "message": "Choose a JPEG, PNG, or WebP image."}})
    image_bytes = await image.read(5 * 1024 * 1024 + 1)
    if len(image_bytes) > 5 * 1024 * 1024:
        return JSONResponse(status_code=400, content={"error": {"code": "IMAGE_TOO_LARGE", "message": "Image exceeds 5 MB."}})
    try:
        return await run_in_threadpool(_extract_and_enrich, image_bytes, image.content_type)
    except ValueError:
        return JSONResponse(status_code=422, content={"error": {"code": "EXTRACTION_INVALID", "message": "MedGemma 2 output could not be validated. Enter the lines manually."}})
    except Exception:
        return JSONResponse(status_code=503, content={"error": {"code": "READER_UNAVAILABLE", "message": "MedGemma 2 is unavailable. Enter the lines manually."}})

@app.post("/match/drug")
def match(request: TextRequest):
    return {"candidates": match_drug(request.text)}

@app.post("/parse/prescription")
def parse(request: TextRequest):
    return parse_prescription(request.text)

@app.post("/patients/duplicate-score")
def duplicates(request: DuplicateRequest):
    return duplicate_score(request)
