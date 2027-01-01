<!-- Owner: A | tracks patient-first implementation and verification. -->
# Rosetta Rx progress

## Implemented

- P0 — Local development stack, patient demo login, capture and manual fallback. The normal client, API and reader use ports 5173, 4000 and 8000.
- P1 — Today shows scheduled doses, local taken, skipped and undo actions, a weekly summary and in-app reminders. Reminders run while the app is open, including an in-app banner across patient screens. Browser notifications require opt-in and browser support.
- P2 — My medicines displays the existing safety report, a printable schedule and four fictional demo cases. Doctor sharing remains disabled.
- P3 — Capture, upload and a bundled demo scan, editable review with explicit line confirmation, searchable manual entry, records, comparisons, server history verification, local field edits, conflict resolution and the sync queue are connected. Severe prescriptions use urgent priority; other image-backed records use bulk priority.
- P4 — Setup and ownership docs are complete. The handoff includes the 12-feature status, demo accounts, B/C/D interfaces, limitations and remaining acceptance items.
- P5 — Settings include simple mode, larger text, high contrast, language selection and read-aloud with a voice fallback. Draft Hindi and Punjabi translations cover the main patient flow, login labels and printable schedule. Family profiles can be created and switched locally. The account profile supports consented, expiring, online read-only caregiver views.
- P6 — The normal reader uses RapidOCR on CPU through OpenVINO when installed. It compares a contrast-adjusted image when initial confidence is low and compares RapidOCR with Tesseract when both are installed. Review shows the selected reader and comparison scores. A trained name ranker uses variations of fictional knowledge-base names. The medicine report has an optional 3D capsule illustration with a 2D fallback and reduced-motion support.

## Verification

- Earlier browser checks covered Today, medicines, settings and family screens, including refreshed demo login; the 3D illustration rendered. The latest browser automation attempt could not reach the local listeners, so repeat manual browser acceptance when that connection is available.
- The running reader recognized a generated fictional scan and compared RapidOCR with Tesseract. Automated Python tests cover real OCR and matching. The generated scan is at data/synthetic_prescriptions/demo-scan.png.
- Latest `npm run check` passed: 11 contract examples, client and server lint, 61 client tests, 12 server API tests and 11 AI Python tests. Coverage includes session and capture persistence across IndexedDB reopen, offline-to-online sync retry, offline patient creation, prescription submission, conflict resolution, prescription priorities, history access and translated patient forms. The production PWA build generated `sw.js` and a 19-entry precache. Vite warns that the optional physics chunk is about 4.9 MB; pytest reports a dependency deprecation.
- Browser file-upload automation timed out. End-to-end upload acceptance remains open.
- An IndexedDB reopen test confirms the captured image and linked draft persist together. This covers local storage recovery; browser upload acceptance remains open.
- A server integration test simulates two independently cached offline edits, resolves the conflict, checks both refreshed views and detects a tampered hash. This does not replace browser acceptance.
- The shared validator now registers nested prescription schemas. A server test submits a reviewed fictional prescription and checks its timeline. All 11 documented contract examples validate.
- `npm run verify:pwa` checks the generated navigation fallback and confirms all local application bundles, icons and demo data are precached. It does not simulate a browser reload.
- Patient details, forms, access messages, navigation and background controls use the draft language files. Native-speaker review remains necessary.
- Separate npm audits reported 9 client and 4 server findings. A non-forced fix preview proposed no package changes. Major upgrades remain for review.
- An integration test runs the actual client sync service against Express and an isolated MongoDB. It verifies offline creation, IndexedDB reopen, reconnection, conflict resolution and history verification.

## Remaining

- Verify production PWA reload with the network disabled, pending changes after reconnection, and conflict resolution across two independent browser profiles.
- Have qualified reviewers check Hindi and Punjabi translations and medical wording. Some secondary screens remain in English.
- Caregiver views cover the account profile. Additional local family profiles remain on the device. Browser acceptance of the caregiver flow remains open.
- Obtain the full AI_BUILD_SPEC.md and AI_ML_SPEC.md and suitable reviewed data. The two OCR engines have been tested on fictional printed text. Their comparison scores are heuristic and have no clinical validation.
- P7 secondary users remain frozen until Person A explicitly starts them.

## Decisions for Person A

- Identify language and clinical reviewers.
- Provide the full ML specifications and approved evaluation data.
- Decide how family profiles should be used in the demo.

## Person A app shell and sync

Cached patient links, pending changes and sync status are scoped to the signed-in account. The shared sync API checks patient visibility before accepting edits or returning history. Account switching and access grants have automated coverage.

The authenticated connection chip opens Sync status. The page shows pending and blocked changes, open conflicts, the last successful sync and the latest attempt. It offers a retry and links to conflict review. Unknown routes offer a link home, and the app shows a reload option after a rendering failure. Local records remain in IndexedDB.
## Demo QR card

The patient QR card generates a local image from a selected confirmed prescription. The preview shows the included text and the patient name is optional. The card supports download and printing. Browser acceptance remains to be checked.
## Local dose history

Today links to a history of recorded dose actions. The view groups actions by scheduled day and offers 7-day and 30-day ranges using local data.
## PWA install icons

The production manifest includes 192px and 512px PNG icons and the original SVG. The HTML also supplies a touch icon. A reproducible Python script and tests maintain the PNG files.


## Imported update notes

<!-- Owner: A | tracks patient-first implementation and verification. -->
# Rosetta Rx progress

## Implemented

- P0 — Local development stack, patient demo login, capture and manual fallback. The normal client, API and reader use ports 5173, 4000 and 8000.
- P1 — Today shows scheduled doses, local taken, skipped and undo actions, a weekly summary and in-app reminders. Reminders run while the app is open, including an in-app banner across patient screens. Browser notifications require opt-in and browser support.
- P2 — My medicines displays the existing safety report, a printable schedule and four fictional demo cases. Doctor sharing remains disabled.
- P3 — Capture, upload and a bundled demo scan, editable review with explicit line confirmation, searchable manual entry, records, comparisons, local field edits, conflict resolution and the sync queue are connected.
- P4 — Setup, ownership and handoff notes maintained alongside the work.
- P5 — Settings include simple mode, larger text, high contrast, language selection and read-aloud with a voice fallback. Draft Hindi and Punjabi translations cover the main patient flow, login labels and printable schedule. Family profiles can be created and switched locally. Family data does not sync or share with another account.
- P6 — The normal reader uses RapidOCR on CPU through OpenVINO when installed. It compares a contrast-adjusted image when initial confidence is low and compares RapidOCR with Tesseract when both are installed. Review shows the selected reader and comparison scores. A trained name ranker uses variations of fictional knowledge-base names. The medicine report has an optional 3D capsule illustration with a 2D fallback and reduced-motion support.

## Verification

- Browser checks covered Today, medicines, settings and family screens, including refreshed demo login. The 3D illustration rendered.
- The running reader recognized a generated fictional scan and compared RapidOCR with Tesseract. Automated Python tests cover real OCR and matching. The generated scan is at data/synthetic_prescriptions/demo-scan.png.
- All 37 client tests, client lint and the production PWA build passed. All 11 Python tests passed with one dependency deprecation warning. The running client, API and reader returned HTTP 200. IndexedDB dose persistence also passed a close-and-reopen test using fake-indexeddb.
- Browser file-upload automation timed out. End-to-end upload acceptance remains open.

## Remaining

- Verify production PWA reload with the network disabled, pending changes after reconnection, and conflict resolution across two independent browser profiles.
- Have qualified reviewers check Hindi and Punjabi translations and medical wording. Some secondary screens remain in English.
- Cross-account caregiver consent and time-limited sharing are not implemented. Family profiles currently stay on the device.
- Obtain the full AI_BUILD_SPEC.md and AI_ML_SPEC.md and suitable reviewed data. The two OCR engines have been tested on fictional printed text. Their comparison scores are heuristic and have no clinical validation.
- P7 secondary users remain frozen until Person A explicitly starts them.

## Decisions for Person A

- Identify language and clinical reviewers.
- Provide the full ML specifications and approved evaluation data.
- Decide how family profiles should be used in the demo.

## Person A app shell and sync

The authenticated connection chip opens Sync status. The page shows pending and blocked changes, open conflicts, the last successful sync and the latest attempt. It offers a retry and links to conflict review. Unknown routes offer a link home, and the app shows a reload option after a rendering failure. Local records remain in IndexedDB.
## Demo QR card

The patient QR card generates a local image from a selected confirmed prescription. The preview shows the included text and the patient name is optional. The card supports download and printing. Browser acceptance remains to be checked.
## Local dose history

Today links to a history of recorded dose actions. The view groups actions by scheduled day and offers 7-day and 30-day ranges using local data.
## PWA install icons

The production manifest includes 192px and 512px PNG icons and the original SVG. The HTML also supplies a touch icon. A reproducible Python script and tests maintain the PNG files.

## Person A — Build Spec section 9 (Hand-over Visit)

- **Share choices, consent, Doctor mode and PIN lock (4 points, due 10 Jan):**
  - Implemented `/doctor-mode` (`client/src/features/doctor/DoctorModePage.jsx` and `doctorMode.js`) with section share checkboxes (allergies, confirmed medicines, demo warnings/findings, unchecked items), optional patient question, required consent + optional caregiver agreement, and a hashed 4–6 digit demo PIN lock persisted in `localStorage`.
  - Updated `Guards.jsx` and `Layout.jsx` so other app routes redirect to `/doctor-mode` and navigation/sign-out controls stay hidden until the matching PIN is entered. Added unit tests in `client/src/features/doctor/__tests__/doctorMode.test.js`.
- **Demo script and feedback from one or two doctors (2 points, due 12 Jan):**
  - Created `docs/DEMO_SCRIPT.md` covering the live 5-minute walkthrough using the existing demo accounts, four fictional patients, bundled demo scan, printable schedule, QR card, accessibility controls, and offline/reader fallbacks.
  - Created `docs/DOCTOR_FEEDBACK.md` with structured, blank interview templates for Doctor 1 and Doctor 2 (no feedback fabricated). Still requires 1–2 real doctor sessions to satisfy "Feedback is written down."
- **Synced from GitHub branch `A` (`2aa80ed`):**
  - Merged `Verify history` button, status helper, translations, and tests (`verifyHistory.js`) on `RecordsPage.jsx`.
  - Merged Blood Lab 3D bloodstream login background (`three`, `@dimforge/rapier3d-compat`), `AuthenticatedVideoBackground`, styles, and design docs while keeping patient nav, role redirects, Doctor mode PIN lock, and AI Studio port 3000 / in-memory DB setup.

## Person A — Spec reconciliation & review packets (2026-12-28)

- Replaced placeholder `AI_BUILD_SPEC.md` from `Rosetta_Rx_Agent_Guide_27a4f5aa.md` (primary) and `Rosetta_Rx_Build_Spec_363b23cf.md`, with an explicit repository mapping table.
- Updated `AI_ML_SPEC.md` with the implemented OCR/matching contract and remaining ML evaluation gaps (locked ~30-sample handwritten dataset and accuracy metrics still pending D).
- Added honest tracking packets (all unrun/human sign-offs left blank or **Pending**): `docs/BROWSER_ACCEPTANCE.md`, `docs/LANGUAGE_REVIEW.md` (320 draft keys across EN/HI/PA), `docs/CLINICAL_REVIEW.md` (zero displayed `"safe"` verdicts found), and `docs/SECURITY_REVIEW.md` (live `npm audit`: 11 findings — 4 critical, 1 high, 6 moderate; down from 13 after `mongodb-memory-server` removal; no major upgrades forced).
- Confirmed `node scripts/validate_contracts.js` passes **11 / 11**.
- **Security & test fixes applied:**
  - Added `server/src/middleware/patientAccess.js` and enforced role/ownership scoping on `GET /api/audit/verify/:patientId`, `POST /api/sync/push`, and `GET /api/sync/pull` (previously missing patient scoping).
  - Repaired `server/package.json` Jest path (`./node_modules/jest/bin/jest.js`), added `resetMemoryDb()` in `server/src/memoryModel.js`, and migrated `server/tests/api.test.js` off removed `mongodb-memory-server` with new cross-user security refusal tests (`7 / 7` server tests pass).
  - Updated F17 Emergency Card (`client/src/features/qr/cardText.js`, `QrCardPage.jsx`, `cardText.test.js`, and `en`/`hi`/`pa` locales) to include the print date and render a readable printable list fallback when a card exceeds QR capacity.
- **Verification:** `11 / 11` contracts, `7 / 7` server tests, `22 files / 48 tests` client tests, client & server lint, and production build all passed.
- No `.git` repository exists in this workspace, so no branch switch or push was performed.

## Remaining codeable features completed (2026-12-28)

- **Doctor dashboard (`/doctor`):** Appointment list, notification counts, date-filtered slot lookup (with `YYYY-MM-DD` validation in `appointments.js`), and seeded demo appointment/notification for `dr.asha@demo.test`.
- **Supervisor overview (`/supervisor`):** Uses `GET /api/supervisor/dashboard` to show clinic-wide patient count, urgent prescriptions, open conflicts link, and last sync timestamp/device. Role-restricted to `supervisor` (`403` for patients).
- **Appointment booking (`/booking`):** Lists demo doctors, loads open slots by date, books visits online with `POST /api/appointments`, displays upcoming visit reminder banner, and lists patient appointments.
- **Offline bag check (`/bag-check`):** Temporary bag checker (`localStorage` `rosetta_bag_check_v1`) that checks added known/unlisted items against the saved patient allergy list and demo interaction/duplicate rules without modifying saved prescriptions. Includes duplicate-box confirmation prompt.
- **Show me why (`MedicineReport.jsx`, `medicineCards.js`):** Every finding card now includes an expandable `<details>` block explaining the rule detail, source, and unverified demo-data disclaimer. Share button remains disabled per existing test contract.
- **Family caregiver access & daily summary (F12):** Added `FamilyAccess` model and `GET`/`POST`/`DELETE /api/family` routes (patient-only, self-invite refused, cross-user withdrawal refused, instant `withdrawnAt`). Updated `FamilyPage.jsx` with today's unrecorded dose count, offline last-sync note, and caregiver invite/withdraw UI.
- **3D capsule intro (`CapsuleIntro.jsx`):** Optional skippable once-per-session 2.5s intro overlay respecting `prefers-reduced-motion` and WebGL availability.
- **Translations:** Added matching EN, draft HI, and draft PA keys across `nav`, `family`, `supervisor`, `booking`, and `bagCheck` (including pure Gurmukhi fix for Punjabi caregiver labels).
- **Verification:** `11 / 11` contracts, `9 / 9` server tests (including F12 caregiver isolation & supervisor authorization), `23 files / 51 tests` client tests (including `locales.test.js` and `card.why` metadata checks).
- **Still external / human-only (not fabricated):** Real-browser acceptance testing (`docs/BROWSER_ACCEPTANCE.md`), native Hindi/Punjabi review (`docs/LANGUAGE_REVIEW.md`), clinical/pharmacist review & 1–2 real doctor interviews (`docs/CLINICAL_REVIEW.md`, `docs/DOCTOR_FEEDBACK.md`), handwritten ML benchmark dataset (`AI_ML_SPEC.md`), persistent MongoDB/PostgreSQL deployment, pre-recorded offline audio files, major npm dependency upgrades (`docs/SECURITY_REVIEW.md`), and Git push (no `.git` repo in workspace).

