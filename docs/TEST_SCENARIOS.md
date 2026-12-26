<!-- Owner: A | explain: Describes the four fictional patient cases used in the Rosetta Rx demo. All knowledge-base rows are unverified. -->
# Patient demo scenarios

The cases are generated from the existing illustrative knowledge base by `node scripts/build_patient_scenarios.js`. The generated file is `data/synthetic_prescriptions/patient-scenarios.json`. The server adds a case to its matching demo patient when that patient has no saved prescription.

| Patient | Expected saved finding | Patient view |
|---|---|---|
| Demo Patient One | Repeated ingredient above the demo reference limit | ASK SOON |
| Demo Patient Two | Severe interaction in the supplied demo pair | ASK SOON |
| Demo Patient Three | Recorded allergy match | ASK SOON |
| Demo Patient Four | Interaction with a spacing interval | SPACE THEM OUT or a schedule review card if the engine cannot place it |

Open a demo patient from the worker patient list and select Check medicines. Once the record and knowledge base are cached, the same view can be opened offline. Each schedule is grouped by time of day and can be printed.

These examples are fictional and the reference values are unverified. Confirm with a doctor or pharmacist.

## Reader and accessibility checks

Upload data/synthetic_prescriptions/demo-scan.png and confirm each suggested line manually. Compare the result with the fictional printed text. The reader may make mistakes.

In Settings, switch languages and simple mode, then test read-aloud on Today. Check the fallback when a matching voice is unavailable. Create and switch a local family profile and verify that its records remain on the device.

Production offline reload and two independent browser profiles still need acceptance testing.
