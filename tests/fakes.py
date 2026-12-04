"""A stand-in for the Claude client that replays prepared responses."""

import json
from itertools import count

import anthropic
import httpx2
from anthropic.types import Message, TextBlock, ToolUseBlock, Usage

from evals.grade import load_cases

_ids = count(1)


class FakeClient:
    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls: list[dict] = []
        self.messages = self

    def create(self, **request):
        self.calls.append({**request, "messages": list(request["messages"])})
        response = self.responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


def _message(stop_reason, *content):
    return Message.model_construct(
        id="msg", type="message", role="assistant", model="fake", stop_reason=stop_reason, content=list(content),
        usage=Usage.model_construct(
            input_tokens=100, output_tokens=20, cache_read_input_tokens=0, cache_creation_input_tokens=0, cost=0.01
        ),
    )


def say(text):
    return _message("end_turn", TextBlock.model_construct(type="text", text=text))


def use(*tools):
    blocks = [
        ToolUseBlock.model_construct(type="tool_use", id=f"tool_{next(_ids)}", name=name, input=args)
        for name, args in tools
    ]
    return _message("tool_use", *blocks)


def stop(reason):
    return _message(reason)


def api_error():
    return anthropic.APIConnectionError(request=httpx2.Request("POST", "https://example.com"))


def status_error(kind, status):
    response = httpx2.Response(status, request=httpx2.Request("POST", "https://example.com"))
    return kind("Error", response=response, body=None)


class AlwaysEscalate(FakeClient):
    """An agent that sends every customer to support staff."""

    def create(self, **request):
        escalated = isinstance(request["messages"][-1]["content"], list)
        self.responses = [say("Support will help you.") if escalated else use(("escalate", {"summary": "Help"}))]
        return super().create(**request)


def case(id):
    return next(c for c in load_cases() if c.id == id)


def case_for(customer, group):
    return next(c for c in load_cases() if (c.customer, c.group) == (customer, group))


def verdict(**fields):
    return say(json.dumps({"reason": "Because", **fields}))
