import json
import logging
import queue
import threading
import uuid
from contextlib import closing
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated

import anthropic
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, StringConstraints

from .agent import Conversation, run_turn
from .db import connect
from .seed import refresh_dates, seed
from .support import decide_refund

log = logging.getLogger(__name__)


class NewConversation(BaseModel):
    customer_id: str


class Message(BaseModel):
    # None retries the last message after an error.
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)] | None


class Decision(BaseModel):
    approve: bool


@dataclass
class Session:
    conversation: Conversation
    working: threading.Lock = field(default_factory=threading.Lock)


def create_app(
    db_path: str = "demo.db", client=None, results_path: str = "evals/results/latest.json"
) -> FastAPI:
    app = FastAPI(title="Demo Wallet support")
    client = client or anthropic.Anthropic()
    sessions: dict[str, Session] = {}

    with closing(connect(db_path)) as conn:
        if not conn.execute("select 1 from customers").fetchone():
            seed(conn, datetime.now(UTC))

    @app.get("/")
    def page():
        return FileResponse(Path(__file__).parent / "static" / "index.html")

    @app.get("/api/customers")
    def customers():
        with closing(connect(db_path)) as conn:
            return [dict(row) for row in conn.execute("select id, name from customers order by rowid")]

    @app.post("/api/conversations")
    def start(body: NewConversation):
        if body.customer_id not in {customer["id"] for customer in customers()}:
            raise HTTPException(404, "Unknown customer.")
        with closing(connect(db_path)) as conn:
            refresh_dates(conn, datetime.now(UTC))
        conversation = Conversation(uuid.uuid4().hex, body.customer_id)
        sessions[conversation.id] = Session(conversation)
        return {"id": conversation.id}

    @app.post("/api/conversations/{id}/messages")
    def send(id: str, body: Message):
        session = sessions.get(id)
        if session is None:
            raise HTTPException(404, "This conversation has ended.")
        if not session.working.acquire(blocking=False):
            raise HTTPException(409, "The assistant is still working on your last message.")
        history = session.conversation.messages
        problem = None
        if session.conversation.closed:
            problem = HTTPException(409, "This conversation is closed.")
        elif body.text is None and (not history or history[-1]["role"] != "user"):
            problem = HTTPException(422, "There is nothing to retry.")
        if problem:
            session.working.release()
            raise problem

        # The turn runs in its own thread so that it finishes even if the page disconnects.
        events: queue.Queue[dict | None] = queue.Queue()

        def work():
            try:
                with closing(connect(db_path)) as conn:
                    for event in run_turn(client, conn, session.conversation, body.text, datetime.now(UTC)):
                        events.put(event)
            except Exception:
                log.exception("The turn failed")
                events.put({"type": "error", "message": "Something went wrong. Please try again."})
            finally:
                session.working.release()
                events.put(None)

        threading.Thread(target=work, daemon=True).start()
        lines = (json.dumps(event) + "\n" for event in iter(events.get, None))
        return StreamingResponse(lines, media_type="application/x-ndjson")

    @app.get("/api/reviews")
    def reviews():
        with closing(connect(db_path)) as conn:
            return [dict(row) for row in conn.execute(
                """select r.*, t.amount, t.counterparty, t.created_at, c.name as customer
                   from refund_reviews r join transactions t on t.id = r.transaction_id
                   join customers c on c.id = t.customer_id
                   order by r.decision is not null, r.rowid"""
            )]

    @app.post("/api/reviews/{transaction_id}")
    def decide(transaction_id: str, body: Decision):
        with closing(connect(db_path)) as conn:
            if not decide_refund(conn, transaction_id, body.approve, datetime.now(UTC)):
                raise HTTPException(409, "This refund is not waiting for a decision.")
        return {"ok": True}

    @app.get("/api/results")
    def results():
        path = Path(results_path)
        return json.loads(path.read_text()) if path.exists() else None

    @app.post("/api/reset")
    def reset():
        if any(session.working.locked() for session in sessions.values()):
            raise HTTPException(409, "The assistant is still working. Try again in a moment.")
        sessions.clear()
        with closing(connect(db_path)) as conn:
            seed(conn, datetime.now(UTC))
        return {"ok": True}

    return app
