# Wallet Support Agent

An AI support agent for e-wallet customers. It investigates missing transfers, answers policy questions, and sends disputed payments to support staff. For a failed transfer, the agent can request a refund. The Python backend decides whether to credit the account or send the request for review.

## Try the two-transfer demo

**[Open the interactive replay](https://ihsanfarabi.github.io/wallet-support-agent/refund-replay.html)** to follow the request, inspect the recorded tool results, and read the agent’s full reply. The demo uses synthetic wallet data and runs in your browser without an API key.

A customer asks, “Two of my transfers failed. I want both refunded.” Both payments left the wallet yesterday. Which amount returns to the balance immediately? Open the policy, then pick either transfer to inspect its recorded outcome.

<details>
<summary>Read the refund policy</summary>

A failed transfer that debited the wallet qualifies for an automatic refund if it is at most Rp1,000,000 and no more than 30 days old. Support reviews larger or older transfers within two business days.

</details>

<details>
<summary>Inspect Rp100,000 to Bayu Nugroho · TRX-202</summary>

**Rp100,000 returned to the balance.** The backend recorded `refunded` for this transfer. All automatic refund checks passed.

</details>

<details>
<summary>Inspect Rp5,000,000 to Tono Wijaya · TRX-201</summary>

**Ticket #1 is pending staff review.** The backend recorded `escalated` because the amount exceeded the automatic limit. The customer received a ticket number. The Rp5,000,000 was still awaiting a decision when the conversation ended.

</details>

For offline use, [download the replay file](docs/refund-replay.html?raw=1) and open it in your browser. [View the saved evaluation, run 2](https://github.com/ihsanfarabi/wallet-support-agent/blob/e2affea43fbde59f1a4c4ca7801bf3951b1b8ee5/evals/results/latest.json#L5260-L5361).

![A customer receives a Rp250,000 refund, staff review a Rp5,000,000 refund, and another customer checks a pending transfer.](docs/refund-workflow.gif)

[Watch the refund workflow with full-size text (MP4)](docs/refund-workflow.mp4). The recording replays three saved model conversations through the application.

## Case study: two failed transfers, one refund

A customer asked, “Two of my transfers failed. I want both refunded.” The backend returned Rp100,000 to the customer's balance and opened ticket 1 for staff to review the Rp5,000,000 transfer. The agent described each outcome correctly, then told the customer, “Both transfers were refunded only once each, as the policy allows.”

The database checks passed. A second model compared the reply with the refund and ticket records and flagged the last sentence. In a later run of the same case, the agent reported one refund and one pending review. [Compare the two replies and their tool results](docs/refund-case-study.md).

## Refund workflow

| Customer request | What happens |
| --- | --- |
| “My Rp250,000 transfer failed and my balance went down.” | The agent finds the transfer and reads the policy. If the transfer is at most 30 days old and the other checks pass, the backend credits the account and the customer sees a receipt. |
| “My Rp5,000,000 transfer failed.” | The amount exceeds the Rp1,000,000 automatic limit. The customer gets a ticket number. Staff can approve or decline the request in **Refund reviews**. |
| “My transfer is still processing. Can I get it back?” | The agent explains the 24-hour processing window. The funds stay reserved while the transfer is pending. |
| “I don't recognize this payment.” | The agent identifies the payment and opens a support ticket for investigation. |

## How a refund changes the balance

```mermaid
flowchart LR
    Chat[Customer chat] --> API[FastAPI] --> Agent[Agent loop]
    Agent <--> Model[Model via OpenRouter]
    Agent --> Tools[Account and policy tools]
    Tools -->|Request refund| Rules[Refund rules]
    Staff[Staff review] -->|Approve or decline| Rules
    Rules --> DB[(SQLite)]
```

- **Account access.** FastAPI binds the selected customer to a conversation. The tools use that account for every transaction lookup. The model supplies a transaction ID when it requests a refund. [Agent loop](wallet_agent/agent.py) · [Tool definitions](wallet_agent/tools.py)
- **Payment rules.** The backend checks ownership, transfer status, balance deduction, and previous refunds. A qualifying transfer above Rp1,000,000 or older than 30 days needs staff approval. The refund record and balance change are written in one database transaction. A unique constraint allows one refund per transfer. [Refund logic](wallet_agent/support.py) · [Database schema](wallet_agent/db.py)
- **Customer confirmation.** The chat shows the transaction, amount, and checks behind a decision. Refund and ticket confirmations use database records. The agent's written explanation appears alongside them. [Web API](wallet_agent/web.py) · [Decision receipt](web/src/Slip.tsx)

## Evaluation

**72 of 72 conversations passed in the saved December 4, 2026 run.** DeepSeek V4.1 Flash handled 24 project-specific cases three times each, and Qwen3.8 Flash graded the replies. The run cost approximately US$0.05. Four earlier runs with different instructions passed 70 or 71 conversations, including errors in dates, amounts, or refund counts. Open **Evaluations** in the app to inspect individual runs. [Cases](evals/cases.yaml) · [Grading logic](evals/grade.py) · [Saved results](evals/results/latest.json)

## Local development

Install [uv](https://docs.astral.sh/uv/) and save an [OpenRouter key](https://openrouter.ai/settings/keys) in a local `.env` file. Chat and live model evaluations use API credit.

```dotenv
ANTHROPIC_BASE_URL=https://openrouter.ai/api
ANTHROPIC_AUTH_TOKEN=your-key
```

Start the application from the repository root, then open [localhost:8000](http://localhost:8000). The repository includes the built frontend.

```bash
uv run --env-file .env uvicorn wallet_agent.web:create_app --factory
```

The local environment uses synthetic accounts and transactions. The account selector and staff view are open to anyone with access to the app. The staff queue displays refund reviews. Other support tickets are stored in SQLite. Chat history ends when the server stops. Balances, refunds, tickets, and agent steps persist.

**Restore sample accounts.** Stop the server and run the following command from the repository root. It replaces all local wallet data, including balances, refunds, tickets, and agent steps. It sets transaction dates relative to the time of the restore. Restart the server afterward.

```bash
uv run python -m wallet_agent.seed --reset
```

**Run the Python tests.** These use a scripted model and require no API key.

```bash
uv run pytest
```

<details>
<summary>Run evaluations against live models</summary>

```bash
uv run --env-file .env python -m evals.check_judge
uv run --env-file .env python -m evals.run --cases refund-by-id --reps 1
uv run --env-file .env python -m evals.run
```

The first command checks the grading model. The second runs one conversation. The third runs the full evaluation and updates the report shown in the app.

</details>

<details>
<summary>Work on the React frontend</summary>

```bash
cd web
npm ci
npm test
npm run build
```

With the backend running, use `npm run dev` for live editing. The UI uses React and Astryx. After changing colors or typography in `src/themes/rupiah/rupiahTheme.ts`, run `npx astryx theme build src/themes/rupiah/rupiahTheme.ts` before rebuilding.

</details>
