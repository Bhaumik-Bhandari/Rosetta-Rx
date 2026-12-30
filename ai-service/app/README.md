<!-- Owner: A | explain: Marks the AI endpoint implementation area shared by C and D. It names the API contract and points out the duplicate-score ownership split. -->
# AI application modules

Owner after handoff: D for OCR, matching, parsing, and API wiring; C for duplicate scoring. Keep request and response shapes aligned with `docs/CONTRACTS.md` and the endpoint list in the task brief.

TODO(D): Implement health, OCR, match, parse, and CORS behavior.
TODO(C): Implement the duplicate-score stub without adding real patient data.
