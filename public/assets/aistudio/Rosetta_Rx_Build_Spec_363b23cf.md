# Rosetta Rx: Build Spec

**How to use this file:** give the whole file to your AI tool, then paste your prompt from section 8. Sections 1 to 5 apply to everyone.

## 1. Project

Rosetta Rx is a web app that helps patients and caregivers list medicines, check for problems and see a daily schedule. It is an educational prototype and does not replace a doctor or pharmacist.

- Mid-evaluation: 4 January 2027
- Final evaluation: 14 January 2027

## 2. Rules for everyone and every AI tool

1. Never invent medicine facts, limits or interactions. Real values need a source, date and reviewer. Use fake ingredients (`TestDrugA`) in tests.
2. AI reads photos into a draft only. It never decides whether a medicine is safe.
3. Nothing from a photo is saved until the user confirms each line.
4. Never display “safe”. Show what was found and what was not checked.
5. Manual entry, checks and schedule must work offline.
6. Use fictional patients only. Never put API keys in frontend code or Git.
7. Change shared types or API formats only after telling the team.

## 3. Technical setup

Suggested stack. If you have already started with another, agree on it and edit this section.

- Frontend: React, TypeScript, Vite, installable web app (PWA)
- Offline storage: IndexedDB with Dexie
- Backend: Node.js, Express, PostgreSQL
- Tests: Vitest

| Folder | Owner |
|---|---|
| `shared/types` | All, by agreement |
| `shared/rules`, `shared/data` | B |
| `client/schedule`, `client/sync`, `client/offline`, `client/3d` | A |
| `client/patients`, `client/entry`, `server` | C |
| `client/ui`, `client/review`, `client/i18n`, `ai` | D |

## 4. Shared data format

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

### API

| Endpoint | Purpose | Owner |
|---|---|---|
| `POST /api/auth/login` | Demo sign-in, returns token | C |
| `GET, PUT /api/patients/:id` | Patient record | C |
| `POST /api/sync` | Send changes, receive updates and conflicts | A, on C's server |
| `GET /api/history/:patientId` | History and verification result | A |
| `POST /api/read-photo` | Photo in, draft lines out | C, using D's pipeline |
| `DELETE /api/patients/:id` | Delete patient data | C |

Every endpoint except login needs the token and must only return that user's patients.

Draft line returned by photo reading:

```ts
type DraftLine = { rawText: string; name?: string; strength?: string;
  frequency?: string; box: {x:number;y:number;w:number;h:number};
  uncertain: string[] };
```

`box` values are fractions of the image size, from 0 to 1.

## 5. Safety logic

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

## 6. Features by person

“Done when” is the test each feature must pass.

### Person A: Full Stack + 3D

| Feature | What to build | Done when | Due |
|---|---|---|---|
| Offline app | PWA shell and Dexie storage | Data and checks work after restarting in airplane mode | 31 Dec |
| Schedule and print | Four time slots, food notes, separate “as needed” list, doctor summary with medicines, allergies, warnings and coverage | Stopped medicines are absent and it prints readably | 3 Jan |
| Sync | Queue offline changes; send each with its base version; server flags old versions | Two conflicting edits are both shown, and checks include both until resolved | 11 Jan |
| History | Server only adds entries; each stores a SHA-256 hash of the previous hash and its own content | Editing an old database entry makes verification fail | 12 Jan |
| 3D pill organiser | Lazy-loaded Three.js view of the four slots | Works with schedule data; 2D view remains if 3D fails | 13 Jan |

Also: arrange a pharmacist review and keep the source list (3 Jan); prepare pitch slides and demo script (13 Jan).

### Person B: Full Stack

| Feature | What to build | Done when | Due |
|---|---|---|---|
| Medicine data | JSON for about 40 ingredients and common brands, including combinations, plus name search | Every safety value has a source; unreviewed data is marked | 31 Dec |
| Safety engine | `runChecks` as in section 5, running in the browser | All section 7 rule cases pass offline | 3 Jan |
| Shop-medicine check | Pick or enter a medicine and check it against the current list without saving it | Warnings appear and the saved list is unchanged | 8 Jan |
| Tests | Unit tests for each rule and missing value | Tests run with one command | 9 Jan |
| Deployment | Hosted build, README, setup steps | A teammate can run it from the README | 13 Jan |

Also: check official rules and declare AI tools and existing code (29 Dec); interview caregivers and run user tests (12 Jan).

### Person C: Full Stack + AI/ML

| Feature | What to build | Done when | Due |
|---|---|---|---|
| Backend | Express, PostgreSQL, demo sign-in, patient storage | One user cannot read another's patient | 31 Dec |
| Patient screens | Profile, age, allergies, caregiver name | Saves and reloads offline | 2 Jan |
| Manual entry | Brand search, all `Medicine` fields, user-entered ingredients, confirmation | Unknown medicine saves and shows “not checked” | 3 Jan |
| Still taking this? | Yes, no, not sure | “No” leaves checks; “not sure” stays | 3 Jan |
| Photo connection | Upload, size and type limits, call D's pipeline | Failure shows a manual-entry option | 8 Jan |
| Consent and deletion | Consent before upload; delete server and local data | No upload without consent; deleted data does not return after sync | 9 Jan |

### Person D: AI/ML + UI

| Feature | What to build | Done when | Due |
|---|---|---|---|
| Design system | Screens, large text, clear warning styles | Usable on a phone; warnings do not rely on colour alone | 30 Dec |
| Review screen | Image crop beside editable fields; “SAMPLE READING” banner for samples | Each line needs its own confirmation | 3 Jan |
| Reading pipeline | Image to `DraftLine[]`; match names; leave unclear values empty | Never auto-selects a look-alike brand | 8 Jan |
| Accuracy report | About 30 fictional handwritten samples with correct answers | Reports name, strength and frequency errors separately | 9 Jan |
| Languages | English, Hindi, Punjabi by message key | Native speakers check warnings; missing text falls back to English | 11 Jan |
| Polish | Final fixes and backup video | Full demo runs on a phone | 13 Jan |

**Doctor visit:** see section 9.

## 7. Cases that must pass

| Case | Expected |
|---|---|
| Two brands share `TestDrugA` | Duplicate warning |
| Test limit 100 mg, total 100 mg | No limit warning |
| Test limit 100 mg, total 101 mg | Limit warning |
| “As needed” without maximum doses | “Cannot calculate” |
| Medicine marked stopped | Ignored |
| Unknown medicine | `not_checked` |
| AI service off | Manual entry and checks work |

## 8. Prompts for each person's AI

Replace X with A, B, C or D:

> Read this whole spec. I am Person X. Build only my features, one at a time, in due-date order. Follow sections 2 to 5 exactly. Before coding, tell me your plan and what you need from teammates. Use clearly labelled mock data where their parts are not ready. After each feature, write tests for its “Done when” line and tell me how to check it. Do not invent medical facts. If the spec is unclear, ask me.

**Before anyone starts:** agree on section 4 together and commit it to the repository.

## 9. Doctor visit: “Hand-over Visit”

Start after 4 January, and only if the patient features pass section 7. AI prompt addition: “Also read section 9 and build my part of it.”

The doctor uses **Doctor mode** on the patient’s phone, with no account. Doctors are fictional demo doctors. This section replaces any doctor login or separate doctor website.

### Flow
1. Patient books a time with a demo doctor (needs internet). The app shows an in-app reminder.
2. At the visit, patient taps **Show doctor**, chooses what to share, confirms consent and sets a PIN. A caregiver also records that the patient agreed.
3. Doctor sees one screen: allergies, medicines, warnings, unchecked items and the patient’s question.
4. Doctor marks medicines continue, change, stop or add, and writes a note. Diagnosis is one optional line.
5. `runChecks` runs on the proposed list. New warnings show first. Continuing past one needs a reason.
6. Doctor confirms the visit and hands the phone back. PIN is needed to leave Doctor mode.
7. Patient reviews and accepts each change. Only then does the schedule update.

Steps 2 to 7 work offline and sync later.

### Data

```ts
type Appointment = { id:string; patientId:string; doctorName:string; slot:string;
  status:'booked'|'cancelled'|'completed' };
type VisitNote = { id:string; patientId:string; appointmentId?:string;
  question?:string; diagnosis?:string; note:string;
  changes:{ medicineId?:string; action:'continue'|'change'|'stop'|'add';
    medicine?:Medicine; accepted?:boolean }[];
  overrideReason?:string; sharedConsentAt:string; confirmedAt?:string };
```

Add `GET /api/slots` and `POST, PUT /api/appointments` (owner C). One doctor cannot have two bookings in one slot. Visit notes use the existing sync.

### Rules
- Call it a **visit note**, never a prescription. Label it “entered during visit, not verified”. The paper prescription remains the real one.
- A confirmed note cannot be edited. Make a new one.
- Never send diagnosis or note text to the AI service.
- The PIN is a demo safeguard, not strong security.
- If the doctor does not want to use the phone, show the printed summary.

### Work split

| Person | Task | Points | Due | Done when |
|---|---|---|---|---|
| A | Share choices, consent, Doctor mode and PIN lock | 4 | 10 Jan | Other app screens cannot be opened without the PIN |
| A | Demo script and feedback from one or two doctors | 2 | 12 Jan | Feedback is written down |
| B | Check proposed changes; new warnings first | 3 | 10 Jan | A clash appears before confirmation |
| B | Patient acceptance and schedule update | 2 | 11 Jan | Nothing changes before acceptance |
| B | Wording review by a doctor or pharmacist | 1 | 12 Jan | Comments are recorded |
| C | Booking and in-app reminder | 3 | 9 Jan | Double booking fails |
| C | Doctor summary, visit note form and saving | 3 | 11 Jan | Works offline; confirmed notes are locked |
| D | Booking and Doctor mode design, translations | UI | 11 Jan | A first-time user can finish without help |

A, B and C each gain 6 points (36 in total). **If late:** cut the 3D intro first, then the reminder.
