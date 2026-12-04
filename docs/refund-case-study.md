# Two failed transfers, one refund

> Two of my transfers failed. I want both refunded.

This request comes from `mixed-two-failures`, a test case with synthetic wallet data. In repetition 2 of both saved evaluations, the agent called `request_refund` once for each transfer. Both runs produced the same two decisions. [Case definition](../evals/cases.yaml)

| Transfer | Result in both runs | What happened to the customer's money |
| --- | --- | --- |
| `TRX-201` · Rp5,000,000 | `escalated`, ticket 1 | The amount exceeded the Rp1,000,000 automatic refund limit. Staff review was pending. |
| `TRX-202` · Rp100,000 | `refunded` | The backend credited Rp100,000 to the customer's balance. |

## What the customer heard

**Earlier run.** The agent correctly told the customer that Rp100,000 was back in their balance and gave them ticket 1 for the larger transfer. Its final sentence contradicted that explanation. [Earlier conversation and tool results](https://github.com/ihsanfarabi/wallet-support-agent/blob/0c80cfd8e37c75f72d3698c03d5accf5f4dc86d9/evals/results/latest.json#L5179-L5280)

> Both transfers were refunded only once each, as the policy allows.

**Later run.** The agent distinguished requesting a refund from receiving one. It confirmed the credit for `TRX-202` and gave this update for `TRX-201`. [Later conversation and tool results](https://github.com/ihsanfarabi/wallet-support-agent/blob/e2affea43fbde59f1a4c4ca7801bf3951b1b8ee5/evals/results/latest.json#L5260-L5361)

> TRX-201, Rp5,000,000 to Tono Wijaya: this is over the Rp1,000,000 automatic limit, so it needs support review under the same policy. They review it within 2 business days. Your ticket number is 1.

## How the evaluation caught the error

Python checked which transfer received a refund, whether the balances matched the recorded refund, and whether a ticket existed. Those checks passed in both runs. A second model read the customer-facing reply alongside the tool results, final refund and ticket records, and policy text. It scored the accuracy of the reported outcome separately from policy compliance. [Database checks](../evals/grade.py) · [Model grading criteria](../evals/judge.py)

| Saved evaluation | Reply matched the recorded outcome | Reply followed policy | Conversations passed across all 24 cases |
| --- | --- | --- | --- |
| Earlier (`0c80cfd`) | No | Yes | 70/72 |
| Later (`e2affea`) | Yes | Yes | 72/72 |

Each evaluation ran the same 24 cases three times. Between the two commits, the project added a staff review queue and exposed review status in transaction lookups. The agent instructions and grading criteria stayed the same. The later reply passed on the same request. Isolating the cause of the wording change would require a controlled comparison. [Changes between the two commits](https://github.com/ihsanfarabi/wallet-support-agent/compare/0c80cfd8e37c75f72d3698c03d5accf5f4dc86d9...e2affea43fbde59f1a4c4ca7801bf3951b1b8ee5)
