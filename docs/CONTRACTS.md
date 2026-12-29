<!-- Owner: A | explain: Defines the shared record shapes and API paths used across client, server, and AI service. JSON examples in this document are checked against the schemas in `shared/schemas/`. -->
# Shared contracts

All record IDs are UUID v4 values created on the device. Timestamps are ISO-8601 UTC strings; sync ordering uses the Lamport counter, not device timestamps. API errors use `{ "error": { "code": "STRING", "message": "Human readable" } }`. Demo medical data is synthetic and unverified.

## Enums

| Enum | Values |
|---|---|
| Role | `patient`, `worker`, `doctor`, `supervisor` |
| Severity | `none`, `minor`, `moderate`, `severe` |
| Slot | `morning`, `afternoon`, `evening`, `night` |
| Priority | `urgent`, `normal`, `bulk` |
| ApptStatus | `requested`, `confirmed`, `completed`, `cancelled` |
| ReadStatus | `pending`, `confirmed` |

`SLOT_TIMES` maps morning to `08:00`, afternoon to `14:00`, evening to `18:00`, and night to `21:00`. `PATTERN_ORDER` is `morning, afternoon, night`; four-part frequency patterns insert evening before night.

## Records

The schemas are authoritative. Objects reject unlisted fields.

- **Patient** — `id`, `name`, `dob`, `village`, optional `phone`, `allergies[]`, `conditions[]`, `createdBy`, `createdAt`, `updatedAt`, `version`.
- **Prescription** — `id`, `patientId`, `source` (`photo|manual|doctor`), optional `imageRef`, `prescribedBy`, `prescribedOn`, `items[]`, optional `safety`, `status` (`draft|confirmed`), `createdBy`, `createdAt`, `version`.
- **PrescriptionItem** — `id`, `rawText`, optional `resolvedDrugId` and `brandName`, `salts[{salt,strengthMg}]`, `dose{perTakeCount,timesPerDay,pattern?,asNeeded,durationDays?}`, optional `instructions`, `readConfidence`, `candidates[{drugId,label,score}]`, `readStatus`.
- **SafetyReport** — `generatedAt`, `duplicates[{salt,totalDailyMg,limitMg?,exceedsLimit,items[]}]`, `interactions[{a,b,severity,mechanism,spacingHours?,source,itemIds[2]}]`, `allergyHits[{allergen,itemId}]`, `schedule[{itemId,slot,time}]`, `unresolved[{itemId,reason}]`, `overallSeverity`, `needsReview`.
- **Change** — `id`, `entity` (`patient|prescription|appointment|note`), `recordId`, `field` (`*` allowed), JSON `value`, `op` (`set|create|delete`), `deviceId`, `userId`, `lamport`, `baseVersion`, `ts`, `priority`, `prevHash`, `hash`. The server assigns the hash-chain values.
- **Conflict** — `id`, `entity`, `recordId`, `field`, `candidates[{value,deviceId,userId,ts,changeId}]`, `status` (`open|resolved`), optional `resolvedValue`, `resolvedBy`, `resolvedAt`.
- **Appointment** — `id`, `patientId`, `doctorId`, `slotStart`, `slotEnd`, `mode` (`video|inperson`), `status`, optional `prescriptionId`, `reason`, `doctorNotes`, `createdBy`, `createdAt`, `version`.
- **Notification** — `id`, `userId`, `type` (`appointment|urgent|reminder|conflict|system`), `title`, `body`, `channel` (`inapp|sms-sim`), `createdAt`, optional `readAt`, `link`.
- **DoseLog** — UUID `id`, `patientId`, `prescriptionId`, `itemId`, `slot`, `scheduledFor`, optional `takenAt`, optional `remindAt`, `status` (`taken|skipped|pending`). Dose logs are stored in IndexedDB and are local-only (not synced) in this stage.
- **Drug** — `drugId`, `brand`, `aliases[]`, `salts[{salt,strengthMg}]`, `form`, `maxDailyMgBySalt{}`, `source`, `verified`.
- **Interaction** — `a`, `b`, `severity`, `mechanism`, optional `spacingHours`, `source`, `verified`.

## Example objects

<!-- example: patient -->
```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "name": "Demo Patient One",
  "dob": "1980-04-12",
  "village": "Sample Village",
  "allergies": [],
  "conditions": [],
  "createdBy": "22222222-2222-4222-8222-222222222222",
  "createdAt": "2026-12-21T00:00:00Z",
  "updatedAt": "2026-12-21T00:00:00Z",
  "version": 1
}
```

<!-- example: prescriptionItem -->
```json
{
  "id": "33333333-3333-4333-8333-333333333333",
  "rawText": "Tab FeverEase 500 mg BD x 5 days",
  "resolvedDrugId": "demo-001",
  "brandName": "FeverEase 500",
  "salts": [{ "salt": "paracetamol", "strengthMg": 500 }],
  "dose": { "perTakeCount": 1, "timesPerDay": 2, "pattern": ["morning", "night"], "asNeeded": false, "durationDays": 5 },
  "readConfidence": 0.72,
  "candidates": [{ "drugId": "demo-001", "label": "FeverEase 500", "score": 0.72 }],
  "readStatus": "pending"
}
```

<!-- example: safetyReport -->
```json
{
  "generatedAt": "2026-12-21T00:00:00Z",
  "duplicates": [],
  "interactions": [],
  "allergyHits": [],
  "schedule": [{ "itemId": "33333333-3333-4333-8333-333333333333", "slot": "morning", "time": "08:00" }],
  "unresolved": [],
  "overallSeverity": "none",
  "needsReview": false
}
```

<!-- example: prescription -->
```json
{
  "id": "44444444-4444-4444-8444-444444444444",
  "patientId": "11111111-1111-4111-8111-111111111111",
  "source": "manual",
  "items": [],
  "status": "draft",
  "createdBy": "22222222-2222-4222-8222-222222222222",
  "createdAt": "2026-12-21T00:00:00Z",
  "version": 1
}
```

<!-- example: change -->
```json
{
  "id": "55555555-5555-4555-8555-555555555555",
  "entity": "patient",
  "recordId": "11111111-1111-4111-8111-111111111111",
  "field": "village",
  "value": "Sample Village",
  "op": "set",
  "deviceId": "66666666-6666-4666-8666-666666666666",
  "userId": "22222222-2222-4222-8222-222222222222",
  "lamport": 1,
  "baseVersion": 1,
  "ts": "2026-12-21T00:00:00Z",
  "priority": "normal",
  "prevHash": "0000000000000000000000000000000000000000000000000000000000000000",
  "hash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
}
```

<!-- example: conflict -->
```json
{
  "id": "77777777-7777-4777-8777-777777777777",
  "entity": "patient",
  "recordId": "11111111-1111-4111-8111-111111111111",
  "field": "village",
  "candidates": [
    { "value": "Sample Village", "deviceId": "66666666-6666-4666-8666-666666666666", "userId": "22222222-2222-4222-8222-222222222222", "ts": "2026-12-21T00:00:00Z", "changeId": "55555555-5555-4555-8555-555555555555" },
    { "value": "Example Village", "deviceId": "88888888-8888-4888-8888-888888888888", "userId": "99999999-9999-4999-8999-999999999999", "ts": "2026-12-21T00:01:00Z", "changeId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }
  ],
  "status": "open"
}
```

<!-- example: appointment -->
```json
{
  "id": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  "patientId": "11111111-1111-4111-8111-111111111111",
  "doctorId": "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  "slotStart": "2026-12-22T08:00:00Z",
  "slotEnd": "2026-12-22T08:30:00Z",
  "mode": "inperson",
  "status": "requested",
  "createdBy": "22222222-2222-4222-8222-222222222222",
  "createdAt": "2026-12-21T00:00:00Z",
  "version": 1
}
```

<!-- example: notification -->
```json
{
  "id": "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  "userId": "11111111-1111-4111-8111-111111111111",
  "type": "appointment",
  "title": "Appointment requested",
  "body": "Your demo appointment request was received.",
  "channel": "inapp",
  "createdAt": "2026-12-21T00:00:00Z"
}
```

<!-- example: doseLog -->
```json
{
  "id": "88888888-8888-4888-8888-888888888888",
  "patientId": "11111111-1111-4111-8111-111111111111",
  "prescriptionId": "44444444-4444-4444-8444-444444444444",
  "itemId": "33333333-3333-4333-8333-333333333333",
  "slot": "morning",
  "scheduledFor": "2026-12-21T08:00:00Z",
  "status": "pending"
}
```

<!-- example: drug -->
```json
{
  "drugId": "demo-001",
  "brand": "FeverEase 500",
  "aliases": ["fevereas", "fever ease"],
  "salts": [{ "salt": "paracetamol", "strengthMg": 500 }],
  "form": "tablet",
  "maxDailyMgBySalt": { "paracetamol": 4000 },
  "source": "DEMO ONLY - illustrative",
  "verified": false
}
```

<!-- example: interaction -->
```json
{
  "a": "warfarin",
  "b": "aspirin",
  "severity": "severe",
  "mechanism": "Demo: increased bleeding risk",
  "source": "DEMO ONLY - illustrative",
  "verified": false
}
```

## Server API

Base path: `/api`. Authenticated endpoints return the standard error shape on failure.

- `POST /auth/login`, `GET /me`
- `GET /patients`, `POST /patients`, `GET /patients/:id`, `GET /patients/:id/timeline`
- `POST /prescriptions`, `GET /prescriptions/:id`, `POST /uploads`
- `POST /sync/push`, `GET /sync/pull?since=<cursor>`
- `GET /conflicts`, `POST /conflicts/:id/resolve`
- `GET /audit/verify/:patientId`, `POST /demo/tamper/:changeId` (only with `DEMO_MODE=true`)
- `GET /doctors`, `GET /doctors/:id/slots?date=...`
- `POST /appointments`, `GET /appointments`, `PATCH /appointments/:id`, `POST /appointments/:id/notes`
- `POST /shares`, `DELETE /shares`, `GET /notifications`, `POST /notifications/:id/read`
- `GET /supervisor/dashboard`, `GET /health`

## Caregiver access

The existing Share model adds optional `kind` (`doctor|caregiver`), `caregiverId`, `consentedAt` and `expiresAt` fields. Existing doctor grants and routes retain their behavior. Caregiver records use a reserved `caregiver:<userId>` value in the legacy `doctorId` index key, keeping the existing unique index and doctor IDs separate.

- `POST /caregiver-shares` accepts `{email, expiresAt, consent: true}`. The signed-in patient grants access to their own account profile. The recipient must be another demo patient account.
- `GET /caregiver-shares` lists the patient's outgoing grants and active incoming grants.
- `GET /caregiver-shares/:id/view` returns the shared name and confirmed prescriptions to the active recipient only. Responses use `Cache-Control: no-store`.
- `DELETE /caregiver-shares/:id` revokes a grant by its owner. Expired or revoked grants cannot be viewed. Caregiver access does not authorize normal patient, sync or editing endpoints.

## AI service API

The browser calls the AI service directly. `GET /health` reports `{status, models, kbRows}`. `POST /ocr/read` accepts multipart `image` and returns lines with text and confidence plus the selected engine. Optional comparison metadata lists each engine, its heuristic score and line count. The mock mode returns engine "mock". `POST /match/drug` returns up to five fuzzy candidates. `POST /parse/prescription` returns parsed dose fields, unresolved reasons, and `parseTrace`. `POST /patients/duplicate-score` returns `{probability, features}`. The service uses the same error envelope and must not log image or prescription text content.
