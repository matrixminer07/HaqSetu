"""Vercel Python serverless entrypoint delegating to HaqSetu V5 Handler."""
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / 'haqsetu-v5' / 'src'
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

import app  # noqa: E402


class handler(app.Handler):
    pass
