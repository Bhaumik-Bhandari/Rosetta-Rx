<!-- Owner: A (tracking) | nextOwner: B / C | Clinical review packet for demo medical data and safety wording. -->
# Clinical review packet

> **Status: Demonstration-only — not clinically reviewed.** All medicines, interactions, and daily limits in the repository are marked `verified: false` and `DEMO ONLY - illustrative`. No doctor or pharmacist has signed off on the dataset or wording.

## Automated wording audit (2026-12-28)

- Checked `client/src/i18n/locales/en.js`, `client/src/features/safety/`, `client/src/engine/`, and `client/src/features/doctor/DoctorModePage.jsx` for the clinical verdict word `"safe"`.
- **Result:** Zero displayed `"safe"` clinical verdicts found. (One code comment in `DoctorModePage.jsx` documents the rule never to display "safe".)
- Shared schema validation (`node scripts/validate_contracts.js`): **11 / 11 PASS**.

## Unverified data files requiring review

| File | Contents | Current flag |
|---|---|---|
| `data/drugs.source.csv` | Demo brands, salts, strengths, adult `maxDailyMgBySalt` | Unverified demo data |
| `data/interactions.source.csv` | Demo drug-drug interaction pairs, severity, spacing hours | Unverified demo data |
| `client/public/data/drugs.json` | Generated browser KB copy | `verified: false` |
| `client/public/data/interactions.json` | Generated browser interaction copy | `verified: false` |
| `data/synthetic_prescriptions/patient-scenarios.json` | 4 fictional demo patients (`Demo Patient One`–`Four`) | Fictional demo cases |

## Key clinical questions for reviewer

1. Are any demo warning phrases (`ASK SOON`, `SPACE THEM OUT`, `not checked`, `cannot calculate`) misleading or overly reassuring?
2. For each drug/interaction kept for the demo, what authoritative source, version, and effective date should be attached (or should rows be replaced with `TestDrugA` / abstract demo labels)?
3. Verify age-under-18 handling: adult daily limits must be skipped with an explicit notice when patient age is under 18.
4. Confirm look-alike brand handling in manual entry and OCR review avoids auto-selection.
5. Note doctor interview feedback directly in `docs/DOCTOR_FEEDBACK.md` (currently blank pending real sessions).

## Reviewer sign-off

| Reviewer name | Role (pharmacist / doctor) | Date | Scope reviewed | Approval / conditions |
|---|---|---|---|---|
| *(pending)* | | | | Not approved |
| *(pending)* | | | | Not approved |

## User-reported review

On 2 January 2027, the project contributor reported that Dr Vidhi reviewed the ingredients, products, interactions, daily limits and warning wording. This records the contributor's report. Written sign-off and the exact reviewed source versions have not been supplied here. Demo-source rows remain unverified until their source references are resolved.
