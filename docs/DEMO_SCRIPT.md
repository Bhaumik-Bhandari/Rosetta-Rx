<!-- Owner: A | explain: Live demo script for Rosetta Rx (Person A, 2-point task from Build Spec section 9). Uses only existing fictional demo data and current prototype screens. -->
# Rosetta Rx — Demo Script

> **Task:** Person A — *Demo script and feedback from one or two doctors* (2 points, due 12 Jan 2027)
> **Companion worksheet:** [docs/DOCTOR_FEEDBACK.md](./DOCTOR_FEEDBACK.md)
> **Scope note:** This script covers the working patient-first prototype. The 4-point Hand-over Visit *Doctor mode / PIN lock* task is **not** implemented here and is marked clearly below as planned.

## Ground Rules (read aloud or keep visible)

- Rosetta Rx is an **educational prototype** using **fictional patients** and **unverified demo data**.
- Never describe a medicine list as **"safe"**. Say what was checked, what was found, and what was **not** checked.
- AI/reader output is a **draft only**. Nothing from a photo is saved until a user explicitly confirms each line.
- The paper prescription remains the real clinical record.

## Pre-Demo Checklist

1. App is running on port 3000 (`/` opens the login screen).
2. Confirm demo accounts work:
   - Patient: `patient1@demo.test` / `demo1234` (opens `/today`)
   - Worker: `worker1@demo.test` / `demo1234` (opens `/patients` with four fictional cases)
3. Confirm bundled fictional sample scan loads from **Scan** (`/demo-scan.png`).
4. Optional backup: pre-load a second tab on `/today` and `/medicines` so cached offline viewing can be demonstrated.
5. Have a printed or PDF copy of the **Schedule** screen ready in case a doctor prefers paper.
6. Reminder: in this preview environment the server uses an in-memory database that resets on restart, and the reader uses fallback demo lines when the separate Python OCR service is not running.

---

## 5-Minute Live Demo Walkthrough

### 0:00 – 0:35 | Framing & Problem
- **Screen:** `/login` (note the demo banner and language picker).
- **Say:**
  > "Patients often leave clinics with multiple handwritten or brand-name prescriptions, making it hard to spot duplicate ingredients, dose totals, or timing conflicts. Rosetta Rx helps patients and caregivers list medicines, see plain-language warnings with coverage notes, and follow a daily schedule — even offline."
- **Highlight:** Select **Language** picker (English / Hindi / Punjabi — draft translations pending native-speaker review).
- **Action:** Sign in as `patient1@demo.test` / `demo1234`.

### 0:35 – 1:30 | Patient Home (`Today`), Local Dose Tracking & Reminders
- **Screen:** `/today`
- **Show:**
  - Next scheduled dose and grouped daily times (morning, afternoon, evening, night).
  - Mark a dose **Taken** or **Skipped**, then show **Undo** and **Dose history** (`/dose-history`, 7-day / 30-day local view).
  - Mention the **in-app reminder banner** (runs while the app is open; browser notifications are opt-in).
  - Click the **Online / Offline** chip in the header to open **Sync status** (`/sync-status`) showing pending changes, open conflicts, and last sync attempt.

### 1:30 – 2:30 | Plain-Language Report & Printable Schedule
- **Screen:** `/medicines`
- **Show:**
  - `Demo Patient One`: **FeverEase 500** (`paracetamol` 500 mg) + **ColdAway Plus** (`paracetamol` 325 mg + `cetirizine` 5 mg) = **4650 mg/day** against the demo reference limit of **4000 mg/day** → flagged **`ASK SOON`**.
  - Point out the unverified **DEMO** badge and that the app never claims a list is "safe".
  - Mention the decorative **3D capsule illustration** (with 2D fallback and reduced-motion support).
  - Open the **printable schedule** and show how medicines are grouped by time of day for printing or handing to a doctor.
  - Open **QR Card** (`/card`) briefly: local QR preview with optional patient name, download, and print.

### 2:30 – 3:40 | Photo Scan → Draft Review → Manual Confirmation
- **Screen:** `/scan` → `/prescriptions/:id/review`
- **Action:** Click the bundled fictional sample button (`demo-scan.png`).
- **Show:**
  - Saved prescription image stays side-by-side with editable draft lines (`Tab FeverEase 500 mg BD x 5 days`, `Tab ColdAway Plus 1-0-1`, `Tab PainGo 400 mg OD`).
  - Confidence level is displayed on every line, and **Save** stays disabled until **every line is individually confirmed**.
  - Point out **Add manual line** / manual entry fallback so the app remains usable when the reader service is unavailable or wrong.
- **Say:**
  > "Nothing from a photo enters the record automatically. Even if the reader fails, manual entry and checks continue working."

### 3:40 – 4:15 | Accessibility & Local Family Profiles
- **Screen:** `/settings` and `/family`
- **Show:**
  - **Simple mode** (larger text, taller tap targets, stronger contrast).
  - **Read-aloud** control for patients who prefer listening (with voice fallback note).
  - **Family profiles** (`/family`): device-local only; data does not sync or share across accounts in this prototype.

### 4:15 – 5:00 | Four Fictional Safety Cases (Worker View)
- **Action:** Sign out, sign in as `worker1@demo.test` / `demo1234`, open `/patients`.
- **Walk through the 4 cases (from `docs/TEST_SCENARIOS.md`):**
  1. **Demo Patient One** — Repeated ingredient (`paracetamol` 4650 mg vs. 4000 mg demo limit) → **`ASK SOON`**.
  2. **Demo Patient Two** — `ClotGuard 5` (`warfarin`) + `CardioLite 75` (`aspirin`) demo severe interaction → **`ASK SOON`**.
  3. **Demo Patient Three** — `InfectoCure 500` (`amoxicillin`) matches recorded `amoxicillin` allergy → **`ASK SOON`**.
  4. **Demo Patient Four** — `BacterEx 500` (`ciprofloxacin`) + `StomachCalm` (`aluminium hydroxide`) demo spacing interaction (2 hours) → **`SPACE THEM OUT`**.
- **Close by noting what is planned next:**
  > "The next phase is the offline **Hand-over Visit** where a patient chooses what to share, locks the phone with a PIN for Doctor mode, and accepts any proposed changes after the visit — and until then, the printable summary stays ready on paper."

---

## Backup Plan If Something Fails Live

| Issue | Immediate Fallback |
|---|---|
| OCR/reader unavailable or wrong | Use **Manual entry** (`/patients/:id/prescription`) or **Add manual line** on Review — checks and schedule still run. |
| Network drops during demo | Show cached `/today` and `/medicines`, log a dose locally, and open **Sync status** (`/sync-status`) to show pending changes. |
| 3D illustration fails (WebGL off) | The 2D capsule fallback renders automatically; continue without mentioning WebGL. |
| Doctor prefers not to touch a device | Hand over the printed **Schedule** view or **QR card** (`/card`). |
| Preview container reset | Restarting re-seeds the 7 demo accounts and 4 fictional patients automatically. |

---

## Questions to Ask Doctors After the Demo

1. On first glance, is the difference between **`ASK SOON`**, **`SPACE THEM OUT`**, and **"not checked"** clear without relying on color?
2. Does showing **ingredient totals + source/unverified badges** help, or would you expect different phrasing during a short clinic visit?
3. When a patient brings a **printed schedule** (or QR card), what single field is missing or most distracting?
4. For the planned **Hand-over Visit** (paper prescription stays primary; app stores an unverified visit note), would you actually review and tap through it on the patient's phone, or prefer reading the summary only?
5. What single mistake or wording issue would make you stop trusting the app?

Record all responses directly in [docs/DOCTOR_FEEDBACK.md](./DOCTOR_FEEDBACK.md).
