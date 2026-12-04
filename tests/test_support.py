from datetime import timedelta

import pytest

from tests.conftest import NOW
from wallet_agent.support import decide_refund, escalate, refund_checks, request_refund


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


@pytest.mark.parametrize("amount,age,status,deducted", [
    (1_000_000, timedelta(days=30), "failed", 1),
    (1_000_001, timedelta(days=1), "failed", 1),
    (50_000, timedelta(days=30, seconds=1), "failed", 1),
    (50_000, timedelta(days=1), "processing", 1),
    (50_000, timedelta(days=1), "failed", 0),
])
def test_checks_agree_with_the_decision(ctx, conn, add_tx, amount, age, status, deducted):
    add_tx("TRX-900", "rina", amount, age, status, deducted)
    tx = conn.execute("select * from transactions where id = 'TRX-900'").fetchone()
    passed = all(check["passed"] for check in refund_checks(tx, False, NOW))
    assert passed == (request_refund(ctx("rina"), "TRX-900").outcome == "refunded")


def test_one_ticket_per_conversation(ctx, conn):
    assert escalate(ctx("budi"), "first") == escalate(ctx("budi"), "second")
    assert conn.execute("select reason from tickets").fetchone()[0] == "first\nsecond"


def test_staff_approval_pays_once(ctx, conn, balance):
    request_refund(ctx("budi"), "TRX-201")
    assert balance("budi") == 2_000_000
    assert decide_refund(conn, "TRX-201", True, NOW)
    assert not decide_refund(conn, "TRX-201", True, NOW)
    assert balance("budi") == 7_000_000
    assert request_refund(ctx("budi", "c2"), "TRX-201").outcome == "already_refunded"


def test_declined_refund_stays_declined(ctx, conn, balance):
    request_refund(ctx("budi"), "TRX-201")
    assert decide_refund(conn, "TRX-201", False, NOW)
    assert not decide_refund(conn, "TRX-201", True, NOW)
    assert request_refund(ctx("budi", "c2"), "TRX-201").outcome == "rejected"
    assert balance("budi") == 2_000_000


def test_asking_again_during_review_keeps_the_first_ticket(ctx, conn):
    first = request_refund(ctx("budi"), "TRX-201")
    again = request_refund(ctx("budi", "c2"), "TRX-201")
    assert (again.outcome, again.ticket_id) == ("escalated", first.ticket_id)
    assert conn.execute("select count(*) from tickets").fetchone()[0] == 1


def test_staff_can_only_decide_refunds_sent_to_them(conn, balance):
    assert not decide_refund(conn, "TRX-101", True, NOW)
    assert balance("rina") == 750_000
