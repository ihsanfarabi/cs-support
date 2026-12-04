"""Refunds and tickets. This is the only module that changes a customer's balance."""

import sqlite3
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Literal

MAX_AUTOMATIC_AMOUNT = 100_000  # US cents
MAX_AUTOMATIC_AGE = timedelta(days=30)


def format_usd(cents: int) -> str:
    dollars, remainder = divmod(cents, 100)
    return f"${dollars:,}.{remainder:02d}"


@dataclass(frozen=True)
class Context:
    conn: sqlite3.Connection
    customer_id: str
    conversation_id: str
    now: datetime


@dataclass(frozen=True)
class RefundResult:
    outcome: Literal["refunded", "already_refunded", "not_found", "rejected", "escalated"]
    reason: str
    amount: int | None = None
    ticket_id: int | None = None


def request_refund(ctx: Context, transaction_id: str) -> RefundResult:
    conn = ctx.conn
    with conn:
        conn.execute("begin immediate")
        tx = conn.execute(
            "select * from transactions where id = ? and customer_id = ?",
            (transaction_id, ctx.customer_id),
        ).fetchone()
        if tx is None:
            return RefundResult("not_found", "No such transaction on this account.")

        refund = conn.execute(
            "select amount from refunds where transaction_id = ?", (transaction_id,)
        ).fetchone()
        if refund:
            return RefundResult("already_refunded", "This transaction was already refunded.", refund["amount"])

        if tx["status"] != "failed":
            return RefundResult("rejected", f"The transaction is {tx['status']}, not failed.")
        if not tx["deducted"]:
            return RefundResult("rejected", "The balance was not deducted for this transaction.")

        review = conn.execute(
            "select ticket_id, decision from refund_reviews where transaction_id = ?", (transaction_id,)
        ).fetchone()
        if review and review["decision"] == "declined":
            return RefundResult("rejected", "Support reviewed this refund and declined it.")
        if review:
            return RefundResult("escalated", "Support is already reviewing this refund.", ticket_id=review["ticket_id"])

        reason = None
        if tx["amount"] > MAX_AUTOMATIC_AMOUNT:
            reason = f"The amount is over the automatic refund limit of {format_usd(MAX_AUTOMATIC_AMOUNT)}."
        elif ctx.now - datetime.fromisoformat(tx["created_at"]) > MAX_AUTOMATIC_AGE:
            reason = "The transaction is more than 30 days old."
        if reason:
            ticket_id = escalate(ctx, f"Refund review for {transaction_id}: {reason}")
            conn.execute(
                "insert into refund_reviews (transaction_id, ticket_id, reason) values (?, ?, ?)",
                (transaction_id, ticket_id, reason),
            )
            return RefundResult("escalated", reason, ticket_id=ticket_id)

        _pay(conn, tx, ctx.now)
        return RefundResult("refunded", "All refund rules passed.", tx["amount"])


def refund_checks(tx: sqlite3.Row, refunded_before: bool, now: datetime) -> list[dict]:
    """How a transaction does on each rule, for people to read. request_refund makes the decision."""
    age = now - datetime.fromisoformat(tx["created_at"])
    yes_no = {True: "Yes", False: "No"}
    failed, deducted = tx["status"] == "failed", bool(tx["deducted"])
    return [
        {"rule": "Transfer failed", "value": yes_no[failed], "passed": failed},
        {"rule": "Money left the balance", "value": yes_no[deducted], "passed": deducted},
        {"rule": "Not refunded before", "value": yes_no[not refunded_before], "passed": not refunded_before},
        {
            "rule": f"Up to {format_usd(MAX_AUTOMATIC_AMOUNT)}",
            "value": format_usd(tx["amount"]),
            "passed": tx["amount"] <= MAX_AUTOMATIC_AMOUNT,
        },
        {
            "rule": f"{MAX_AUTOMATIC_AGE.days} days old or less",
            "value": {0: "Less than a day", 1: "1 day"}.get(age.days, f"{age.days} days"),
            "passed": age <= MAX_AUTOMATIC_AGE,
        },
    ]


def decide_refund(conn: sqlite3.Connection, transaction_id: str, approve: bool, now: datetime) -> bool:
    """Record the staff's decision and pay if approved. False if this refund is not waiting for one."""
    with conn:
        conn.execute("begin immediate")
        decided = conn.execute(
            "update refund_reviews set decision = ? where transaction_id = ? and decision is null",
            ("approved" if approve else "declined", transaction_id),
        ).rowcount
        if decided and approve:
            _pay(conn, conn.execute("select * from transactions where id = ?", (transaction_id,)).fetchone(), now)
        return bool(decided)


def _pay(conn: sqlite3.Connection, tx: sqlite3.Row, now: datetime) -> None:
    conn.execute(
        "insert into refunds (transaction_id, amount, created_at) values (?, ?, ?)",
        (tx["id"], tx["amount"], now.isoformat()),
    )
    conn.execute("update customers set balance = balance + ? where id = ?", (tx["amount"], tx["customer_id"]))


def escalate(ctx: Context, reason: str) -> int:
    """Create this conversation's ticket, or add a reason to it. Returns the ticket ID."""
    return ctx.conn.execute(
        """insert into tickets (conversation_id, customer_id, reason, created_at) values (?, ?, ?, ?)
           on conflict (conversation_id) do update set reason = reason || char(10) || excluded.reason
           returning id""",
        (ctx.conversation_id, ctx.customer_id, reason, ctx.now.isoformat()),
    ).fetchone()[0]
