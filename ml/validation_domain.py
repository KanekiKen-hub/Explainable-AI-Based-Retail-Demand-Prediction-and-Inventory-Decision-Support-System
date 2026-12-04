"""Load the shared training-derived validation bounds and catalog metadata."""

import json
from pathlib import Path
from typing import Any


SHARED_DIR = Path(__file__).resolve().parent.parent / "shared"

with (SHARED_DIR / "prediction-domain.json").open("r", encoding="utf-8") as handle:
    TRAINING_DOMAIN: dict[str, Any] = json.load(handle)

with (SHARED_DIR / "product-categories.json").open("r", encoding="utf-8") as handle:
    PRODUCT_CATEGORIES: dict[str, str] = json.load(handle)
