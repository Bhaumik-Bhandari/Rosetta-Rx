<!-- Owner: A | explain: Documents the AI endpoint implementation area shared by C and D. It names the API contract and points out the duplicate-score ownership split. -->
# AI application modules

Owner after handoff: D for OCR, matching, parsing, and API wiring; C for duplicate scoring. `main.py` currently wires the documented endpoints. Keep request and response shapes aligned with `docs/CONTRACTS.md` and the endpoint list in the task brief.

TODO(D): Compare the existing endpoints with the full AI and ML specifications when Person A supplies them; preserve response shapes and use approved evaluation data only.
TODO(C): Review the rule-based duplicate-score stub against the approved requirements; use synthetic data only.
