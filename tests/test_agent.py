import json

import anthropic
import pytest

from tests.conftest import NOW
from tests.fakes import FakeClient, api_error, say, status_error, stop, use
from wallet_agent.agent import Conversation, run_turn

REFUND = ("request_refund", {"transaction_id": "TRX-101"})


@pytest.fixture
def conversation():
    return Conversation("c1", "rina")


@pytest.fixture
def turn(conn, conversation):
    return lambda client, text: list(run_turn(client, conn, conversation, text, NOW))


def test_refund_flow(turn):
    events = turn(FakeClient(use(REFUND), say("Done.")), "My transfer failed")
    assert [e["type"] for e in events] == ["step", "refund", "reply"]
    assert events[1] == {"type": "refund", "transaction_id": "TRX-101", "amount": 250_000}


def test_escalation_shows_the_ticket(turn):
    events = turn(FakeClient(use(("escalate", {"summary": "Help"})), say("Done.")), "I want a person")
    assert [e["type"] for e in events] == ["step", "ticket", "reply"]


def test_conversation_continues_with_full_history(turn):
    turn(FakeClient(say("Hello")), "Hi")
    client = FakeClient(say("Bye"))
    turn(client, "Thanks")
    assert [m["role"] for m in client.calls[0]["messages"]] == ["user", "assistant", "user"]


def test_parallel_results_share_one_message(turn):
    tools = use(("list_transactions", {}), ("read_policy", {"topic": "failed-transfers"}))
    client = FakeClient(tools, say("Hi"))
    turn(client, "Hi")
    assert [b["type"] for b in client.calls[1]["messages"][-1]["content"]] == ["tool_result"] * 2
    assert client.calls[1]["messages"][-2]["content"] is tools.content


def test_tool_failure_is_returned_to_the_model(turn):
    client = FakeClient(use(("missing_tool", {})), say("Sorry"))
    turn(client, "Hi")
    assert client.calls[1]["messages"][-1]["content"][0]["is_error"] is True


@pytest.mark.parametrize("responses", [
    [stop("refusal")], [stop("max_tokens")], [say("")], [use(("list_transactions", {}))] * 10,
])
def test_hands_off_when_it_cannot_finish(turn, conversation, responses):
    assert [e["type"] for e in turn(FakeClient(*responses), "Hi")][-3:] == ["ticket", "reply", "closed"]
    assert conversation.closed


def test_retry_after_api_error_does_not_repeat_refund(turn, conn):
    assert turn(FakeClient(use(REFUND), api_error()), "Refund me")[-1]["type"] == "error"
    assert turn(FakeClient(say("Done")), None)[-1]["type"] == "reply"
    assert conn.execute("select count(*) from refunds").fetchone()[0] == 1


def test_history_is_valid_after_a_disconnect(conn, conversation):
    events = run_turn(FakeClient(use(("list_transactions", {}))), conn, conversation, "Hi", NOW)
    next(events)
    events.close()
    assert conversation.messages[-1]["content"][0]["type"] == "tool_result"


@pytest.mark.parametrize("error,text", [
    (TypeError("Could not resolve authentication method."), "API credentials"),
    (anthropic.CredentialsError("expired login"), "API credentials"),
    (status_error(anthropic.AuthenticationError, 401), "API credentials"),
    (status_error(anthropic.PaymentRequiredError, 402), "needs credit"),
])
def test_setup_problems_are_explained(turn, error, text):
    assert text in turn(FakeClient(error), "Hi")[-1]["message"]


def test_a_past_refund_is_not_shown_as_a_new_one(turn):
    turn(FakeClient(use(REFUND), say("Done.")), "Refund me")
    events = turn(FakeClient(use(REFUND), say("Already done.")), "Again")
    assert [e["type"] for e in events] == ["step", "reply"]


def test_other_type_errors_are_not_hidden(turn):
    with pytest.raises(TypeError):
        turn(FakeClient(TypeError("bug")), "Hi")


def test_steps_are_saved_with_token_usage(turn, conn):
    turn(FakeClient(use(REFUND), say("Done.")), "Hi")
    rows = conn.execute("select kind, payload from steps order by id").fetchall()
    assert [r["kind"] for r in rows] == ["model_call", "tool", "model_call"]
    assert json.loads(rows[0]["payload"])["usage"]["input_tokens"] == 100


def test_ticket_from_another_conversation_is_not_shown_as_new(conn):
    ask = use(("request_refund", {"transaction_id": "TRX-201"}))
    for id, types in [("c1", ["step", "ticket", "reply"]), ("c2", ["step", "reply"])]:
        events = run_turn(FakeClient(ask, say("In review.")), conn, Conversation(id, "budi"), "Refund me", NOW)
        assert [e["type"] for e in events] == types
