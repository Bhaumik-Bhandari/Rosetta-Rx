<!-- Owner: A | Tracks real-browser acceptance checks that cannot be replaced by unit tests or headless curl checks. -->
# Browser acceptance checklist

> **Status:** Automated unit tests (`22 files / 48 tests`), contract validation (`11 / 11`), lint, build, and HTTP endpoint checks pass. **No real-browser interactive acceptance session has been run here yet** — every item below remains honestly **Pending** until tested in a real browser (desktop + mobile where noted).

## Environment setup

- Production build running with `npm run build && npm start` (or deployed URL), plus optional Python AI service (`npm run dev:ai`) when testing real CPU OCR.
- Demo accounts: `patient1@demo.test` and `worker1@demo.test` (password: `demo1234`).
- Sample image: `data/synthetic_prescriptions/demo-scan.png`.

## Checklist

| # | Area | Steps | Expected | Status | Tester / date / notes |
|---|---|---|---|---|---|
| 1 | Camera / file upload | Sign in → Scan → upload `data/synthetic_prescriptions/demo-scan.png` (also test camera capture on mobile & an invalid >5 MB file). | Image previews locally; invalid files show size/type error; draft lines appear for manual review; nothing saves until each line is confirmed. | Pending real browser | |
| 2 | AI offline fallback | Stop AI service / block `/ocr/*` → try Scan → choose manual entry. | Clear error with manual-entry path; manual prescription entry and safety checks still work. | Pending real browser | |
| 3 | Production PWA offline reload | Load app online once as `patient1@demo.test` so records & KB cache → switch DevTools/OS to Offline → hard reload `/` and `/today` and `/medicines`. | App shell, cached Today schedule, medicines, and saved records load offline; SyncChip reads Offline. | Pending real browser | |
| 4 | Offline edit & reconnect sync | While offline, edit patient details or log a dose → verify Sync status shows pending change → go back online → Sync now. | Pending count drops after reconnect; local dose history persists across reload. | Pending real browser | |
| 5 | Two browser profiles & conflicts | Open Profile A (Chrome normal) and Profile B (Incognito / second browser), both signed in → edit the same patient field offline on both → reconnect both. | Stale write creates an open conflict showing both candidates; Resolve conflict keeps chosen/custom value and clears blocked count. | Pending real browser | |
| 6 | History verification | On `/records`, click Verify history. | Displays verified count matching server hash chain; fails cleanly when offline. | Pending real browser | |
| 7 | Caregiver / family interaction | On `/family`, create a local family profile, switch to it, confirm records stay on-device only and are not synced to another account. | Clear local-only notice; switching profiles updates active patient; cross-account caregiver sharing remains explicitly unavailable. | Pending real browser | |
| 8 | QR emergency card | On `/card`, select a confirmed prescription, toggle patient name, generate QR, download/print, and scan with a phone camera in airplane mode. | QR text matches preview and warns anyone can read it; readable printed fallback works if too long. | Pending real browser | |
| 9 | Doctor mode (Hand-over Visit) | On `/doctor-mode`, choose sections, tick consent, set a 4–6 digit PIN → try opening `/today` or reloading the page → enter wrong PIN, then right PIN. | Navigation stays locked and refresh keeps the lock until the right PIN is entered; notice labels it unverified visit note. | Pending real browser | |
| 10 | Accessibility & read-aloud | In `/settings`, toggle Simple mode, large text, high contrast, switch EN/HI/PA, and tap Read schedule on `/today`. | Contrast & 200% zoom remain legible; voice fallback message appears if a Hindi/Punjabi browser voice is missing. | Pending real browser | |
| 11 | Login 3D & reduced motion | Open `/login` on desktop, mobile width, and with `prefers-reduced-motion: reduce`. | 3D hero blood cell stays clear between panels; mobile stacks cleanly without overlap; animations respect reduced motion. | Pending real browser | |
