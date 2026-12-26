<!-- Owner: A | explains patient-first setup and team responsibilities. -->
# Rosetta Rx handoff

The patient-first prototype includes Today, My medicines, capture and review, manual entry, records, family profiles, settings and local dose tracking. The reader and name matcher are available for demonstration. Medical data remains fictional and unverified.

## Run locally

1. In PowerShell in the repository root, run `npm install`.
2. Create the AI environment with `python -m venv ai-service/.venv`.
3. Install dependencies with `.\ai-service\.venv\Scripts\python.exe -m pip install -r ai-service/requirements.txt`.
4. For real CPU OCR, run `.\ai-service\.venv\Scripts\python.exe -m pip install -r ai-service/requirements-ocr.txt`.
5. Run `npm run dev` and `npm run dev:ai` in separate terminals.
6. Open http://localhost:5173. The API runs on 4000 and reader on 8000.
7. Sign in as `patient1@demo.test` with `demo1234`. The worker demo is `worker1@demo.test` with the same password.

The default database is temporary. The reader uses fixed demo lines when optional OCR dependencies are absent. The fictional sample scan is at data/synthetic_prescriptions/demo-scan.png.

## Person B

Own the patient review, simple-mode and translation interfaces after handoff. Review Hindi and Punjabi wording with qualified speakers, complete remaining English-only screens, and preserve manual entry and explicit confirmation of each scanned line.

## Person C

Own the medicine report and schedule presentation, engine and illustrative data after handoff. Arrange qualified review of medical wording and replace unverified data only with approved sources.

## Person D

Own the reader, matching, parsing, training and optional medicine illustration after handoff. Preserve the existing API response shapes. Obtain the full ML specifications and approved evaluation data before making clinical accuracy claims.

## Person A

Own the app shell, local storage, sync, shared contracts and documentation. Coordinate shared schema changes with the team.

## Remaining acceptance

- Verify production PWA reload with the network disabled, queued changes after reconnection, and conflict resolution in two independent browser profiles.
- Family profiles are local only. Cross-account caregiver consent and time-limited sharing remain unimplemented.
- Read-aloud depends on available browser voices. Reminders run while the app is open.
- Doctor and supervisor workflows remain frozen until Person A explicitly starts secondary users.

Read docs/PROGRESS.md, docs/OWNERSHIP.md and docs/CONTRACTS.md before taking over an area.
