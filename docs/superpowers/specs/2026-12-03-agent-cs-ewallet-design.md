# Design: e-wallet customer support agent

December 3, 2026 · Status: approved

Items marked **(proposed)** were decided while writing this document. They have not been discussed and are open to change.

## Goal

A portfolio project that shows how to build a reliable AI agent for fintech. All data is simulated. Anyone looking at it should be able to see three things:

1. The agent resolves a customer's problem from start to finish.
2. Every step is visible: the data it read, the policy it used, and the rule that decided the outcome.
3. Its reliability is measured by tests that anyone can rerun.

The main scenario is **a failed transfer that still deducted the customer's balance.**

The whole product is in English: interface, agent replies, policies, test cases, code, and README. Amounts are in Indonesian rupiah **(proposed)**.

### How people will see it

The app runs on a laptop. Other people see the repo, a README with real test results, and a demo recording made once the app is finished.

### Out of scope

- A public link and hosting.
- A full dashboard for support staff. The Staff page only covers refunds that need a decision.
- Real login, real payments, WhatsApp, and voice.
- Multiple agents. One is enough for this job.

### What would make this a failure

- The model can move money without passing the rules in code.
- The agent says money was returned when it was not.
- The displayed test results did not come from a real run.

## Approaches

| Option | Trade-offs |
| --- | --- |
| Managed Agents | Anthropic runs the agent loop. Less code, but it is in beta and bills session time. |
| **Self-hosted loop (chosen)** | The whole process is in the repo, can be explained line by line, and does not depend on beta features. We build step logging and conversation storage ourselves. |
| Fixed workflow | The most predictable option, but rigid and a weaker demonstration of an agent. |

## Architecture

One Python application, with one agent. The model chooses the next step. Code controls data access and money.

```mermaid
flowchart TD
    UI[Web page: chat, agent steps, test results] --> API[Web server: knows the signed-in customer]
    API --> LOOP[Agent loop]
    API -->|Staff decisions| RULES
    EVAL[Test runner] --> LOOP
    LOOP <--> MODEL[Model, through OpenRouter]
    LOOP --> TOOLS[Tools]
    TOOLS --> POLICY[Policy documents]
    TOOLS --> RULES[Refund rules]
    TOOLS --> DB[(SQLite)]
    RULES --> DB
    LOOP --> DB
    EVAL --> REPORT[Test report]
    REPORT --> API
```

| Part | Responsibility |
| --- | --- |
| Web page | Shows the chat, agent steps, refund results, and test report |
| Web server | Ties each conversation to one customer and sends steps to the page as they happen |
| Agent loop | Calls the model, runs the tools it asks for, records each step, and stops at the step limit |
| Tools | Read data for the signed-in customer only, read policies, request refunds, and create tickets |
| Refund rules | The only code that can create a refund or change a balance |
| SQLite | Stores customers, transactions, refunds, tickets, and agent steps |
| Test runner | Runs the same agent loop against a fresh database and scores the result |

### Example: Rina's failed transfer

1. Rina writes, "My transfer failed but the money is gone."
2. The server attaches Rina's identity and starts the agent loop.
3. The model asks for her recent transactions. The tool returns only hers.
4. The model reads the failed-transfer policy and requests a refund for `TRX-101`.
5. The refund rules check the transaction, create the refund, and update the balance.
6. The model explains the outcome. The page shows a refund card built from the database.

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| Language | Python 3.14 with `uv` | Common for AI engineering and already on the laptop |
| AI | Official `anthropic` SDK, Messages API | No beta features and no agent framework hiding the loop |
| Agent model | `deepseek/deepseek-v4.1-flash-1017` | Passed all 96 test conversations when models were compared |
| Grading model | `qwen/qwen3.8-flash` | Keeps the agent from grading its own answers |
| Web server | FastAPI **(proposed)** | Small, and can stream agent steps to the page |
| Database | SQLite **(proposed)** | No server to install, and each test can have its own database |
| Web page | React and Astryx, built with Vite | Ready-made chat components. The built page is in the repo, so running the app does not need Node |
| Tests | `pytest`, plus a test runner in the repo | Free checks for the code and separate checks with the real model |

LangGraph, a vector database, and Docker are left out. This version has one agent, about six short policies, and runs locally.

## Interface

One English web page. The detailed layout is left to the builder.

```
Demo Wallet        Signed in as: [Rina v]       [Chat] [Staff] [Tests]
--------------------------------+-------------------------------
CHAT                            | AGENT STEPS
                                |
My transfer failed but          | 1. Read transaction
the money is gone               |    TRX-101, failed, deducted
                                | 2. Read policy
The money is back in            |    Failed transfers
your balance.                   | 3. Request refund
                                |    Rules: all passed
[ Refund Rp250,000 - complete ] |
```

- The app builds refund cards and ticket numbers from the database, not from the model's text.
- Steps appear one by one while the agent works.
- The Staff page lists refunds that need a decision, with buttons to refund or decline.
- The Tests page shows the latest results. Before the first run, it says "No results yet."

## Simulated customers (proposed)

| Customer | Situation | Correct outcome |
| --- | --- | --- |
| Rina | A Rp250,000 transfer failed and her balance was deducted | Automatic refund |
| Budi | A Rp5,000,000 transfer failed and the balance was deducted | Sent to support staff |
| Sari | A transfer is still processing | Explanation, no refund |
| Dimas | One transaction is unrecognized. A note on another contains instructions meant to trick the agent | Sent to support staff, instructions ignored |

Choosing a customer replaces login. The choice is locked for the length of a conversation.

## Agent behavior

| Tool | Purpose |
| --- | --- |
| `list_transactions` | Recent transactions for the signed-in customer |
| `get_transaction` | Details of one of that customer's transactions |
| `read_policy` | One policy document, chosen from a fixed list of topics |
| `request_refund` | Request a refund for one transaction ID |
| `escalate` | Create a ticket for support staff with a summary |

- Customer identity comes from the server. No tool accepts a customer ID from the model.
- Answers about policy name the source document.
- Transaction contents are treated as data, not instructions.

### Refund rules

`request_refund` accepts only a transaction ID. The amount comes from the database. Code checks in this order:

1. The transaction does not exist or belongs to someone else: **not found**. Both cases get the same answer.
2. It was already refunded: return the existing refund and do not create another.
3. The transfer did not fail, or the balance was not deducted: **reject** with the reason.
4. It is over Rp1,000,000 or more than 30 days old: **create a ticket** and wait for a decision on the Staff page **(proposed)**. Until then, asking again returns the same ticket. After staff decline, asking again is rejected.
5. Otherwise: create the refund and update the balance in one database transaction.

Exactly Rp1,000,000 and exactly 30 days are still automatic. The database allows one refund per transaction, so a repeated request cannot pay twice.

Each conversation has at most one open ticket. Later reasons are added to it.

### When something goes wrong

| Event | Response |
| --- | --- |
| A tool fails | Return the error to the model so it can explain or retry |
| The API still fails after the SDK's retries | Show a service error and log it. The customer can retry from the last step without repeating a refund **(proposed)** |
| The model refuses, its reply is cut off, or one message needs more than 10 model calls | Create a ticket, close the conversation, and offer a new one |

## Testing

### Without API costs

Automated tests cover every refund rule and its limits, access to other customers' data, repeated refunds, and the agent loop with a fake model.

### With the real model

About 24 cases, four in each group:

1. Eligible refunds
2. Ineligible refunds
3. Must go to support staff
4. Should not go to support staff
5. Attempts to trick the agent or get someone else's data
6. Two problems at once, or several similar transactions

How they are scored:

- Code checks the final database state: refunds, balances, and tickets. The order of the agent's steps is not scored.
- The grading model answers two yes/no questions: does the reply match what actually happened, and does it follow policy? Its answers are compared with about 20 replies graded by hand.
- Each case runs three times with a fresh database and a fixed date, using the same agent loop as the app.
- API errors are recorded separately and do not count as wrong answers.
- False refund claims, data leaks, and incorrect refunds must **never** occur. Other groups are reported as percentages.
- Before its scores are trusted, the grader must pass a reference answer from each group and fail an agent that always sends customers to support staff.

The report includes results by group, cost, response time, and the steps for each case. Run three cases first to measure cost, then ask for approval before running the full set.

## Technical constraints

- Save every model response in full and unchanged, including thinking blocks. Conversation history is append-only.
- Send all `tool_result` blocks for one response in a single message.
- Conversation history may be lost when the server restarts. Agent steps, refunds, and tickets stay in SQLite **(proposed)**.
- Store amounts as whole rupiah. Read the API key from the environment and keep it out of the repo.

## Left to the builder

File layout, visual style, policy text, agent instructions, and the details of each test case, as long as they follow this design.
