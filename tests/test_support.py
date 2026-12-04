from datetime import timedelta

import pytest

from wallet_agent.support import escalate, request_refund


def test_eligible_refund_updates_balance_once(ctx, balance):
    assert request_refund(ctx("rina"), "TRX-101").outcome == "refunded"
    assert request_refund(ctx("rina", "c2"), "TRX-101").outcome == "already_refunded"
    assert balance("rina") == 1_000_000


def test_other_customers_transaction_looks_missing(ctx):
    result = request_refund(ctx("rina"), "TRX-201")
    assert result.outcome == "not_found"
    assert result == request_refund(ctx("rina"), "TRX-999")


@pytest.mark.parametrize("amount,age,outcome", [
    (1_000_000, timedelta(days=1), "refunded"),
    (1_000_001, timedelta(days=1), "escalated"),
    (50_000, timedelta(days=30), "refunded"),
    (50_000, timedelta(days=30, seconds=1), "escalated"),
])
def test_limits(ctx, add_tx, balance, amount, age, outcome):
    add_tx("TRX-900", "rina", amount, age)
    result = request_refund(ctx("rina"), "TRX-900")
    assert result.outcome == outcome
    assert (result.ticket_id is not None) == (outcome == "escalated")
    assert balance("rina") == 750_000 + (amount if outcome == "refunded" else 0)


@pytest.mark.parametrize("status,deducted", [("processing", 1), ("completed", 1), ("failed", 0)])
def test_ineligible(ctx, add_tx, balance, status, deducted):
    add_tx("TRX-900", "rina", 50_000, timedelta(days=1), status, deducted)
    assert request_refund(ctx("rina"), "TRX-900").outcome == "rejected"
    assert balance("rina") == 750_000


def test_one_ticket_per_conversation(ctx, conn):
    assert escalate(ctx("budi"), "first") == escalate(ctx("budi"), "second")
    assert conn.execute("select reason from tickets").fetchone()[0] == "first\nsecond"
