# AI Customer Support

Harbor & Pine support uses Gmail for email, Supabase for storage, and OpenAI through Pydantic AI for classification and replies.

## Local setup

1. Run `uv sync` and populate `.env` from `.env.example`.
2. Enable the Gmail API and create a Google Desktop OAuth client. Save its JSON as `credentials.json` and run `uv run python -m scripts.get_refresh_token`. Put the three Google values in `.env`.
3. Apply `supabase/migrations` to your linked Supabase project with `supabase db push --remote`. Set `DATABASE_URL` to the connection string.
4. Seed the knowledge base with `uv run python -m scripts.seed_knowledge_base`. Reseeding overwrites entries edited in the dashboard.

Use a dedicated Gmail inbox. The poller and dashboard's **Check inbox** button can send real email replies.

## Playground and evals

Run `uv run python playground/try_pipeline.py` for one question or `uv run python -m evals.run_evals` for the full set. Both use OpenAI and can read Supabase. Neither sends email.

For Jupyter Interactive in VS Code, select the project's `.venv` kernel, run the playground's first cell once, and run its second cell after each question edit.

To reload the poller when its Python code or settings change, run this from the project root in Windows PowerShell:

```powershell
uv run watchfiles ".\.venv\Scripts\python.exe -m app.poller" app .env
```

## Dashboard

Set `DASHBOARD_USERNAME` and a strong, unique `DASHBOARD_PASSWORD` in `.env`.

```powershell
npm --prefix dashboard ci
npm --prefix dashboard run build
uv run uvicorn app.main:app --host 127.0.0.1 --port 8080
```

Open `http://127.0.0.1:8080` to view tickets, message history, processing events, and knowledge-base entries. Start automated polling separately with `uv run python -m app.poller`.

For frontend development, run `npm --prefix dashboard run dev` in a second terminal. Vite proxies dashboard requests to FastAPI on port 8080.

## VPS deployment

Provision a Linux VPS with Docker and the Compose plugin. Use SSH key authentication and a non-root deploy account with Docker access. Restrict inbound SSH to your IP and verify the deploy login in a second session before disabling password or root login. Use a read-only Git deploy key for a private repo.

Clone the repository, configure the server's `.env`, then run:

```sh
docker compose up -d --build
docker compose logs -f api poller
```

From your workstation, open the dashboard through an SSH tunnel:

```sh
ssh -N -L 8080:127.0.0.1:8080 deploy@your-server
```

Visit `http://127.0.0.1:8080`. Compose publishes the dashboard on the VPS loopback interface only. Keep the database and knowledge-base setup in Supabase.

After deploying, check `/health` through the tunnel and sign in. Verify the dashboard with a fresh message to the dedicated test inbox. Use **Check inbox** to trigger a poll, then check **Events** and **Tickets** for the result.
