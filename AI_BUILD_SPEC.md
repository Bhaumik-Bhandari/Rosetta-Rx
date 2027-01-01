<!-- Owner: A | Authoritative build specification reconciled from Rosetta_Rx_Agent_Guide_27a4f5aa.md and Rosetta_Rx_Build_Spec_363b23cf.md (Agent Guide takes precedence where they differ). -->
# Rosetta Rx — AI Build Specification

> **Source authority:** Reconciled on 2026-12-28 from the attached `Rosetta_Rx_Agent_Guide_27a4f5aa.md` (primary; replaces earlier plans where they differ) and `Rosetta_Rx_Build_Spec_363b23cf.md`.
>
> **Important:** Do **not** rewrite working repository code to match suggested folder names or databases below. Map contracts onto the existing repository (see **Repository mapping**).

## 1. Product and non-negotiable rules

Rosetta Rx is an educational prototype helping patients and caregivers list medicines, spot possible clashes, and follow a daily schedule. It does not replace a doctor or pharmacist.

1. **Never invent medicine facts, limits, or interactions.** Real entries need source, version, date, and qualified reviewer. Tests use fictional entries such as `TestDrugA`.
2. **AI only drafts text.** It never decides whether a medicine is safe or writes a clinical warning.
3. **Human confirmation first.** Nothing scanned from a photo is saved until the user confirms each line.
4. **Never display "safe".** Always show what was found and what was not checked.
5. **Offline core.** Manual entry, checks, and schedule work offline on the device.
6. **Fictional patients only.** No API keys or patient data in Git or logs.
7. **Coordinate shared types.** Announce any `shared/` schema or API contract change before editing.
8. **Report before coding.** State what exists, what is missing, and which files will change; never claim a test passed unless it was run.

## 2. Milestones & scope

- Mid-evaluation: **4 January 2027**
- Final evaluation: **14 January 2027**
- **Out of scope this month:** medical chatbot, video calls, medicine sales, diagnosis suggestions, FHIR export, on-device OCR, separate doctor website.
- **P7 secondary users (frozen):** `/doctor` dashboard, booking UI, and `/supervisor` dashboard remain frozen until Person A explicitly starts them. On-device **Hand-over Visit** (`/doctor-mode`, Section 9 of the Build Spec) is separate and does not create a doctor login or dashboard.

## 3. Feature ownership & priority

| ID | Feature | Owner | Phase | Current repo status |
|---|---|---|---|---|
| F01 | Medicine database and versions | B | 1 | Illustrative unverified CSV/JSON (`verified: false`); versioning/approval UI pending |
| F02 | Safety engine and coverage | B | 1 | `client/src/engine/*` exists; mapping to `runChecks` contract/coverage pending |
| F03 | Accounts and patient profiles | C | 1 | Demo auth + patient CRUD exist; persistent production DB pending |
| F04 | Manual entry and "Still taking this?" | C | 1 | Manual entry exists; `active`/`stopped`/`unsure` status & preview-before-save pending |
| F05 | Photo reading and line review | C + D | 1 | Capture/review + `ai-service` exist; real-browser upload acceptance open |
| F06 | Bag Check | C + D | 1 | Not started |
| F07 | Show Me Why | B | 1 | Not started |
| F08 | Offline, sync and conflicts | A | 1 | Dexie + PWA + sync + conflicts + Sync Status built; real-browser offline & 2-profile acceptance open |
| F09 | Daily schedule, print, Picture Schedule | B | 2 | Printable schedule exists; Picture Schedule pending |
| F10 | Pharmacist review console | B | 2 | Not started |
| F11 | Reminders and refills | C | 2 | In-app/opt-in browser reminders exist; refill estimate pending |
| F12 | Family view and "not recorded" alerts | A | 2 | Local-only family profiles exist; cross-account invite/withdraw pending |
| F13 | Hand-over Visit and booking | C (A: PIN mode) | 2 | A's `/doctor-mode` share/consent/PIN lock + `docs/DEMO_SCRIPT.md` built; doctor feedback pending; booking frozen |
| F14 | Spoken warnings and languages | D | 2 | EN/HI/PA draft locales (320 keys) + browser read-aloud built; native review & cached audio pending |
| F15 | Security, consent, deletion, access log | A + C | 1–3 | Auth/hash chain exist; audit review documented in `docs/SECURITY_REVIEW.md`; full consent/delete-account pending |
| F16 | Medicine Timeline | A | 3 | `Verify history` UI on `RecordsPage` + hash chain exist |
| F17 | Emergency Card | A | 3 | Local QR card (`/card`) built; real-browser scan acceptance open |
| F18 | 3D intro | A | 3 | Decorative capsule scene + Blood Lab login 3D scene built with reduced-motion/fallback |

**Cut order if late:** F18, F17, F16, F12, F11. Never cut F02, F07, or confirmation.

## 4. Repository mapping (spec vs actual codebase)

| Spec concept | Actual repository implementation |
|---|---|
| Suggested DB: PostgreSQL | Existing API uses Express + Mongoose (`server/src/models/*`), with in-memory fallback (`server/src/memoryModel.js`) when `MONGO_URI` is unset (AI Studio runtime). Do not migrate without team agreement. |
| Suggested dev ports | Local dev uses client `5173`, API `4000`, AI `8000`. AI Studio preview runs unified Express + built client + mock AI fallback on port `3000`. |
| Suggested `runChecks(patient, medicines, data)` | Existing pure client engine lives in `client/src/engine/` returning `SafetyReport` (validated by `shared/schemas/safetyReport.schema.json`). |
| Suggested `/api/read-photo` | Existing AI service exposes `POST /ocr/read`, `POST /match/drug`, `POST /parse/prescription`, `POST /patients/duplicate-score` (`docs/CONTRACTS.md`). |
| Suggested `/api/sync` | Existing server exposes `POST /api/sync/push` and `GET /api/sync/pull?since=<cursor>`. |
| Suggested `/api/history/:patientId` | Existing server exposes `GET /api/patients/:id/timeline` and `GET /api/audit/verify/:patientId`. |
| Hand-over Visit "Doctor mode" | Existing route `/doctor-mode` (`client/src/features/doctor/DoctorModePage.jsx`). Frozen P7 placeholders remain at `/doctor` and `/supervisor`. |
| Suggested UI palette (`#0B4F6C` / white) | Authenticated screens retain the accessible light teal/slate theme; the login screen uses the merged Blood Lab 3D dark-glass shell. |

## 5. Authoritative contracts & safety rules

- **Shared schemas in `shared/schemas/` and `docs/CONTRACTS.md` are authoritative** for the current codebase (verified with `node scripts/validate_contracts.js` — 11/11 PASS).
- Target Agent Guide additions (`ruleId`, `dataVersion`, `stockUnits`, `photoId`, `DataRelease`, `FamilyAccess`, `VisitNote`) must be agreed by the team before modifying `shared/schemas/`.
- **Core safety logic (Section 6 of Agent Guide):**
  - Check `active` and `unsure` medicines; skip `stopped`.
  - Duplicate: same ingredient in 2+ medicines.
  - Daily total: `strength × unitsPerDose × dosesPerDay` (use `maxDosesPerDay` for as-needed); warn only when **strictly above** the limit; missing values produce a "cannot calculate" note.
  - Interaction: match both ingredients in either order against a sourced entry.
  - Allergy: match by ingredient or class; unrecognised text produces a "cannot check this allergy" note.
  - Coverage: `checked` (known product + full details + reviewed data), `partly_checked` (user-entered / missing details or data), `not_checked` (no ingredient info).
  - Limits are adult demo values only; skip limit checks for age under 18 and say so.

## 6. Acceptance test cases (Section 8 of Agent Guide)

| Case | Expected |
|---|---|
| Two brands share `TestDrugA` | Duplicate warning |
| Combination product shares one ingredient | Duplicate warning |
| Test limit 100 mg; total 100 / 101 mg | No warning / warning |
| As-needed without maximum | "Cannot calculate" |
| Unknown medicine or allergy | Shown as not checked |
| Stopped / unsure medicine | Excluded / included |
| AI service off | Manual entry and checks work |
| Image containing instructions | Only draft text changes |
| Two offline edits | Both shown |
| Another user's ID | Access refused |
