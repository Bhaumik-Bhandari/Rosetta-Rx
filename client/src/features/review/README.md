<!-- Owner: A | explain: Documents the implemented prescription review flow and its handoff boundary. It records the human-confirmation rule and the contract this flow must preserve. -->
# Prescription review

Owner after handoff: B. `ReviewPage.jsx` displays OCR suggestions and requires a person to confirm or remove every line before saving. If the reader is unavailable, the flow preserves the entered text and offers manual entry. Follow the `PrescriptionItem` contract in `docs/CONTRACTS.md`.

TODO(B): Review the current AI fallback and acceptance states. Preserve explicit line confirmation; never auto-accept a reading.
