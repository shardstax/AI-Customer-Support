# %%
import sys
from pathlib import Path

import nest_asyncio

# Jupyter Interactive may run this cell without defining __file__.
start = Path(__file__).resolve().parent if "__file__" in globals() else Path.cwd()
project_root = next(
    (path for path in (start, *start.parents) if (path / "app" / "ai" / "decide.py").is_file()),
    None,
)
if project_root is None:
    raise RuntimeError("Open the project folder in VS Code before running this cell.")

if str(project_root) not in sys.path:
    sys.path.insert(0, str(project_root))

nest_asyncio.apply()

from app.ai.decide import decide

# %%
subject = "Paddle board sizing"
question = "Which paddle board should I get? I weigh 90 kg."
has_attachments = False

thread = f"Subject: {subject}\n\nCustomer (tester@example.com):\n{question}"
decision = decide(thread, has_attachments=has_attachments)
print(decision.model_dump_json(indent=2))
