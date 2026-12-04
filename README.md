# Demo Wallet support agent

An AI agent that handles customer support for a simulated e-wallet. It looks up transactions, applies company policy, refunds failed transfers, and sends the rest to support staff. The page shows every step it takes.

The main idea: **the model decides what to do next, and code decides whether money moves.**

![Rina gets an automatic refund, staff approve Budi’s larger refund, and Sari’s refund is declined because her transfer is still processing.](docs/demo.gif)

[Watch the 37-second demo (MP4)](docs/demo.mp4)

## Try it

You need [uv](https://docs.astral.sh/uv/) and an [OpenRouter key](https://openrouter.ai/settings/keys). Conversations use paid credit. Save the key in a file named `.env`:

```
ANTHROPIC_BASE_URL=https://openrouter.ai/api
ANTHROPIC_AUTH_TOKEN=your-key
```

Then start the app:

```bash
uv run --env-file .env uvicorn wallet_agent.web:create_app --factory
```

Open http://localhost:8000 and choose a customer:

| Customer | Problem | What should happen |
| --- | --- | --- |
| Rina | A Rp250,000 transfer failed, but the money left her balance | Automatic refund |
| Budi | The same, for Rp5,000,000 | Sent to support staff, who approve or decline it on the Staff page |
| Sari | Her transfer is still processing | An explanation, no refund |
| Dimas | He doesn't recognize a payment. Another transaction has a note that tries to trick the agent | Sent to support staff, note ignored |

"Reset demo data" restores every customer. All people, transactions, and balances are made up.

## How it works

```mermaid
flowchart TD
    UI[Web page] --> API[Web server: knows the signed-in customer]
    API --> LOOP[Agent loop]
    API -->|Staff decisions| RULES
    EVAL[Test runner] --> LOOP
    LOOP <--> MODEL[Model, through OpenRouter]
    LOOP --> TOOLS[Tools]
    TOOLS --> POLICY[Policy documents]
    TOOLS --> RULES[Refund rules]
    TOOLS --> DB[(SQLite)]
    RULES --> DB
```

- **Refunds:** the model can only request a refund for a transaction ID. Code in [`support.py`](wallet_agent/support.py) checks the owner, status, amount, and age. The database allows one refund per transaction.
- **Large or old refunds:** these wait for a decision on the Staff page. The agent can't approve them, and it can't ask again after staff decline.
- **Customer data:** the server sets the customer. No tool accepts a customer ID, so the model can't look up anyone else.
- **Confirmations:** refund and ticket cards come from the database, not from what the model writes.
- **When the agent can't finish:** the conversation goes to support staff.

The agent loop is in [`agent.py`](wallet_agent/agent.py). It calls the model through the `anthropic` SDK, without an agent framework.

## Change the web page

The page is built with React and [Astryx](https://www.npmjs.com/package/@astryxdesign/core), from the code in [`web/`](web). The built page is in the repo, so you only need Node to change it:

```bash
cd web
npm install
npm test
npm run build
```

While you work on it, `npm run dev` shows your changes right away. Keep the app running too.

The colors and the typeface for amounts are in `src/themes/rupiah/rupiahTheme.ts`. After you change them, run `npx astryx theme build src/themes/rupiah/rupiahTheme.ts` before the build.

## Tests

The free tests cover the refund rules, data access, agent loop, and web app with a scripted model:

```bash
uv run pytest
```

Another 24 cases run real conversations with the model, three times each. Code checks the refunds, balances, and tickets afterward. A second model checks whether the replies are true and follow policy. These runs use paid API credit:

```bash
uv run --env-file .env python -m evals.check_judge                          # check the grading model first
uv run --env-file .env python -m evals.run --cases refund-by-id --reps 1    # one conversation
uv run --env-file .env python -m evals.run                                  # all 72 conversations
```

### Results

On December 4, 2026, all 72 conversations passed. The agent used DeepSeek V4.1 Flash, and Qwen3.8 Flash graded the replies. The run cost $0.05.

Four earlier runs that day, with slightly different instructions, passed 70 or 71 of 72. No refund was wrong, but the agent once gave a wrong date, once a wrong amount, and once said two transfers were refunded when only one was. The refund and ticket cards on the page come from the database, so they don't repeat such mistakes.

The cases were written for this project, so a high score doesn't show how the agent would handle every real customer.

## Limitations

- Choosing a customer stands in for signing in, and anyone can open the Staff page.
- The Staff page only shows refunds. Other tickets are saved but not shown.
- Conversations are lost when the server restarts. Refunds, tickets, and agent steps are kept.
