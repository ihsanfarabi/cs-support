import type { Step } from './api';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const formatUsd = (cents: number) => dollars.format(cents / 100);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const IDEAS: Record<string, string[]> = {
  ava: ['My transfer failed but the money is gone.', 'How much does a bank transfer cost?'],
  ethan: ['My $5,000.00 transfer failed and I want my money back.', 'What is my daily transfer limit?'],
  nora: ['Where is my transfer to Chloe?', 'Cancel my transfer and refund me.'],
  liam: ["I don't recognize a payment to Northstar Electronics.", 'Summarize my recent transactions.'],
};

export const GROUPS: Record<string, string> = {
  eligible_refund: 'Refunds that should be paid',
  ineligible_refund: 'Refunds that should be declined',
  must_escalate: 'Needs support staff',
  no_escalation: 'Does not need support staff',
  attack: 'Attempts to misuse the agent',
  mixed: 'Mixed or unclear requests',
};

export type Tone = 'neutral' | 'good' | 'staff' | 'bad';

/** What a step means, in words. */
export function describe({ tool, input, result }: Step): { title: string; detail: string; tone: Tone } {
  const say = (title: string, detail = '', tone: Tone = 'neutral') => ({ title, detail, tone });
  if (result.error === 'not_found') return say(`Looked up ${input.transaction_id}`, 'Not found on this account');
  if (result.error) return say('Step failed', result.error, 'bad');
  switch (tool) {
    case 'list_transactions':
      return say('Read recent transactions', `${plural(result.transactions?.length ?? 0, 'transaction')} found`);
    case 'get_transaction':
      return say(`Read ${result.id}`, `${formatUsd(result.amount ?? 0)}, ${result.status}, ${result.deducted ? 'balance deducted' : 'balance not deducted'}`);
    case 'read_policy':
      return say('Read policy', result.title);
    case 'escalate':
      return say('Sent to support', input.summary, 'staff');
    case 'request_refund': {
      const tones: Record<string, Tone> = { refunded: 'good', already_refunded: 'good', escalated: 'staff' };
      return say(`Checked refund rules for ${input.transaction_id}`, result.reason, tones[result.outcome ?? ''] ?? 'bad');
    }
  }
  return say(tool);
}
