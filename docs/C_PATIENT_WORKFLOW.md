# Patient workflow changes

The attached build spec assigns patient and backend work to C. The repository
handoff previously assigned these areas to A and B. Coordinate this branch
before merging, particularly the shared contracts and sync changes.

## Additive contract changes

- Patient: optional `caregiverName`.
- Prescription item: optional `status` (active, stopped, unsure) and `food`.
- Dose: optional `maxDosesPerDay` for as-needed totals.
- A user-entered salt may omit its strength. The report marks incomplete totals.

Existing records remain readable. These additions need team review before merge.

## Patient API

- PUT and DELETE `/api/patients/:id` require patient management access.
- POST `/api/read-photo` requires a bearer token, multipart image, patientId
  and consent=true. It forwards the image to READER_URL (default localhost:8000).
  The current reader lacks line coordinates, so draftLines mark the full image
  region as uncertain. Review and confirm each line before saving.
- The upload endpoint requires consent and a patient ID for synced images.
- Deletion records an ID tombstone. Devices check deleted IDs on reconnect
  and remove local patient records. Deleted IDs cannot be recreated.

## Verification

Run `npm test`, `npm run lint`, `npm run validate:contracts`, and
`npm run build --workspace client`. Browser acceptance still includes
offline restart, deletion on two devices, OCR failure and consent refusal.

Section 9 is gated by the spec until after 4 January and requires section 7
to pass. Booking and visit-note UI work has not started under that gate.

## Review and upload

Unconfirmed photo drafts remain in browser memory. Confirming every line saves
the record and image locally together. Sync uploads only confirmed records with
recorded consent. The upload endpoint requires consent and a confirmation
attestation and checks patient access before writing the file. Refreshing the
page during review discards the unconfirmed draft.

## Hand-over Visit

C's booking, reminder, doctor summary and visit-note workflow is available under
Visits. A patient or authorized worker can book an available fictional doctor
slot while online. Upcoming bookings appear in the app within 24 hours.
The existing appointment model stores the booking as confirmed and enforces a
unique doctor and start time. Cancelled slots remain reserved in this model.

Show doctor opens a same-device view after sharing choices, consent and a
4–8 digit PIN. The PIN is a demo safeguard. Medicine proposals require sharing
medicines, allergies and warnings. New findings require a reason to continue.
The summary can be printed. Confirmed visit notes are locked and labeled
“entered during visit, not verified.” No visit note or diagnosis is sent to the
reading service.

The note is saved to IndexedDB and queued for the existing sync endpoint.
The patient can accept or decline each proposal after unlocking. Only accepted
changes update the local medicine schedule and enter the sync queue. Decision
markers are device-local. Device-only family profiles stay on that device.

### Contract and team review

- GET /api/slots returns available demo doctor slots.
- POST /api/appointments accepts patientId, doctorId and slot (ISO start).
- PUT /api/appointments/:id accepts cancelled or completed status.
- GET /api/visit-appointments?patientId= and GET /api/visit-notes?patientId=
  return authorized records.
- Sync accepts immutable note creates with the VisitNote shape in
  shared/visit/validateNote.js. It rejects edits and appends the accepted
  change to patient history. The existing appointment status and database
  model are retained for compatibility.
- A and B should review the same-phone access and acceptance integration.
  D's translations for the new visit screens remain a team handoff.

### Manual check

Sign in with a seeded demo patient, open Visits, book a slot, and open Show
doctor. Choose sharing, record consent, and set a demo PIN. Enter a fictional
note, confirm it, then unlock with the PIN. Accept or decline proposals on
the patient view. Reload offline after the app has been loaded once and check
the saved note and schedule. Booking needs a connection. The service worker
is available in the production build.
