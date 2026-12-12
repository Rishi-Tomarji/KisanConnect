from __future__ import annotations

import os
import tempfile
from pathlib import Path

from app.core.config import get_settings

_TEST_STATE_DIR = Path(tempfile.mkdtemp(prefix="kisanconnect_pytest_"))
os.environ["STATE_FILE_PATH"] = str(_TEST_STATE_DIR / "test_state.json")
get_settings.cache_clear()
