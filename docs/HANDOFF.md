<!-- Owner: A | explain: Summarizes the current prototype, setup, ownership boundaries, and open acceptance work. Teammates use it to take over a feature without changing shared contracts. -->
# Rosetta Rx handoff

## Current state

This is a patient-first prototype with fictional, unverified medical data. Patient workflows are the active scope. The existing doctor and supervisor server work stays in place, but their client workflows remain frozen until Person A says **“start the secondary users.”**

### Prototype feature status

| # | Feature | Status | What is present and what still needs checking |
|---:|---|---|---|
| 1 | Local development stack and setup | Real | `npm run dev` starts the client and API; `npm run dev:ai` starts the reader. README has the Windows setup. The default MongoDB is temporary and reseeded at server start. |
| 2 | Four-role demo login and cached session | Real | Patient, worker, doctor and supervisor demo accounts use JWT login and an IndexedDB-cached session with expiry. Verify true network-off reload as part of acceptance. |
| 3 | Patient create, list and detail | Real | Patient data is stored locally and queued for sync. Verify offline creation and later reconnect acceptance. |
| 4 | Manual prescription and photo capture | Real | Manual entry and camera/upload capture are wired; photos are saved in IndexedDB for review/retry. Browser upload acceptance is still open. |
| 5 | Prescription review | Real | Reader lines and candidates are reviewed one by one. A line must be confirmed or removed before save; manual entry is available when the reader is unavailable. Browser acceptance with AI on/off remains open. |
| 6 | Patient safety report and schedule | Real | The existing demo engine checks duplicates, interactions, allergies and schedule spacing. All medical rows and thresholds are illustrative and `verified=false`. |
| 7 | Local history, sync and conflicts | Real | Local outbox, priority ordering, retry, pull/push, conflict resolution and the sync status screen are implemented. Two-profile offline conflict acceptance remains open. |
| 8 | Tamper-evident history | Real | The server appends a hash chain and exposes history verification. The demo tamper route is guarded by `DEMO_MODE`; server tests cover the API. |
| 9 | Doctor module | Stub | Existing server routes, models and tests are retained. The client shows the frozen “coming later” placeholder; do not add doctor workflows until Person A starts P7. |
| 10 | Supervisor dashboard | Stub | Existing server counts route and tests are retained. The client shows a “coming later” placeholder; do not add supervisor workflows until Person A starts P7. |
| 11 | Later-feature scaffolding | Real | Patient settings, draft translations, read-aloud fallback, local family profiles, consented online caregiver views, reminders, QR card, optional OCR comparison and a 3D illustration are present. Local family profiles cannot be shared. |
| 12 | Quality gate | Real | `npm run check` validates contracts and runs lint, client/server tests and AI Python tests. The full run passed 11 contract examples, 61 client tests, 12 server tests and 11 AI tests. The PWA build generated `sw.js` and 19 precache entries. Workspace audits reported 9 client and 4 server findings; major upgrades were not forced. |

## Run locally

From the repository root in PowerShell:

1. Install Node.js 20 LTS and Python 3.11.
2. Run `npm install`.
3. Create the AI environment: `python -m venv ai-service/.venv`.
4. Install AI dependencies: `.\ai-service\.venv\Scripts\python.exe -m pip install -r ai-service/requirements.txt`.
5. For optional CPU OCR and Tesseract comparison, install `ai-service/requirements-ocr.txt` in that environment.
6. In separate terminals, run `npm run dev` and `npm run dev:ai`.
7. Open `http://localhost:5173`. API uses port 4000; AI service uses port 8000.

The server uses an in-memory database unless `MONGO_URI` is configured. Demo data is reset when the server starts. Reader mode falls back to fixed fictional lines if optional OCR packages are unavailable.

### Demo logins

Every seeded account uses the demo-only password `demo1234`.

| Role | Email |
|---|---|
| Patient | `patient1@demo.test` |
| Workers | `worker1@demo.test`, `worker2@demo.test` |
| Doctors | `dr.asha@demo.test`, `dr.ravi@demo.test`, `dr.meera@demo.test` |
| Supervisor | `supervisor@demo.test` |

## Teammate ownership and first tasks

The ownership table in `docs/OWNERSHIP.md` is authoritative. Keep `docs/CONTRACTS.md` and `shared/schemas/` stable unless Person A approves an additive change.

### Person B

- **Folders:** `server/**`; `client/src/features/{review,doctor,booking,notifications,elderly}/`; `client/src/services/aiClient.js`; `client/src/i18n/**`.
- **Interfaces to preserve:** `readPrescription(image)` and `parsePrescription(text)` in `client/src/services/aiClient.js`; the server API paths and response shapes in `docs/CONTRACTS.md`. Keep all six server API tests passing.
- **First task:** audit the existing review/AI fallback, language keys and simple-mode behavior against the current patient flow. Review and AI integration already exist; replace stale TODO notes with accurate docs before adding behavior. Keep explicit per-line confirmation in `ReviewPage.jsx`. Doctor and supervisor work remains frozen.

### Person C

- **Folders:** `client/src/engine/**`; `client/src/features/{safety,schedule}/`; `data/**`; `client/public/data/**`; `ai-service/app/duplicates/**`; `docs/TEST_SCENARIOS.md`.
- **Interfaces to preserve:** `resolveItem(rawOrBrand, kb)`; `parseFrequency(text)`; `findDuplicates(items, patient, kb)`; `findInteractions(items, kb)`; `findAllergyHits(items, patient)`; `buildSchedule(items, interactions)`; `buildSafetyReport(prescriptions, patient, kb)`. Preserve the documented result shapes in `docs/CONTRACTS.md` and the stable exports in `client/src/engine/index.js`.
- **First task:** verify the four synthetic cases against the current fixtures and improve deterministic engine coverage. Only use approved, cited medical data; current rows and limits are illustrative, not clinical guidance.

### Person D

- **Folders:** `ai-service/app/{ocr,matching,parsing}/`; `ai-service/app/{main.py,schemas.py}`; `ai-service/{training,models,tests}/`; `client/src/features/visuals3d/**`.
- **Interfaces to preserve:** `read_image_bytes(image_bytes)`, `match_drug(text)`, and `parse_prescription(text)`; keep the `/health`, `/ocr/read`, `/match/drug`, `/parse/prescription`, and `/patients/duplicate-score` response shapes in `docs/CONTRACTS.md`.
- **First task:** compare the existing reader, matcher and parser with the full AI/ML requirements after Person A supplies `AI_BUILD_SPEC.md`, `AI_ML_SPEC.md` and approved evaluation data. Keep the review screen contract intact and do not claim clinical accuracy from heuristic scores.

## Known limitations

- All medicine names, interactions, allergies and limits are synthetic, unverified demo data. The app is decision-support demonstration only; confirm medicine information with a doctor or pharmacist.
- Every read suggestion needs human confirmation. OCR can be unavailable or inaccurate; fixed mock lines are the fallback.
- Draft Hindi and Punjabi translations need qualified native-speaker review, and some screens remain English-only. Read-aloud depends on voices installed in the browser.
- Reminders run while the app is open. Background notifications are not promised. Additional family profiles stay on the device. Caregiver views of the account profile require a live connection and expire or can be revoked.
- A production PWA must be installed/loaded before offline reload can work. Network-off reload, reconnect queue processing and two-profile conflict behavior still need manual acceptance.
- The full AI build and ML specifications and reviewed evaluation data are not in this checkout. Current OCR comparison scores are heuristic, not clinically validated.
- `npm audit` reports 13 findings. Fixes available in the current decision record require major-version upgrades; do not force those without Person A's review.

## Open items for Person A

- Supply the full AI build and ML specifications and approved evaluation data.
- Arrange qualified review of medical wording and Hindi/Punjabi translations.
- Complete production offline/reconnect and two-profile conflict acceptance when a local browser is available.
- Decide how local family profiles should be used in the demo and when to start P7 secondary-user work.
- Review the remaining npm audit findings before any major dependency upgrades.

## Starting a teammate's AI session

Use this prompt verbatim, replacing the person and task placeholders:

```text
You are helping me build part of this project. First read AI_BUILD_SPEC.md fully (and AI_ML_SPEC.md if I am D or C),
then docs/CONTRACTS.md, docs/DEPENDENCIES.md, docs/OWNERSHIP.md and docs/HANDOFF.md.
I am person <A|B|C|D>. I own these folders: <from docs/OWNERSHIP.md>.
Follow the rules: edit only my folders; before editing any existing file, search for every usage, read every file that
imports it or is imported by it, and tell me the impact list first; never invent medical data; keep contracts unchanged
unless I approve; put the standard header (with @owner) on files I create; finish with a summary: CHANGED / IMPACT /
CONTRACTS / TESTS / NEEDS.
My task now: <task>
```

`AI_BUILD_SPEC.md` and `AI_ML_SPEC.md` currently contain placeholders, so teammates must not treat those placeholders as an authoritative medical or ML specification.
