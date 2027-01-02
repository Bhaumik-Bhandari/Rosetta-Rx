<!-- Owner: A | local setup and patient-first prototype. -->
# Rosetta Rx

Rosetta Rx is a patient-first prescription decision-support prototype using fictional, unverified demo data. Confirm medicine information with a doctor or pharmacist.

## Run on Windows

1. Install Node.js 20 LTS and Python 3.11.
2. In PowerShell in the repository root, run `npm install`.
3. Create the Python environment with `python -m venv ai-service/.venv`.
4. Install the service with `.\ai-service\.venv\Scripts\python.exe -m pip install -r ai-service/requirements.txt`.
5. Install CPU OCR and Tesseract comparison with `.\ai-service\.venv\Scripts\python.exe -m pip install -r ai-service/requirements-ocr.txt`.
6. Run `npm run dev:full` to start the client, API and reader together. Keep the terminal open. Alternatively, run `npm run dev` and `npm run dev:ai` in separate terminals.
7. Open http://localhost:5173. The API uses port 4000 and the reader uses port 8000.

The full launcher reuses responding Rosetta services. If a port is occupied and the service cannot be identified, it skips that startup and prints the health URL. Check the URL before using the app. Stop an unrelated process from its own terminal if it is using a required port.

Sign in as `patient1@demo.test` with password `demo1234`. The local worker demo uses `worker1@demo.test` with the same password and opens four fictional patient cases. The default database is temporary and reseeded on server startup.

## Patient screens

Patients start on Today after sign-in. Navigation includes My medicines, Scan, My records, Family and Settings. Scan supports photo upload and manual entry. Each suggested line requires confirmation. Try the fictional sample at `data/synthetic_prescriptions/demo-scan.png`.

The reader selects real OCR when its optional dependencies are installed and otherwise uses fixed demo lines. Set `ROSETTA_OCR_ENGINE=rapidocr` to require the real reader or `ROSETTA_OCR_ENGINE=mock` for fixed demo lines. Check http://localhost:8000/health for the running mode and comparison availability. Review displays comparison scores when both engines run.

If review reports that the reader is unavailable, start the reader and select **Retry photo reading**. Manually entered lines are preserved on retry.

Dose logs, family profiles and reminders are device-local. Reminders run while the app is open. Offline reload requires a previously loaded production PWA. The development server does not install the production service worker. Doctor sharing remains disabled.

For a caregiver demo, sign in as `patient1@demo.test`, open Family and choose Caregiver access. Grant a future expiry to `caregiver@demo.test` with explicit consent. Both demo accounts use `demo1234`. Sign in as the caregiver and open Family → Caregiver access to view the shared account profile online.

To check the production offline bundle, run `npm run build --workspace client` followed by `npm run verify:pwa`. This checks the generated cache files and navigation fallback. A browser network-off reload still needs a device test.

## Handoff

Read `docs/PROGRESS.md` for completed work and remaining acceptance checks, and `docs/HANDOFF.md` for setup and ownership. The full AI specifications are placeholders in this checkout.

## Sync status

Select the online or offline chip after signing in to open Sync status. It shows local pending changes, open conflicts, the last successful sync and the latest attempt. Use the sync button to retry when connected.
