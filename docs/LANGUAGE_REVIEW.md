<!-- Owner: A (tracking) | nextOwner: B / D | Native-language review packet for draft Hindi and Punjabi translations. -->
# Native-language review packet

> **Status: Draft — needs native-speaker review.** Automated parity tests (`client/src/i18n/__tests__/locales.test.js`) confirm all **320 keys across 17 sections** match English keys and `{placeholder}` variables, and `patientLabels.test.jsx` renders Punjabi login labels. **No native Hindi or Punjabi speaker has reviewed or approved the wording yet.**

## Coverage summary

| Locale | File | Keys | Review status |
|---|---|---|---|
| English | `client/src/i18n/locales/en.js` | 320 | Source draft (clinical wording still requires clinical review — see `docs/CLINICAL_REVIEW.md`) |
| Hindi | `client/src/i18n/locales/hi.js` | 320 | Draft — needs native-speaker review |
| Punjabi | `client/src/i18n/locales/pa.js` | 320 | Draft — needs native-speaker review |

### Sections to review (highest priority first)

1. `safety` (34 keys) — warning wording, severity phrases, "not checked" notes (must never imply "safe").
2. `flow` (42 keys) — photo capture, draft review, manual entry, confirmation prompts.
3. `today` (50 keys) — daily slots, taken/skipped/undo, reminder wording, speech text.
4. `qr` (18 keys) — privacy warning ("anyone who scans can read it") and demo disclaimer.
5. `records` (29 keys), `conflicts` (9 keys), `syncStatus` (14 keys) — sync and conflict clarity.
6. `login` (38 keys), `nav` (11 keys), `settings` (15 keys), `family` (16 keys), `profile` (11 keys), `history` (11 keys), `schedule` (8 keys), `common` (8 keys), `recovery` (3 keys), `notFound` (3 keys).

### Known English-only gaps

- Secondary screens including `/doctor-mode` (`client/src/features/doctor/DoctorModePage.jsx`) and frozen placeholders (`/doctor`, `/supervisor`) still contain English strings rather than locale keys.
- Spoken read-aloud uses browser TTS voices; pre-recorded audio phrases cached offline (F14) are not yet built.

## Reviewer sign-off

| Language | Reviewer name | Qualifications / background | Date | Corrections needed / file ref | Approved? |
|---|---|---|---|---|---|
| Hindi (`hi`) | *(pending)* | | | | No |
| Punjabi (`pa`) | *(pending)* | | | | No |
