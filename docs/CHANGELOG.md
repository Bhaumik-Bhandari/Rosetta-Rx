<!-- Owner: A | explain: Keeps a concise dated record of completed foundation stages and the contracts they affect. Each stage contributes one line in the agreed format. -->
# Changelog

2026-12-21 12:10 | A | foundation | Created Stage 0 repository structure, workspace scripts, setup guide, ownership map, and starter docs for Rosetta Rx | CONTRACT: none | NEEDS: none
2026-12-21 13:21 | A | shared contracts | Added ten JSON Schemas, Rosetta Rx constants, Ajv validation helper, and documented contract examples with a passing validator | CONTRACT: docs/CONTRACTS.md and shared/schemas/*.schema.json | NEEDS: none
2026-12-21 17:09 | A | server foundation | Added authentication, scoped records, sync conflict handling, hash audit, appointments, notifications, supervisor, uploads, shares, and six passing API integration cases | CONTRACT: API and record schemas in docs/CONTRACTS.md | NEEDS: Stage 3 client integration
2026-12-23 | A | patient-first P0 verification | Verified patient login, mock capture/review with AI on and off, photo/session reload after local preview shutdown; applied same-major npm fixes (24 findings to 13, 7 critical to 6); lint, all tests, and PWA build pass | CONTRACT: loopback ports and CORS; Dexie image persistence | NEEDS: true network-off sync-chip/pending-count check and review of major-version audit fixes; P1 not started
2026-12-23 | A | patient-first P1 | Added patient Today, role-aware navigation and start routes, and local-only Dexie dose logs based on existing schedule output; checks, build, and 11 contract examples pass | CONTRACT: additive DoseLog schema; local-only storage | NEEDS: browser acceptance with a confirmed prescription and persisted taken action; true network-off P0 check remains

2026-12-23 | A | patient-first P2 | Added plain language medicines, printable schedules, combined reports and four generated demo patient cases | CONTRACT: existing SafetyReport and Prescription | NEEDS: browser acceptance on the updated app shell

2026-12-23 | A | patient-first P3 and P4 | Connected camera and upload review, searchable manual entry, patient records, field editing, conflict resolution and the client sync queue. Added handoff notes and sync tests | CONTRACT: existing patient, prescription, change and conflict records | NEEDS: updated browser acceptance and true network-off testing
2026-12-21 | A | patient accessibility and reader | Added simple mode, draft translations, read-aloud, local family profiles, open-app reminders, capsule illustration, CPU OCR and a trained fictional name ranker | CONTRACT: existing reader and patient response shapes | NEEDS: clinical and language review, production offline and two-profile acceptance, full ML specifications

2026-12-21 | A | patient language and review | Added language selection on login, translated schedule labels and a clear manual fallback for empty readings. All 29 client tests, lint and the PWA build passed | CONTRACT: unchanged | NEEDS: native-speaker review
2026-12-21 | A | patient reliability and OCR | Preserved cached medicines after refresh failure, added retry, and compared RapidOCR with Tesseract on the fictional scan | CONTRACT: optional OCR comparison metadata | NEEDS: clinical review and production offline acceptance
2026-12-21 | A | local persistence test | Added IndexedDB close-and-reopen tests for dose actions | CONTRACT: unchanged | NEEDS: production browser offline acceptance
2026-12-21 | A | dose actions | Added per-dose skipped and undo controls with translated labels | CONTRACT: local DoseLog unchanged | NEEDS: browser acceptance
2026-12-21 | A | cross-screen reminders | Added in-app reminders across patient screens and refresh after dose actions | CONTRACT: unchanged | NEEDS: browser acceptance
2026-12-21 | A | bundled demo scan | Added a capture button for the existing fictional scan and included PNG files in the PWA cache | CONTRACT: unchanged | NEEDS: browser review acceptance
2026-12-21 | A | review recovery | Preserved recognized text when parsing fails and added a link to choose another image | CONTRACT: unchanged | NEEDS: browser acceptance
2026-12-21 | A | app shell and sync status | Added sync status and retry, attempt tracking, unknown-route recovery and a render fallback | CONTRACT: additive local sync metadata | NEEDS: browser acceptance
2026-12-21 | A | demo QR card | Added local QR generation, a text preview, optional patient name, download and print | CONTRACT: saved prescription read only | NEEDS: browser acceptance
2026-12-21 | A | local dose history | Added a patient timeline for recorded local dose actions with date ranges | CONTRACT: unchanged | NEEDS: browser acceptance
2026-12-21 | A | PWA install icons | Added PNG install icons, a touch icon and reproducible generation tests | CONTRACT: unchanged | NEEDS: device installation check
2026-12-28 17:02 | A | P4 handoff | Added the 12-feature status checklist, demo logins, teammate ownership/interfaces, limitations, AI-session prompt, and corrected stale ownership TODOs | CONTRACT: none | NEEDS: manual offline/reconnect/conflict acceptance and reviewer/spec inputs listed in HANDOFF.md
2026-12-28 17:08 | A | quality gate | Use Vitest's runner config loader so the client test command runs while the Vite preview is active; add session persistence, reconnect retry, and conflict resolution coverage | CONTRACT: none | NEEDS: production offline and two-profile browser acceptance
2026-12-29 04:13 | A | quality gate | Use Vite's runner config loader for client build and tests; verify the generated PWA service worker and update acceptance counts | CONTRACT: unchanged | NEEDS: manual offline/reconnect/two-profile acceptance; review the 4.9 MB optional physics chunk
2026-12-29 04:13 | A | sync priority | Route scanned image records to bulk priority while preserving urgent priority for severe findings; added tests for all three priority cases | CONTRACT: existing Change.priority enum | NEEDS: none
2026-12-29 | A | account scope | Restrict cached patient links, sync queues, status and server sync access to the signed-in account's visible records | CONTRACT: existing sync API | NEEDS: production browser acceptance
2026-12-29 | A | capture persistence | Save captured images and drafts through one repository transaction and verify both survive an IndexedDB reopen | CONTRACT: unchanged | NEEDS: browser upload acceptance
2026-12-29 | A | history verification | Add the Records verification control and restrict audit access to visible patients | CONTRACT: existing audit endpoint | NEEDS: browser acceptance
2026-12-29 | A | development server | Limit the API watcher to source files so test and cache writes do not restart it | CONTRACT: unchanged | NEEDS: local listener check
2026-12-29 | A | contract validation | Register nested prescription schemas and run contract examples in the quality gate; test offline patient creation and prescription submission | CONTRACT: unchanged | NEEDS: browser acceptance
2026-12-29 | A | PWA verification | Check generated offline cache files and navigation fallback with `npm run verify:pwa` | CONTRACT: unchanged | NEEDS: device network-off reload
2026-12-29 | A | offline integration | Exercise client sync with the real API and an isolated database through reconnection and conflict resolution | CONTRACT: unchanged | NEEDS: browser acceptance
2026-12-29 | A | patient language coverage | Translate patient forms, details, access and navigation messages and background motion controls | CONTRACT: unchanged | NEEDS: native-speaker review
2026-12-29 | A | caregiver access | Add consented, expiring read-only account views and a separate demo account | CONTRACT: additive Share fields and caregiver API | NEEDS: browser and native-language review


## Imported update notes

<!-- Owner: A | explain: Keeps a concise dated record of completed foundation stages and the contracts they affect. Each stage contributes one line in the agreed format. -->
# Changelog

2026-12-21 12:10 | A | foundation | Created Stage 0 repository structure, workspace scripts, setup guide, ownership map, and starter docs for Rosetta Rx | CONTRACT: none | NEEDS: none
2026-12-21 13:21 | A | shared contracts | Added ten JSON Schemas, Rosetta Rx constants, Ajv validation helper, and documented contract examples with a passing validator | CONTRACT: docs/CONTRACTS.md and shared/schemas/*.schema.json | NEEDS: none
2026-12-21 17:09 | A | server foundation | Added authentication, scoped records, sync conflict handling, hash audit, appointments, notifications, supervisor, uploads, shares, and six passing API integration cases | CONTRACT: API and record schemas in docs/CONTRACTS.md | NEEDS: Stage 3 client integration
2026-12-23 | A | patient-first P0 verification | Verified patient login, mock capture/review with AI on and off, photo/session reload after local preview shutdown; applied same-major npm fixes (24 findings to 13, 7 critical to 6); lint, all tests, and PWA build pass | CONTRACT: loopback ports and CORS; Dexie image persistence | NEEDS: true network-off sync-chip/pending-count check and review of major-version audit fixes; P1 not started
2026-12-23 | A | patient-first P1 | Added patient Today, role-aware navigation and start routes, and local-only Dexie dose logs based on existing schedule output; checks, build, and 11 contract examples pass | CONTRACT: additive DoseLog schema; local-only storage | NEEDS: browser acceptance with a confirmed prescription and persisted taken action; true network-off P0 check remains

2026-12-23 | A | patient-first P2 | Added plain language medicines, printable schedules, combined reports and four generated demo patient cases | CONTRACT: existing SafetyReport and Prescription | NEEDS: browser acceptance on the updated app shell

2026-12-23 | A | patient-first P3 and P4 | Connected camera and upload review, searchable manual entry, patient records, field editing, conflict resolution and the client sync queue. Added handoff notes and sync tests | CONTRACT: existing patient, prescription, change and conflict records | NEEDS: updated browser acceptance and true network-off testing
2026-12-21 | A | patient accessibility and reader | Added simple mode, draft translations, read-aloud, local family profiles, open-app reminders, capsule illustration, CPU OCR and a trained fictional name ranker | CONTRACT: existing reader and patient response shapes | NEEDS: clinical and language review, production offline and two-profile acceptance, full ML specifications

2026-12-21 | A | patient language and review | Added language selection on login, translated schedule labels and a clear manual fallback for empty readings. All 29 client tests, lint and the PWA build passed | CONTRACT: unchanged | NEEDS: native-speaker review
2026-12-21 | A | patient reliability and OCR | Preserved cached medicines after refresh failure, added retry, and compared RapidOCR with Tesseract on the fictional scan | CONTRACT: optional OCR comparison metadata | NEEDS: clinical review and production offline acceptance
2026-12-21 | A | local persistence test | Added IndexedDB close-and-reopen tests for dose actions | CONTRACT: unchanged | NEEDS: production browser offline acceptance
2026-12-21 | A | dose actions | Added per-dose skipped and undo controls with translated labels | CONTRACT: local DoseLog unchanged | NEEDS: browser acceptance
2026-12-21 | A | cross-screen reminders | Added in-app reminders across patient screens and refresh after dose actions | CONTRACT: unchanged | NEEDS: browser acceptance
2026-12-21 | A | bundled demo scan | Added a capture button for the existing fictional scan and included PNG files in the PWA cache | CONTRACT: unchanged | NEEDS: browser review acceptance
2026-12-21 | A | review recovery | Preserved recognized text when parsing fails and added a link to choose another image | CONTRACT: unchanged | NEEDS: browser acceptance
2026-12-21 | A | app shell and sync status | Added sync status and retry, attempt tracking, unknown-route recovery and a render fallback | CONTRACT: additive local sync metadata | NEEDS: browser acceptance
2026-12-21 | A | demo QR card | Added local QR generation, a text preview, optional patient name, download and print | CONTRACT: saved prescription read only | NEEDS: browser acceptance
2026-12-21 | A | local dose history | Added a patient timeline for recorded local dose actions with date ranges | CONTRACT: unchanged | NEEDS: browser acceptance
2026-12-21 | A | PWA install icons | Added PNG install icons, a touch icon and reproducible generation tests | CONTRACT: unchanged | NEEDS: device installation check
2026-12-28 | A | demo script and feedback log | Added docs/DEMO_SCRIPT.md and docs/DOCTOR_FEEDBACK.md for Person A's 2-point task; left 4-point Doctor mode/PIN lock task unstarted | CONTRACT: unchanged | NEEDS: 1-2 real doctor interviews to fill in feedback notes
2026-12-28 | A | doctor mode and PIN lock | Added /doctor-mode share choices, consent, hashed demo PIN lock, route guard enforcement, Show doctor nav link, and unit tests | CONTRACT: local-only Doctor mode state | NEEDS: 1-2 real doctor interviews and browser acceptance
2026-12-28 | A | sync GitHub branch A | Merged Verify history UI (5ed9456) and Blood Lab login/video backgrounds (2aa80ed) with three and rapier3d-compat, preserving role redirects, patient nav, Doctor mode PIN lock, and AI Studio port 3000 config | CONTRACT: unchanged | NEEDS: browser visual check on login and authenticated backgrounds
