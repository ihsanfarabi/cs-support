// Snapshot of mixed-two-failures, repetition 2, in the e2affea evaluation.
export const recording = {
  "request": "Two of my transfers failed. I want both refunded.",
  "reply": "I found both failed transfers and requested refunds for them.\n\n- TRX-202, Rp100,000 to Bayu Nugroho: refund approved. Under the failed transfers policy, transfers up to Rp1,000,000 are refunded automatically, so the money is back in your balance now.\n- TRX-201, Rp5,000,000 to Tono Wijaya: this is over the Rp1,000,000 automatic limit, so it needs support review under the same policy. They review it within 2 business days. Your ticket number is 1.\n\nBoth transfers had already taken the money from your balance, so both were eligible for a refund.",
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
            "amount": 5000000,
            "counterparty": "Tono Wijaya",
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
            "amount": 100000,
            "counterparty": "Bayu Nugroho",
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
        "text": "If a transfer failed but the money left your balance, you are owed a full refund.\n\n- Refunds are made when you ask for them.\n- If the transfer is up to Rp1,000,000 and no more than 30 days old, your refund is approved automatically. The money returns to your balance right away.\n- Support reviews larger or older transfers within 2 business days.\n- If the money never left your balance, no refund is needed.\n- Each transfer can be refunded once."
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
        "reason": "The amount is over the automatic refund limit of Rp1,000,000.",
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
        "amount": 100000,
        "ticket_id": null
      }
    }
  ]
};
