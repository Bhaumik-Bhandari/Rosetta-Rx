<!-- Owner: A (interim) | nextOwner: D | Documents the implemented OCR/matching contract and explicitly lists the missing ML evaluation spec. -->
# Rosetta Rx — AI and ML Specification (Interim)

> **Status: Partial / Needs full ML evaluation spec.** The two attached guides (`Rosetta_Rx_Agent_Guide_27a4f5aa.md` and `Rosetta_Rx_Build_Spec_363b23cf.md`) define the **product safety boundaries and draft-reading contract** below, but do **not** yet supply the full ML training/evaluation specification, locked handwritten benchmark set, or approved clinical accuracy thresholds.

## 1. Non-negotiable AI boundaries

- **Draft text only:** AI extracts editable draft suggestions from prescription photos. It never decides whether a medicine is safe, never writes clinical warnings, and never updates patient records directly.
- **Untrusted output:** Treat all model/OCR output as untrusted input. Validate response format before displaying; leave uncertain fields empty.
- **Prompt injection resistance:** Instructions written inside an uploaded prescription image may only change draft text fields, never app behavior or safety checks.
- **Explicit human confirmation:** Each line requires separate manual confirmation before saving.
- **Offline graceful fallback:** When the AI service is unavailable or times out, manual entry, safety checks, and schedules continue to work.
- **No sensitive logging:** Do not log raw uploaded images or prescription text content.

## 2. Implemented service contract (`ai-service/`)

See `docs/CONTRACTS.md` and `ai-service/README.md` for full endpoint shapes:

| Endpoint | Purpose | Current implementation |
|---|---|---|
| `GET /health` | Service status | Reports `{ status, models, kbRows }`, OCR mode, and comparison availability |
| `POST /ocr/read` | Extract text lines from multipart `image` | RapidOCR on CPU (OpenVINO when installed), optional contrast-adjusted retry, optional comparison with bundled English Tesseract (`tesserocr`). Returns `engine: "mock"` fixed lines when optional OCR packages are absent (or via Node fallback `server/src/routes/ai.js` in AI Studio preview). |
| `POST /match/drug` | Rank up to 5 fuzzy drug candidates | Trained lightweight name ranker (`ai-service/models/name-ranker.json`) trained on fictional KB variations (`ai-service/training/train_ranker.py`). Never auto-selects look-alike brands. |
| `POST /parse/prescription` | Extract draft dose fields | Returns parsed dose fields, unresolved reasons, and `parseTrace`. |
| `POST /patients/duplicate-score` | Patient duplicate heuristic | Returns `{ probability, features }`. |

Target `DraftLine` shape from `Rosetta_Rx_Build_Spec_363b23cf.md` (to coordinate with Person C & D before changing `docs/CONTRACTS.md`):

```ts
type DraftLine = {
  rawText: string;
  name?: string;
  strength?: string;
  frequency?: string;
  box: { x: number; y: number; w: number; h: number }; // 0..1 normalized
  uncertain: string[];
};
```

## 3. Known limitations (recorded honestly)

- OCR comparison scores are **heuristic**, not calibrated probabilities or clinical confidence.
- Tested so far on fictional printed text (`data/synthetic_prescriptions/demo-scan.png`), **not** real handwritten prescriptions.
- `ai-service/models/name-ranker.json` uses synthetic variations of the unverified demo knowledge base.
- The AI Studio preview runs a lightweight Node fallback (`server/src/routes/ai.js`) backed by `client/public/data/drugs.json` rather than the Python FastAPI/RapidOCR process.

## 4. Still missing (required before any accuracy claims)

- [ ] Locked benchmark dataset of ~30 fictional handwritten prescriptions with ground-truth labels (Owner: D)
- [ ] Separate error reporting for **drug name**, **strength**, and **frequency** extraction (Owner: D)
- [ ] Formal abstention criteria (when to leave fields empty instead of guessing)
- [ ] Model versioning, retraining policy, and bias/script coverage notes (English, Hindi, Punjabi)
- [ ] Qualified clinical/pharmacist review of matching failure modes and look-alike brand handling
- [ ] Approval of `DraftLine` schema change if replacing the current `PrescriptionItem` / `/ocr/read` payload
