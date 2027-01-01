<!-- Owner: A | explain: Tracks which code groups own, import, or depend on each other. Teammates use this map to estimate the impact of a change. -->
# Dependencies

| Module / file | Owner | Depends on | Used by | Contract |
|---|---|---|---|---|
| `README.md`, root manifests and dotfiles | A | npm, Node 20, Python 3.11 | all contributors | setup and script names from the foundation brief |
| `client/eslint.config.js`, `server/eslint.config.js` | A | ESLint 9 flat config | client and server lint scripts | local lint works without editing frozen server feature files |
| `client/vite.config.js`, `client/.env.example`, `server/src/config/index.js`, `server/.env.example` | A | Vite and Express environment config | local browser client and API | client `5173`, API `4000`, AI `8000` defaults |
| `ai-service/app/main.py` | A | FastAPI, configured CORS origin | client AI calls | `CORS_ORIGIN` defaults to `http://localhost:5173` |
| `client/src/services/apiClient.js` | A | `VITE_API_URL` and cached auth session | client API requests | API fallback `http://localhost:4000` |
| `client/src/features/today/TodayPage.jsx` | A | cached patient/prescription data, `SafetyReport.schedule`, local dose log repository | patient `/today` route | `DoseLog` in `docs/CONTRACTS.md`; dose logs remain local-only |
| `client/src/db/repos/doseLogs.js`, `client/src/db/db.js` | A | Dexie v2 `dose_logs` table | Today screen | additive local-only DoseLog schema |
| `client/src/sync/priority.js` | A | prescription safety report and optional image reference | manual entry, scan review, sync service | existing `Change.priority` enum |
| `client/src/db/repos/patientAccess.js`, `client/src/app/PatientAccessGuard.jsx` | A | Dexie, cached session, server patient list | patient routes and sync | account access to locally cached records |
| `client/src/db/repos/images.js`, `client/src/db/repos/__tests__/capturePersistence.test.js` | A | Dexie, fake-indexeddb in tests | capture and review | image and draft saved together locally |
| `server/src/routes/sync.js` | A foundation, B server handoff | patient visibility, appointment and share lookup, change and conflict models | client sync | existing sync API with role scoped access |
| `shared/schemas/doseLog.schema.json` | A | JSON Schema 2020-12, slot enum | contract validation and Today screen documentation | local-only DoseLog; no server API |
| client and server workspace manifests plus `package-lock.json` | A | pinned npm packages; Vite runner config loader for client build and tests | client lint, routing, build and tests; API validation, server and test dependencies | no forced major upgrades; 13 audit findings remain as recorded in `docs/DECISIONS.md` |
| `client/package.json`, `client/.env.example` | A (client area) | React, Vite, Dexie, router, PWA packages | `client/src/**` | client stack in task brief |
| `server/package.json`, `server/.env.example`, `server/README.md` | A now; B after handoff | Express, Mongoose, Ajv, auth and upload packages | `server/src/**`, `server/tests/**` | `docs/CONTRACTS.md`, server API list |
| `ai-service/.env.example`, `ai-service/README.md`, `ai-service/app/README.md` | A now; D and C after handoff | FastAPI settings, `docs/CONTRACTS.md`, implemented service modules | service maintainers and teammates during handoff | AI endpoint request and response shapes in `docs/CONTRACTS.md` |
| `AI_BUILD_SPEC.md`, `AI_ML_SPEC.md` | A | specifications to be supplied by Person A | all teammates | placeholders only; not authoritative contracts yet |
| `docs/CONTRACTS.md` | A | `shared/schemas/**` (Stage 1) | client, server, AI service | shared data and API shapes |
| `docs/DECISIONS.md`, `docs/CHANGELOG.md` | A | foundation task decisions and stage work | all contributors | documented choices and changelog format |
| `docs/CODE_TOUR.md`, `docs/DEPENDENCIES.md`, `docs/OWNERSHIP.md`, `docs/HANDOFF.md` | A | repository structure and ownership table | all contributors | ownership boundaries in task brief |
| `docs/TEST_SCENARIOS.md` | A now; C after handoff | fake cases from section 8.4 | client engine tests | demo-only, `verified=false` data policy |
| `shared/constants/{app,enums}.js` | A | none | client, server, manifest builder | branding and enums in `docs/CONTRACTS.md` |
| `shared/schemas/*.schema.json` | A | JSON Schema draft 2020-12 | server validation, contract check | `docs/CONTRACTS.md` |
| `shared/validate.js`, `scripts/validate_contracts.js` | A | Ajv, ajv-formats, nested prescription schemas, contract examples | server middleware and quality gate | schema validation result shape |
| `scripts/verify_pwa_build.js` | A | generated client build, Node.js | `npm run verify:pwa` | checks cache files and navigation fallback |
| `data/README.md`, `data/synthetic_prescriptions/README.md` | A now; C and D after handoff | shared drug, interaction, and prescription schemas | KB builder, safety engine, AI parser | Stage 1 schemas and section 8 demo data |
| `client/src/features/{review,safety,schedule,doctor,booking,notifications,elderly,visuals3d,qr}/README.md` | A now; B, C, or D after handoff | `docs/OWNERSHIP.md`, `docs/CONTRACTS.md`, current feature code | feature owners during handoff | ownership and stable contracts; no runtime dependency |
| `client/src/i18n/README.md` | A now; B after handoff | stable locale keys and client shell | client UI | i18n scaffold in Stage 8 |
| `client/public/{icons,data}`, `client/src/{app,auth,db,engine,features,services,sync,components,styles}` | A foundation | future shared schemas and client workspace packages | client app | client tree in foundation brief |
| `server/src/{config,middleware,models,routes,services,seed}`, `server/tests` | A foundation; B after handoff | server workspace and shared schemas | Express app and API consumers | server tree and API list in brief |
| `ai-service/{training,models,tests}` | A now; D after handoff | future AI/ML specification | AI service | `AI_ML_SPEC.md` when supplied |
| `ai-service/app/{ocr,matching,parsing}` | A now; D after handoff | RapidFuzz, CSV KB, AI endpoint schemas | AI service API | AI endpoint contract in brief |
| `ai-service/app/duplicates` | A now; C after handoff | demo patient matching rules | duplicate-score endpoint | AI endpoint contract in brief |

## Patient medicines
- `patientReport.js` uses the existing client safety engine and cached knowledge base for Today and My medicines.
- `MedicineReport.jsx` uses `medicineCards.js`, `messages.js`, and schedule print styles.
- `seed/patientScenarios.js` loads the generated patient cases from `data/synthetic_prescriptions/patient-scenarios.json`.
- `scripts/build_patient_scenarios.js` regenerates those cases from the illustrative knowledge base and existing engine.
## Patient records and sync
- CaregiverPage uses the authenticated API and saved safety wording. The caregiver routes use Share, User, Patient and Prescription models and never grant sync access.
- The offline flow integration test uses fake IndexedDB, the client repositories, the Express app and MongoMemoryServer. It checks reconnection and conflict recovery without a browser.
- HistoryVerification uses verifyHistory.js and the audit endpoint. The endpoint checks patient visibility before reading the hash chain.
- Records and conflict screens use the local Dexie tables, the session service and the existing patient and conflict endpoints.
- Patient editing uses the device clock and an atomic local write to the patient and change tables.
- The sync service uses the existing API client and patient timeline endpoints. Uploaded image references are cached locally for retry.
- Layout starts and stops the sync loop with the signed-in session. Today and My records refresh their local views after sync.
## Patient persistence and OCR comparison

The client uses fake-indexeddb as a development dependency for local storage tests. The reader uses tesserocr for the optional English Tesseract comparison. Model attribution is in ai-service/models/README.md.
## QR card

The client uses qrcode 1.5.4 to generate QR images locally. The dependency is loaded when a card is generated. Its browser API is documented at https://github.com/soldair/node-qrcode.
