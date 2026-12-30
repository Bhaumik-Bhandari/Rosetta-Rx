<!-- Owner: A | documents reproducible synthetic training. -->
# Training

Run `python -m training.train_ranker` from ai-service using the service environment. The script trains a lightweight name ranker on spelling variations of the fictional knowledge-base names and writes models/name-ranker.json. Held-out variants are synthetic and do not establish clinical accuracy.

Run `python -m training.make_demo_scan` from ai-service to regenerate the fictional scan fixture. Never use real patient information in committed fixtures.

## Reader evaluation

The `evaluation/samples` set contains fictional lines rendered in a script font. These are simulated handwriting samples and do not measure performance on real handwriting. Replace or supplement them with consented fictional handwritten samples and matching labels for a more representative evaluation.

On Windows, regenerate the samples with `./training/make_evaluation_samples.ps1` from `ai-service`. The script uses the installed Segoe Script font. Each label contains the expected drug ID, strength and frequency.

With the OCR dependencies installed, run `python -m training.evaluate_reader --output evaluation-report.json` from `ai-service`. The report counts name suggestion, strength and frequency errors separately. Use `--labels path/to/labels.json` for another set. The reader must be enabled. The report does not establish clinical accuracy.
