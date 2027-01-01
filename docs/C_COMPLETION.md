# Patient workflows and verification

## Storage

Local development uses an in-memory demo store when `MONGO_URI` is empty. Set
`MONGO_URI` to a persistent MongoDB deployment for durable records. Production
requires that URI and a unique `JWT_SECRET`. A failed database connection stops
startup. Configure TLS, encrypted storage, backups and access controls on the
deployment and verify them with the operator.

Run `npm run test:mongodb` to check persistence across a reconnect using an
isolated temporary MongoDB instance. The first run may download a large binary.

## Bag Check and photos

Bag Check scans one box at a time with consent, asks the user to select or reject
a match, and asks before adding a duplicate. Confirmed entries are saved locally
per account and patient for pause and resume. Unknown products can be entered
manually. The scan does not supply a dose or change a prescription.

Photo entry offers a crop preview and requires individual line confirmation.
Reader failures and timeouts leave manual entry available. Recognized text is
untrusted and is displayed as text. Scanning requires a reachable reader.

## Reminders and refills

Refill estimates use the quantity entered by the user and a confirmed scheduled
dose. They are not available for as-needed or unconfirmed medicines. The estimate
is anchored to the date of entry and does not track actual consumption.

Browser reminders are opt-in and work while the app is open. Permission denial
leaves in-app reminders available. Physical phone testing has not been recorded.
Verify notification permission, background behavior, and offline reopening on
each target phone and record the device, OS, browser and result before claiming
device support.
