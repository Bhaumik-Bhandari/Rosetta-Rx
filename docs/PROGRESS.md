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

## Verify history on My records

My records now includes a Verify history button that calls `GET /api/audit/verify/:patientId` through `client/src/features/records/verifyHistory.js` and displays verified count, tampered entry id, offline, or error status using matching `en`/`hi`/`pa` draft keys. Client lint and all 46 client tests (21 test files) passed; native-speaker review of the new draft translations and browser acceptance remain open.
