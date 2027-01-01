# Rosetta Rx: Agent Build Guide

This file replaces the earlier plans where they differ.

## 0. Instructions for AI agents
1. Ask which person you are working for (A, B, C or D). Build only that person's features.
2. **Read the existing repository first** (https://github.com/Bhaumik-Bhandari/Rosetta-Rx). Reuse its framework, database, folders and auth. Do not rewrite working code or switch stacks. The names below are contracts to map onto the existing code.
3. Before coding, report: what already exists, what is missing, files you will change.
4. One feature per branch. Write tests for every “Done when” line.
5. If something is not specified, pick the simplest option that keeps section 1 true, and write the assumption in the pull request. Ask first if it affects medical meaning, privacy or shared types.
6. Never claim a test passed unless you ran it.

## 1. Product and non-negotiable rules
Rosetta Rx helps patients and caregivers know what medicines they hold, spot possible clashes and follow a daily schedule. It is an educational prototype.

- Never invent medicine facts, limits or interactions. Real entries need source, version and reviewer. Tests use `TestDrugA`.
- AI only drafts text. It never decides whether a medicine is safe or writes a warning.
- The user confirms every scanned item before it is saved.
- Never display “safe”. Always show what was not checked.
- Manual entry, checks and schedule work offline.
- Fictional patients only. No keys or patient data in Git or logs.

## 2. Features
| ID | Feature | Owner | Phase |
|---|---|---|---|
| F01 | Medicine database and versions | B | 1 |
| F02 | Safety engine and coverage | B | 1 |
| F03 | Accounts and patient profiles | C | 1 |
| F04 | Manual entry and “Still taking this?” | C | 1 |
| F05 | Photo reading and line review | C + D | 1 |
| F06 | Bag Check | C + D | 1 |
| F07 | Show Me Why | B | 1 |
| F08 | Offline, sync and conflicts | A | 1 |
| F09 | Daily schedule, print, Picture Schedule | B | 2 |
| F10 | Pharmacist review console | B | 2 |
| F11 | Reminders and refills | C | 2 |
| F12 | Family view and “not recorded” alerts | A | 2 |
| F13 | Hand-over Visit and booking | C | 2 |
| F14 | Spoken Warnings and languages | D | 2 |
| F15 | Security, consent, deletion, access log | A + C | 1–3 |
| F16 | Medicine Timeline | A | 3 |
| F17 | Emergency Card | A | 3 |
| F18 | 3D intro | A | 3 |

**Not this month:** medical chatbot, video calls, medicine sales, diagnosis suggestions, FHIR export, on-device OCR, separate doctor website.

## 3. User workflows
**First use:** sign in → add patient, age, allergies → Bag Check, photo or manual entry → confirm each item → run checks → warnings and coverage → schedule.

**Daily:** open Today → see dose due → mark taken → unmarked doses stay “not recorded”.

**New medicine:** add or scan → preview checks before saving → save or discard.

**Visit:** book → Show doctor → consent and PIN → doctor reviews and edits → checks → confirm visit → patient accepts changes → schedule updates.

**Data release:** draft entry → source attached → reviewer approves → new data version → tests → publish, or roll back.

## 4. Feature details
### F01 Medicine database
**Build:** About 40 ingredients and their common brands to start; products hold a list of ingredients with strengths. Fields: source, dataVersion, reviewStatus (draft, approved, retired), reviewer, date. Search by brand or ingredient, offline.

**Edge cases:** Same brand with different strengths; look-alike names; combination products.

**Done when:** Only approved entries can give `checked`; an old version can be restored.

### F02 Safety engine
**Build:** `runChecks(patient, medicines, data)` as a pure function running in the browser, following section 6. Each warning carries ruleId and dataVersion.

**Edge cases:** Missing strength, unknown allergy, as-needed without a maximum, unsure status, unresolved conflict.

**Done when:** All section 8 rule cases pass offline with no AI import.

### F03 Accounts and patients
**Build:** Reuse existing sign-in. Patient name, age, allergies, caregiver. Server checks ownership on every request.

**Edge cases:** Shared phone; two patients with similar names; show the patient name on every screen.

**Done when:** Changing an ID in a request cannot reach another user’s data.

### F04 Manual entry
**Build:** Brand search, or type ingredients from the strip (marked user-entered). Dose, times, food, as-needed. Status: active, stopped, unsure. Preview checks before save.

**Edge cases:** Unknown brand; duplicate save taps.

**Done when:** Unknown medicine saves and shows `not_checked`; stopped is excluded, unsure is included.

### F05 Photo reading
**Build:** Consent, crop, upload to `/api/read-photo`, return `DraftLine[]`. Each crop sits beside editable fields with its own confirm button.

**Edge cases:** Blurred image, non-prescription, instructions inside the image, timeout, offline. Treat all model output as untrusted and validate its format.

**Done when:** Unclear fields stay empty; nothing saves without confirmation; failure offers manual entry.

### F06 Bag Check
**Build:** Guided loop: photograph a strip or box → suggest matches → user picks or rejects → next → one combined result. Barcode only if the code maps to a verified product; otherwise text and manual entry.

**Edge cases:** Same box scanned twice (ask whether it is one or two); torn strip; no match.

**Done when:** An unconfirmed scan never enters the list; a session can pause and resume.

### F07 Show Me Why
**Build:** Tap a warning: plain sentence, the two brands, shared ingredient or rule, then source, version and reviewer under “More”. Built only from the check result.

**Edge cases:** Missing source means the rule is not published. Coverage notes get an explanation too.

**Done when:** Every warning type opens a matching explanation offline.

### F08 Offline and sync
**Build:** Installable PWA, local storage, queued changes with baseVersion. Stale version returns a conflict with both copies; checks use both until the user chooses. Persistent server database.

**Edge cases:** Restart mid-sync; repeated request (use a change ID); deletion on one device and edit on another (deletion needs confirmation).

**Done when:** Airplane-mode restart keeps working; no change is silently lost.

### F09 Schedule
**Build:** Today view with four slots, separate as-needed list, printable summary. Picture Schedule: icons plus a confirmed photo per medicine; text always shown.

**Edge cases:** No photo; long names; 200% text.

**Done when:** Stopped medicines are absent and the print is readable.

### F10 Review console
**Build:** Reviewer role: list drafts, view source, approve or reject, publish a version, roll back.

**Edge cases:** Reviewer must differ from the author.

**Done when:** An unapproved entry cannot reach a published version; actions are logged.

### F11 Reminders and refills
**Build:** Opt-in reminders; refill estimate from quantity held and confirmed schedule.

**Edge cases:** Permission denied, unsupported phone, as-needed medicines (no refill estimate).

**Done when:** Tested phones are listed; the app says when reminders only work while open.

### F12 Family view
**Build:** Patient invites a family member, can withdraw. Default is one daily summary of doses “not recorded”.

**Edge cases:** Offline patient phone: show last sync time, do not report missed doses as fact.

**Done when:** Withdrawal stops access and alerts at once on the server.

### F13 Hand-over Visit
**Build:** Book a fictional demo doctor. “Show doctor”: choose what to share, consent, PIN. One screen: allergies, medicines, warnings, unchecked items, question. Continue, change, stop or add; note; optional diagnosis. Check before confirm; override needs a reason. Patient accepts each change.

**Edge cases:** Double booking; refresh in Doctor mode keeps the lock; doctor declines (show printout).

**Done when:** Works offline after booking; confirmed note is locked; labelled “visit note, not verified”.

### F14 Spoken warnings
**Build:** Fixed message keys in English, Hindi, Punjabi; recorded phrases cached offline; medicine names stay on screen.

**Edge cases:** Missing audio or translation falls back to English text.

**Done when:** Native speakers approve; plays in airplane mode.

### F15 Privacy and security
**Build:** HTTPS, hashed passwords, encrypted server storage, rate limits, upload size limits, consent records, delete account, access log without medical text. A: security tests. C: consent, deletion, log.

**Edge cases:** Deleted data must not return through sync.

**Done when:** Access, deletion and consent tests pass.

### F16 Timeline
**Build:** Who changed what and when; server receipt order kept; hash-linked entries.

**Edge cases:** Wrong device clock. A full database rewrite is not detected.

**Done when:** Editing one old entry fails verification.

### F17 Emergency Card
**Build:** Printable QR holding the chosen data as text, plus print date. Warn that anyone can scan it.

**Edge cases:** Too much data for one code: show a readable printed list.

**Done when:** Scans without internet.

### F18 3D intro
**Build:** 2.5 s Three.js capsule opening into four time slots; code-made shapes; skippable; once per session.

**Edge cases:** Reduced motion, no WebGL or slow load skips it.

**Done when:** Login and data are never delayed.

## 5. Data format and API
```ts
type Patient = { id: string; name: string; age: number;
  allergies: { text: string; ingredientId?: string; classId?: string }[];
  caregiverName?: string; version: number };

type Ingredient = { id: string; name: string; classIds: string[];
  maxDailyMg?: number; source?: string; reviewedBy?: string; reviewedOn?: string };

type Product = { id: string; brand: string; form: string;
  ingredients: { ingredientId: string; strengthMg: number }[] };

type Medicine = { id: string; patientId: string; enteredName: string;
  productId?: string;
  userIngredients?: { name: string; strengthMg?: number }[];
  unitsPerDose?: number;
  slots: ('morning'|'afternoon'|'evening'|'night')[];
  food?: 'before'|'after'|'any';
  asNeeded: boolean; maxDosesPerDay?: number;
  status: 'active'|'stopped'|'unsure';
  source: 'manual'|'photo'; confirmed: boolean; version: number };

type Coverage = 'checked'|'partly_checked'|'not_checked';

type Warning = { type: 'duplicate'|'daily_limit'|'interaction'|'allergy';
  medicineIds: string[]; messageKey: string;
  values: Record<string,string|number>; source: string };

type Interaction = { ingredientA: string; ingredientB: string;
  messageKey: string; source: string };

type CheckResult = { warnings: Warning[];
  coverage: Record<string, Coverage>;
  notes: { medicineId?: string; messageKey: string }[] };
```

The one function everyone calls:

```ts
runChecks(patient, medicines, data): CheckResult
```

```ts
type DataRelease = { version:string; publishedAt:string;
  ingredients:Ingredient[]; products:Product[]; interactions:Interaction[] };
type DoseLog = { id:string; medicineId:string; date:string; slot:string; takenAt?:string };
type FamilyAccess = { id:string; patientId:string; userId:string; grantedAt:string; withdrawnAt?:string };
type Appointment = { id:string; patientId:string; doctorName:string; slot:string;
  status:'booked'|'cancelled'|'completed' };
type VisitNote = { id:string; patientId:string; appointmentId?:string; question?:string;
  diagnosis?:string; note:string; overrideReason?:string;
  changes:{ medicineId?:string; action:'continue'|'change'|'stop'|'add';
    medicine?:Medicine; accepted?:boolean }[];
  sharedConsentAt:string; confirmedAt?:string };
```
Add `ruleId` and `dataVersion` to `Warning`, and `stockUnits?: number` and `photoId?: string` to `Medicine`.

| Endpoint | Purpose | Owner |
|---|---|---|
| `GET, PUT, DELETE /api/patients/:id` | Patient data | C |
| `POST /api/read-photo` | Draft lines | C |
| `POST /api/sync` | Changes and conflicts | A |
| `GET /api/history/:patientId` | Timeline and verification | A |
| `POST, DELETE /api/family` | Invite or withdraw | A |
| `GET /api/slots`, `POST, PUT /api/appointments` | Booking | C |
| `GET /api/data/latest` | Approved data version | B |
| `POST /api/review/*` | Approve, publish, roll back | B |

If the repository already has an equivalent route, extend it.

## 6. Safety logic

- Check medicines whose status is `active` or `unsure`. Skip `stopped`.
- **Duplicate:** the same ingredient appears in two or more medicines.
- **Daily total:** strength × units per dose × doses per day, added across medicines. Doses per day is the number of slots. For “as needed”, use `maxDosesPerDay`. Warn only when the total is **above** the limit. If a value is missing, add a “cannot calculate” note.
- **Interaction:** both ingredients match a sourced interaction entry, in either order.
- **Allergy:** match by ingredient or class. Unrecognised allergy text adds a “cannot check this allergy” note.
- **Coverage:**
  - `checked`: known product with all details needed, and reviewed data.
  - `partly_checked`: user-entered ingredients, or missing details or data.
  - `not_checked`: no ingredient information.
- The built-in limits are for the adult demo. For age under 18, skip limit checks and say so.

## 7. UI rules
White background, text `#101C24`, secondary `#52616B`, action `#0B4F6C`, warning `#9F1D20` on `#FBEFEF`. IBM Plex Sans with Devanagari and Gurmukhi fallbacks, bundled. Body 18px, buttons 52px, radius 6px. Rows and dividers, not stacks of cards. Warnings use words, not colour alone. Respect reduced motion.

## 8. Tests that must pass
| Case | Expected |
|---|---|
| Two brands share `TestDrugA` | Duplicate warning |
| Combination product shares one ingredient | Duplicate warning |
| Test limit 100 mg; total 100 / 101 mg | No warning / warning |
| As-needed without maximum | “Cannot calculate” |
| Unknown medicine or allergy | Shown as not checked |
| Stopped / unsure medicine | Excluded / included |
| AI service off | Manual entry and checks work |
| Image containing instructions | Only draft text changes |
| Two offline edits | Both shown |
| Another user’s ID | Access refused |

## 9. Flaws and what to do
| Flaw | Work needed | Owner | Can it be fully fixed? |
|---|---|---|---|
| Incomplete medicine list | Measure coverage on a test list, record gaps | B | No |
| No qualified reviewer yet | Recruit a pharmacist or teacher | A | Yes, if found |
| User confirms a wrong reading | Image crop, per-field confirm, task tests | D | No |
| Handwriting accuracy unknown | Locked test set, errors by field | D | Measured, not removed |
| Reminders vary by phone | Publish tested devices | C | No |
| Weak demo PIN | State it; real release needs re-authentication | A | Later |
| History can be fully rewritten by an admin | Store latest hash elsewhere | A | Partly |
| Demand and payer unproven | Interview caregivers, pharmacists, doctors | B | Needs evidence |
| Repository database resets on restart | Move to persistent storage first | C | Yes |
| Legal duties for real use | Legal review before launch | A | Outside this month |

## 10. Work split and schedule
**A (40):** F08 8, F12 8, F15 security 6, F16 4, F17 4, F18 2, reviewer sessions 4, pitch and demo 4.

**B (40):** F01 8, F02 8, F07 5, F10 6, F09 4, tests and evidence 4, user interviews 3, README and deployment 2.

**C (40):** F03 and database 7, F05 service 6, F06 8, F11 6, F13 8, F04 3, F15 consent and deletion 2.

**D:** design system, F05 reading and review screen, F06 matching, F14, accuracy report, accessibility, backup video.

| Week | Goal | Exit check |
|---|---|---|
| 1 | Shared types, persistent database, F01–F04 | Manual entry gives checks offline |
| 2 | F05–F08 | Bag Check and Show Me Why work |
| 3 | F09–F15 | Section 8 passes |
| 4 | F16–F18, user tests, fixes | No new features in the last 3 days |

**If late, cut in this order:** F18, F17, F16, F12, F11. Never cut F02, F07 or confirmation.

**Daily routine:** pull → pick one task → test → pull request → one teammate reviews → merge. Announce shared-type changes first.

## 11. Demo script
1. Empty a bag of fictional medicine boxes and run Bag Check.
2. Show the duplicate and tap Show Me Why.
3. Invite a judge to add any medicine; show the result or “not checked”.
4. Turn off the internet and repeat a check.
5. Show the Hand-over Visit.
