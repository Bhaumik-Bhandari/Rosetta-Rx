<!-- Owner: A | explain: Gives a plain-language index of the project files so Person A can explain where features live. Add one entry for every created file, grouped by folder. -->
# Code Tour

## Install icons

- `client/public/icons/app.svg` | defines the original app icon | PWA branding
- `client/public/icons/app-192.png` | supplies a small install icon | PWA branding
- `client/public/icons/app-512.png` | supplies a large install icon | PWA branding
- `scripts/generate_app_icons.py` | renders PNG icons from the matching outlines | PWA tooling
- `scripts/test_app_icons.py` | checks PNG sizes and reproducibility | tooling tests

One line per file: `path | what it does | feature`.

## Root
- `README.md` | explains setup, run commands, and ports | project setup
- `AI_BUILD_SPEC.md` | placeholder for the full build spec | project contracts
- `AI_ML_SPEC.md` | placeholder for the AI and ML spec | AI service
- `package.json` | declares npm workspaces and shared commands | tooling
- `.gitignore` | excludes local and generated files from Git | tooling
- `.editorconfig` | shares whitespace and line-ending rules | tooling
- `.prettierrc` | sets shared formatter options | tooling

## Docs
- `docs/CONTRACTS.md` | placeholder for shared schemas and API shapes | contracts
- `docs/DEPENDENCIES.md` | maps file groups and their dependencies | handoff
- `docs/DECISIONS.md` | records stack and implementation choices | handoff
- `docs/CHANGELOG.md` | records completed foundation stages | handoff
- `docs/CODE_TOUR.md` | indexes files in plain language | handoff
- `docs/OWNERSHIP.md` | records teammate ownership boundaries | handoff
- `docs/TEST_SCENARIOS.md` | placeholder for demo safety scenarios | testing
- `docs/HANDOFF.md` | records feature status, setup, ownership interfaces, limits, and open acceptance | handoff
- `shared/constants/app.js` | single source for product name and tagline | branding
- `shared/constants/enums.js` | shared enum and slot-time constants | contracts
- `shared/validate.js` | Ajv wrapper with a consistent result shape | contracts
- `scripts/validate_contracts.js` | checks examples in the contract guide against schemas | contracts
- `scripts/verify_pwa_build.js` | checks production offline cache files and navigation fallback | PWA verification
- `shared/schemas/*.schema.json` | JSON Schemas for the shared record types; JSON files use `$comment` headers | contracts
- `shared/schemas/doseLog.schema.json` | defines the additive local-only patient dose action record | patient Today

## Ownership notes
- `client/src/auth/LoginPage.jsx` | routes successful sign-ins to the home page for their role | login
- `client/src/app/routes.jsx`, `client/src/app/Layout.jsx` | maps patient routes and shows patient navigation beside the worker navigation | client shell
- `client/src/db/db.js` | adds the version 2 device-local dose log table | offline storage
- `client/src/features/today/TodayPage.jsx` | shows today's scheduled demo doses, attention, local actions, and weekly summary | patient Today
- `client/src/db/repos/doseLogs.js` | reads and writes device-local taken and reminder actions | patient Today
- `data/README.md` | explains the C-owned demo KB source area | demo data
- `data/synthetic_prescriptions/README.md` | reserves synthetic prescription fixtures | demo data
- `server/README.md` | describes the B-owned API and server area | server
- `client/src/features/review/README.md` | records review flow ownership and no-auto-accept rule | prescription review
- `client/src/features/safety/README.md` | records safety display ownership and report contract | safety
- `client/src/features/schedule/README.md` | records schedule ownership and report contract | schedule
- `client/src/features/doctor/README.md` | records doctor workflow ownership | doctor
- `client/src/features/booking/README.md` | records booking ownership | appointments
- `client/src/features/notifications/README.md` | records in-app notification ownership | notifications
- `client/src/features/elderly/README.md` | records simple-mode placeholder ownership | accessibility
- `client/src/features/visuals3d/README.md` | records D's future 3D and fallback area | visuals
- `client/src/features/qr/README.md` | marks the future QR placeholder | QR
- `client/src/i18n/README.md` | records locale ownership and key rules | i18n
- `ai-service/README.md` | describes service purpose and ownership split | AI service
- `ai-service/app/README.md` | describes module ownership and endpoint contract | AI service
- `ai-service/training/README.md` | reserves future training code | AI/ML
- `ai-service/models/README.md` | reserves future model notes and artifacts | AI/ML
- `ai-service/tests/README.md` | reserves AI endpoint tests | AI service
- `server/src/app.js`, `server/src/index.js`, `server/src/db.js` | assemble Express, connect MongoDB, and start HTTP | server
- `server/src/config/index.js` | reads server runtime settings | server
- `server/src/middleware/{auth,roles,validate,error}.js` | authenticates, authorizes, validates, and shapes errors | server
- `server/src/models/{User,Patient,Prescription,Change,Conflict,Appointment,Notification,Slot,Share}.js` | defines MongoDB records and indexes | server data
- `server/src/routes/{health,auth,patients,prescriptions,uploads,sync,conflicts,audit,demo,appointments,notifications,supervisor,shares}.js` | serves the documented API endpoints | server API
- `server/src/services/{hashChain,bookingService,notificationService}.js` | implements chain hashing, booking, and notices | server services
- `server/src/seed/seed.js` | creates synthetic demo accounts, patients, and doctor slots | server seed
- `server/tests/api.test.js`, `server/jest.config.js` | exercise core API paths against in-memory MongoDB | server tests
- `server/tests/setup.js` | enables the guarded tamper route only within the test process | server tests

## Workspace manifests and environment examples
- `client/package.json` | declares client scripts and pinned, same-major audit updates | client tooling
- `client/.env.example` | lists client service URL settings | client setup
- `server/package.json` | declares server scripts and pinned, same-major audit updates | server tooling
- `server/.env.example` | lists server runtime settings | server setup
- `ai-service/.env.example` | lists AI service settings | AI service setup
- `.prettierrc` | formatter config uses JSON and cannot contain the required header | tooling
- `package.json` | npm manifest uses JSON and cannot contain the required header | tooling
- `client/package.json` | client workspace manifest uses JSON and cannot contain the required header | client tooling
- `server/package.json` | server workspace manifest uses JSON and cannot contain the required header | server tooling
- `package-lock.json` | records the installed npm dependency tree; JSON cannot contain the required header | tooling
- `client/eslint.config.js` | configures client source linting and generated-file exclusions | tooling
- `server/eslint.config.js` | configures server linting without changing frozen server feature files | tooling
- `client/vite.config.js` | configures React, PWA output, shared source access, and client port 5173 | client tooling
- `client/src/services/apiClient.js` | adds the session token and sends client API requests to the configured server | client API
- `server/src/config/index.js` | reads server settings and uses local API port 4000 by default | server setup
- `ai-service/app/main.py` | serves mock OCR and parsing routes with browser CORS configured from the environment | AI service
- `docs/PROGRESS.md` | tracks completed patient-first work and open acceptance across stages | handoff

## Patient medicines and demo cases
- `client/src/features/safety/messages.js` | contains patient wording templates | medicines
- `client/src/features/safety/medicineCards.js` | formats report findings and schedule groups | medicines
- `client/src/features/safety/patientReport.js` | combines saved prescriptions using the existing engine | patient schedule
- `client/src/features/safety/MedicineReport.jsx` | renders findings and the printable schedule | medicines
- `client/src/features/safety/MedicinesPage.jsx` | loads cached patient medicines | medicines
- `client/src/features/safety/__tests__` | checks report presentation and the four cases | client tests
- `client/src/features/today/todaySchedule.js` | maps saved schedules and dose logs to calendar days | Today
- `scripts/build_patient_scenarios.js` | generates the four illustrative cases | demo data
- `data/synthetic_prescriptions/patient-scenarios.json` | stores the generated unverified cases | demo data
- `server/src/seed/patientScenarios.js` | adds missing demo prescriptions to matching demo patients | patient seed
## Patient records and sync

- `client/src/features/records/HistoryVerification.jsx` | displays history verification results | records
- `client/src/features/records/verifyHistory.js` | requests verification for synchronized histories | records
- `client/src/features/records/__tests__/verifyHistory.test.js` | checks verification states and offline handling | client tests
- `server/tests/auditAccess.test.js` | checks verification access for each role | server tests
- `client/src/features/records/RecordsPage.jsx` | shows the local prescription timeline and sync state | records
- `client/src/features/records/ConflictsPage.jsx` | lets a person choose a saved value or enter another | records
- `client/src/features/records/comparePrescriptions.js` | compares saved prescription lines | records
- `client/src/features/records/__tests__/comparePrescriptions.test.js` | checks comparison results | tests
- `client/src/features/records/__tests__/syncOrder.test.js` | checks queue priority ordering | tests
- `client/src/features/patients/PatientEditPage.jsx` | edits patient details on the device | patient records
- `client/src/db/repos/patientEdits.js` | saves field edits and queues their changes together | offline records
- `client/src/sync/syncService.js` | sends queued changes, retries and refreshes patient timelines | sync
- `client/src/sync/__tests__/syncService.test.js` | checks acknowledgements, ordering and retries | tests
## Accessible patient flow and reader

- `client/src/features/elderly/preferences.js` | stores display and language preferences | settings
- `client/src/features/elderly/QuestionSteps.jsx` | presents supported forms one question at a time | accessible forms
- `client/src/features/elderly/SettingsPage.jsx` | provides patient preferences | settings
- `client/src/features/elderly/ReadScheduleControls.jsx` | provides schedule read-aloud controls | Today
- `client/src/features/elderly/speech.js` | selects available browser voices | read-aloud
- `client/src/features/elderly/__tests__/speech.test.js` | tests voice selection | client tests
- `client/src/features/family/FamilyPage.jsx` | manages local family profiles | family
- `client/src/features/family/CaregiverPage.jsx` | manages consent and displays online read-only views | family
- `server/src/routes/caregiverShares.js` | enforces caregiver consent, expiry and revocation | API
- `server/src/seed/caregiverDemo.js` | seeds a separate fictional caregiver account | demo setup
- `client/src/i18n/index.js` | configures translation lookup | client UI
- `client/src/i18n/locales/en.js` | supplies English strings | translations
- `client/src/i18n/locales/hi.js` | supplies draft Hindi strings | translations
- `client/src/i18n/locales/pa.js` | supplies draft Punjabi strings | translations
- `client/src/i18n/__tests__/locales.test.js` | checks locale keys | client tests
- `client/src/features/visuals3d/CapsuleScene.jsx` | renders the capsule scene | medicine report
- `client/src/features/visuals3d/CapsuleFallback.jsx` | renders a 2D fallback | medicine report
- `client/src/features/visuals3d/MedicineIllustration.jsx` | selects the illustration | medicine report
- `client/src/features/visuals3d/capsuleMesh.js` | builds the capsule geometry | scene
- `client/src/features/visuals3d/__tests__/capsuleMesh.test.js` | checks mesh geometry | client tests
- `ai-service/app/ocr/reader.py` | runs the CPU reader or explicit demo fallback | reader API
- `ai-service/app/matching/features.py` | extracts name matching features | ranker
- `ai-service/app/matching/candidates.py` | ranks candidate names | matching API
- `ai-service/training/train_ranker.py` | trains the fictional name ranker | training
- `ai-service/training/make_demo_scan.py` | generates a fictional scan | demo fixture
- `ai-service/models/name-ranker.json` | stores trained weights | matching
- `ai-service/requirements-ocr.txt` | pins optional CPU OCR dependencies | setup
- `ai-service/tests/test_real_ocr.py` | checks the real reader | Python tests
- `ai-service/tests/test_ranker.py` | checks candidate ranking | Python tests
- `data/synthetic_prescriptions/demo-scan.png` | supplies a fictional scan for testing | demo

- `client/src/i18n/LanguagePicker.jsx` | provides the shared language selector | login and settings
- `client/src/i18n/__tests__/patientLabels.test.jsx` | renders translated login labels | client tests
- `client/src/features/review/readingLines.js` | prepares unconfirmed suggestions and blank manual lines | review
- `client/src/features/review/__tests__/readingLines.test.js` | checks empty readings and candidate limits | client tests
- `client/src/features/safety/refreshMedicineData.js` | preserves cached reports after a failed refresh | medicines
- `client/src/features/safety/__tests__/refreshMedicineData.test.js` | checks cached refresh behavior | client tests
- `ai-service/app/ocr/tesseract_reader.py` | reads English text with Tesseract | OCR comparison
- `ai-service/tests/test_ocr_comparison.py` | checks both readers and score selection | Python tests
- `ai-service/models/tessdata/eng.traineddata` | supplies the English Tesseract model | OCR
- `ai-service/models/tessdata/LICENSE` | records the upstream model license | attribution
- `client/src/db/repos/__tests__/doseLogs.persistence.test.js` | checks dose persistence after reopening IndexedDB | client tests
- `client/src/features/today/DoseActions.jsx` | provides local dose actions and undo | Today
- `client/public/demo-scan.png` | supplies the fictional scan from the capture screen and offline PWA | demo
## Application shell and sync status

- `client/src/app/AppBoundary.jsx` | displays a reload option after a render failure | app shell
- `client/src/app/NotFoundPage.jsx` | offers a route home for unknown links | app shell
- `client/src/app/SyncStatusPage.jsx` | displays sync attempts, queue counts and retry | app shell
- `client/src/sync/priority.js` | makes severe prescription changes urgent and image-backed changes bulk | sync
- `client/src/sync/__tests__/priority.test.js` | checks severe, image and manual prescription priorities | client tests
- `client/src/db/repos/patientAccess.js` | records account access to cached patients | offline storage
- `client/src/db/repos/__tests__/patientAccess.test.js` | checks account access and family ownership | client tests
- `client/src/app/PatientAccessGuard.jsx` | checks direct patient and prescription links | app routing
- `client/src/db/repos/__tests__/capturePersistence.test.js` | checks image and draft recovery after reopening IndexedDB | client tests
- `client/src/sync/syncStatus.js` | reads local sync summaries | sync status
- `client/src/sync/__tests__/offlineFlow.integration.test.js` | runs client offline sync against the real API and an isolated database | integration tests
- `client/src/sync/__tests__/syncStatus.test.js` | checks local status summaries | client tests
## Demo QR card

- `client/src/features/qr/QrCardPage.jsx` | displays, downloads and prints a local demo card | Person A
- `client/src/features/qr/cardText.js` | formats selected saved lines for the QR | Person A
- `client/src/features/qr/qr-card.css` | styles the card and printed view | Person A
- `client/src/features/qr/__tests__/cardText.test.js` | checks text selection and QR generation | client tests
## Local dose history

- `client/src/features/timeline/DoseHistoryPage.jsx` | displays local dose actions by date range | timeline
- `client/src/features/timeline/doseHistory.js` | groups recorded actions by scheduled day | timeline
- `client/src/features/timeline/__tests__/doseHistory.test.js` | checks calendar windows and missing records | client tests
