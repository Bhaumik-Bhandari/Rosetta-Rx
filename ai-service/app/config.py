"""Owner: A. Holds demo paths and placeholder matching thresholds."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DRUGS_CSV = Path(os.environ.get("DRUGS_CSV", ROOT / "data" / "drugs.source.csv"))
T_HIGH = 0.85
T_LOW = 0.5
GAP_MIN = 0.15
