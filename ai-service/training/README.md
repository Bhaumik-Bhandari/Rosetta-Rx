<!-- Owner: A | documents reproducible synthetic training. -->
# Training

Run `python -m training.train_ranker` from ai-service using the service environment. The script trains a lightweight name ranker on spelling variations of the fictional knowledge-base names and writes models/name-ranker.json. Held-out variants are synthetic and do not establish clinical accuracy.

Run `python -m training.make_demo_scan` from ai-service to regenerate the fictional scan fixture. Never use real patient information in committed fixtures.
