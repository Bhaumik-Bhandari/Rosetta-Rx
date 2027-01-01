<!-- Owner: A | explain: Records the stack and implementation choices made for this foundation. It gives teammates a short reason for the selected tools and any simplifications. -->
# Decisions

## Patient Today screen

- Dose logs use a new local-only Dexie table. They are not added to the sync outbox or sent to the server in this stage.
- Dose times and displayed medicine rows come only from the existing confirmed prescription `SafetyReport.schedule`; the Today screen does not add medical or dose rules.
- “Remind me later” records a local pending log with a 15-minute `remindAt` value. It does not claim to schedule a device notification.

- 2026-12-21 — Keep the requested stack: React 18 and Vite for the client, Express and Mongoose for the server, FastAPI for the AI stub, and IndexedDB through Dexie for offline data. This keeps later work aligned with the task brief.
- 2026-12-21 — Use npm workspaces for `client` and `server`, and `concurrently` for the combined development command. The AI service remains a separately started Python process.
- 2026-12-21 — Pin exact npm package versions in each workspace manifest so installs are repeatable. `npm install` completed after network access was enabled and workspace-link creation was retried with elevation.
- 2026-12-21 — Use Ajv 2020 mode because the shared schemas declare JSON Schema draft 2020-12. The validator uses `ajv/dist/2020.js` and `ajv-formats`.
- 2026-12-21 — Initial exact npm pins installed successfully: root `concurrently@9.2.0`; client React/React DOM `18.3.1`, Vite `6.1.0`, React Router `6.30.0`, Dexie `4.0.11`, `vite-plugin-pwa@0.21.1`, Tailwind `3.4.17`, Vitest `3.0.5`, i18next `24.2.3`, and react-i18next `15.4.1`; server Express `4.21.2`, Mongoose `8.10.1`, Ajv `8.17.1`, Ajv formats `3.0.1`, bcryptjs `2.4.3`, jsonwebtoken `9.0.2`, cors `2.8.5`, dotenv `16.4.7`, and multer `1.4.5-lts.1`. Server tests use Jest `29.7.0` and Supertest `7.0.0`.
- 2026-12-21 — Put the MongoDB memory-server download cache under `server/.cache/` because the execution environment restricts writes to the user's profile cache. The directory is ignored by Git.
- 2026-12-21 — Seed demo records in the same in-memory database used by the running server. A separate seed process uses `MONGO_URI` when configured; the dev server seeds its own transient database at startup.
- 2026-12-23 — Apply non-major npm security updates for ESLint 9, React Router 6, Vitest 3, AJV 8, Express 4, Vite 6, Mongoose 8, and PostCSS 8. The two-workspace audit fell from 24 findings (7 critical) to 13 (6 critical). Do not force the remaining major upgrades: current fixes require Vitest 5, i18next 27, React Router 7, Mongoose 9 and MongoDB Memory Server 12; Workbox Build 7.4.1 still pulls vulnerable glob/minimatch and no patched Workbox Build 7 version is available. Revisit these with Person A before changing majors.
- 2026-12-29 — Run the client build and Vitest with Vite's `runner` config loader. The default config bundler hit `EPERM` writing a temporary config while the local Vite server was running; both build and test work with `--configLoader runner`. The production build generated the PWA service worker and 19 precache entries. The optional physics chunk is about 4.9 MB and triggers Vite's chunk-size warning; it remains separate from the main app bundle.

## Patient records and sync
- Cache the server's visible patient IDs per account. Guard direct record links and keep each account's pending changes and sync status separate on shared devices. The sync API applies the same patient visibility rules as the patient endpoints.
- Queue patient field edits separately so independent edits can merge through the existing sync endpoint.
- Save an uploaded image reference locally for retry. Keep the original photo in IndexedDB for review.
- Resolve a custom value by recording the selected candidate through the existing endpoint, then queueing the custom field edit.
- Refresh scoped patient timelines and retain pending local changes. The queue retries with a delay after failures.
## Patient accessibility and reader

- Keep additional family profiles on the device. The account profile can be shared through a separate consented, expiring, read-only caregiver view.
- Run reminders while the app is open and request browser notification permission only through the user interface.
- Use RapidOCR with OpenVINO on CPU for the local reader. Compare a contrast-adjusted image when the original result has low confidence.
- Train the name ranker on fictional name variations. Treat its results as suggestions requiring confirmation.
- Keep the capsule illustration decorative, with a 2D fallback and reduced-motion support.

## OCR comparison

Compare RapidOCR and Tesseract using confidence and relative text coverage. The scores are heuristic and require manual confirmation. The English Tesseract model is bundled with its upstream license and checksum.

## Install icons

The manifest includes 192px and 512px PNG icons alongside the SVG for browser compatibility. The standard-library Python script `scripts/generate_app_icons.py` renders matching outlines without adding a dependency. Run `python -m unittest discover -s scripts -p test_app_icons.py` to check the files.

## App shell recovery and sync status

Store the latest sync outcome and time in local metadata. The status page distinguishes blocked changes from other pending changes. Rendering failures offer a reload while retaining the local database.

## Development server watching

Watch server source and shared contracts during development. Tests and database cache files outside those directories should not restart the API.

## Dependency audit

The workspace audits reported 9 client findings and 4 server findings. The client report included 2 critical, 1 high and 6 moderate findings. The server report listed 4 critical findings, including the MongoDB dependency chain. The non-forced `npm audit fix --dry-run` proposed zero package changes. Reported fixes for the direct dependencies require major upgrades, which need Person A's review before adoption.
