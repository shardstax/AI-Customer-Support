import hashlib
import hmac
import time
from pathlib import Path

from fastapi import Cookie, Depends, FastAPI, HTTPException, Response
from fastapi.staticfiles import StaticFiles
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field

from app import db
from app.config import settings

app = FastAPI(title="AI customer support")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


class Login(BaseModel):
    username: str
    password: str


class EntryEdit(BaseModel):
    title: str = Field(min_length=1)
    content: str = Field(min_length=1)


def sign_session(expires: str) -> str:
    return hmac.new(
        settings.dashboard_password.encode(), f"dashboard:{expires}".encode(), hashlib.sha256
    ).hexdigest()


def require_login(dashboard_session: str = Cookie(default="")) -> None:
    expires, _, signature = dashboard_session.partition(".")
    if (
        not settings.dashboard_password
        or not expires.isascii()
        or not expires.isdecimal()
        or len(expires) > 12
        or int(expires) <= time.time()
        or not hmac.compare_digest(signature.encode(), sign_session(expires).encode())
    ):
        raise HTTPException(status_code=401, detail="Sign in to the dashboard")


@app.post("/api/login")
def login(credentials: Login, response: Response) -> dict:
    if (
        not settings.dashboard_password
        or not hmac.compare_digest(credentials.username.encode(), settings.dashboard_username.encode())
        or not hmac.compare_digest(credentials.password.encode(), settings.dashboard_password.encode())
    ):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    lifetime = 8 * 60 * 60
    expires = str(int(time.time()) + lifetime)
    response.set_cookie(
        "dashboard_session", f"{expires}.{sign_session(expires)}",
        max_age=lifetime, httponly=True, samesite="strict",
    )
    return {"authenticated": True}


@app.post("/api/logout")
def logout(response: Response) -> dict:
    response.delete_cookie("dashboard_session")
    return {"authenticated": False}


@app.get("/api/tickets", dependencies=[Depends(require_login)])
def tickets() -> list[dict]:
    with db.connect() as conn:
        return conn.execute("select * from tickets order by updated_at desc, id desc limit 100").fetchall()


@app.get("/api/tickets/{ticket_id}/messages", dependencies=[Depends(require_login)])
def messages(ticket_id: int) -> list[dict]:
    with db.connect() as conn:
        return conn.execute(
            "select * from messages where ticket_id = %s order by id", (ticket_id,)
        ).fetchall()


@app.get("/api/events", dependencies=[Depends(require_login)])
def events() -> list[dict]:
    with db.connect() as conn:
        return conn.execute("select * from events order by id desc limit 100").fetchall()


@app.get("/api/knowledge-base", dependencies=[Depends(require_login)])
def entries() -> list[dict]:
    with db.connect() as conn:
        return conn.execute("select * from knowledge_base order by section, id").fetchall()


@app.patch("/api/knowledge-base/{entry_id}", dependencies=[Depends(require_login)])
def edit_entry(entry_id: int, entry: EntryEdit) -> dict:
    try:
        with db.connect() as conn:
            row = conn.execute(
                """
                update knowledge_base set title = %s, content = %s, updated_at = now()
                where id = %s returning *
                """,
                (entry.title, entry.content, entry_id),
            ).fetchone()
    except UniqueViolation as error:
        raise HTTPException(status_code=409, detail="This section already has that title") from error
    if row is None:
        raise HTTPException(status_code=404, detail="Knowledge base entry not found")
    return row


@app.post("/api/poll", dependencies=[Depends(require_login)])
def poll() -> dict:
    from app.poller import poll_once

    return {"count": poll_once()}


dashboard = Path(__file__).resolve().parents[1] / "dashboard" / "dist"
if dashboard.is_dir():
    app.mount("/", StaticFiles(directory=dashboard, html=True), name="dashboard")
