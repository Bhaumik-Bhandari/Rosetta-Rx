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
2026-12-28 | A | verify history UI | Added Verify history button and status display on My records calling GET /api/audit/verify/:patientId, with en/hi/pa draft keys and unit tests | CONTRACT: unchanged | NEEDS: native-speaker review and browser check
