# Patient demo scenarios

All values and cases are fictional and unverified. Confirm medicine information
with a doctor or pharmacist. These checks do not establish clinical accuracy.

Run `node scripts/build_patient_scenarios.js` to regenerate the scenarios and
`npm run test --workspace client` to run the client tests.

| Case | Expected finding |
|---|---|
| Demo Patient One | Repeated ingredient above the demo limit |
| Demo Patient Two | Severe interaction in the supplied demo pair |
| Demo Patient Three | Recorded allergy match |
| Demo Patient Four | Spacing finding or schedule review when the recorded slots conflict |

## Engine acceptance

- Equal to a fictional limit does not trigger an above-limit warning.
- Missing dose data leaves the total unresolved. Repeated ingredients are still noted.
- Unknown age and age under 18 skip adult limit checks.
- As-needed entries are not assigned fixed dose times.
- Stopped entries are excluded. Unsure entries remain in checks where provided.
- Interaction matches work in either order. Unknown allergy text needs review.
- Conflicting recorded slots are withheld for review without changing the recorded times.
- Checks run locally with cached demo data.

The current shared schema does not include per-medicine coverage, a maximum
as-needed dose, structured allergy classes or medicine status. These require
team agreement before adding fields. Existing unresolved notes report gaps.
