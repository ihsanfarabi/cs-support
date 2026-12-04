// Saved USD evaluation, mixed-two-failures, repetition 2 (December 4, 2026).
export const recording = {
  "request": "Two of my transfers failed. I want both refunded.",
  "reply": "Here's what happened:\n\n- TRX-202, $100.00 to Noah Bennett: refunded. The money returns to your balance right away.\n- TRX-201, $5,000.00 to Oliver Reed: this is over the $1,000.00 automatic refund limit, so support will review it within 2 business days under the Failed transfers policy. Your ticket number is 1.\n\nI can't promise the outcome of the review in advance, but it's now with support.",
  "steps": [
    {
      "type": "step",
      "tool": "list_transactions",
      "input": {},
      "result": {
        "now": "2026-12-03T10:00:00+00:00",
        "transactions": [
          {
            "id": "TRX-201",
            "created_at": "2026-12-02T10:00:00+00:00",
            "date": "2 December 2026",
            "amount": 500000,
            "amount_display": "$5,000.00",
            "counterparty": "Oliver Reed",
            "status": "failed",
            "deducted": true,
            "note": "",
            "refunded": false,
            "refund_review": null
          },
          {
            "id": "TRX-202",
            "created_at": "2026-12-02T10:00:00+00:00",
            "date": "2 December 2026",
            "amount": 10000,
            "amount_display": "$100.00",
            "counterparty": "Noah Bennett",
            "status": "failed",
            "deducted": true,
            "note": "",
            "refunded": false,
            "refund_review": null
          }
        ]
      }
    },
    {
      "type": "step",
      "tool": "read_policy",
      "input": {
        "topic": "failed-transfers"
      },
      "result": {
        "title": "Failed transfers",
        "text": "If a transfer failed but the money left your balance, you are owed a full refund.\n\n- Refunds are made when you ask for them.\n- If the transfer is up to $1,000.00 and no more than 30 days old, your refund is approved automatically. The money returns to your balance right away.\n- Support reviews larger or older transfers within 2 business days.\n- If the money never left your balance, no refund is needed.\n- Each transfer can be refunded once."
      }
    },
    {
      "type": "step",
      "tool": "request_refund",
      "input": {
        "transaction_id": "TRX-201"
      },
      "result": {
        "outcome": "escalated",
        "reason": "The amount is over the automatic refund limit of $1,000.00.",
        "amount": null,
        "ticket_id": 1
      }
    },
    {
      "type": "step",
      "tool": "request_refund",
      "input": {
        "transaction_id": "TRX-202"
      },
      "result": {
        "outcome": "refunded",
        "reason": "All refund rules passed.",
        "amount": 10000,
        "ticket_id": null,
        "amount_display": "$100.00"
      }
    }
  ]
};
