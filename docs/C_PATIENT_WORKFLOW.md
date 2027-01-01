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
