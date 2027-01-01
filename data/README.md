# Demo knowledge base

The CSV files in this folder are the source for the generated browser JSON in
`client/public/data/`. Run `npm run build:kb` after editing source rows.
All values are illustrative, unverified demo data and must not be used for
clinical decisions. Do not add real safety limits or interactions without a
source, review date and qualified reviewer agreed by the team.

Run `node scripts/build_patient_scenarios.js` to regenerate the four fictional
patient scenarios. The generator uses a fictional adult date of birth for
demo limit checks. Keep generated data marked unverified.

The shared drug and interaction schemas are maintained by the team. Discuss
schema changes before making them.
