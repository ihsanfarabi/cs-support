import { expect, test } from 'vitest';
import { readEvents, type AgentEvent } from './api';
import { EMPTY, update, type Action } from './conversation';
import { describe as describeStep } from './format';

const play = (...actions: Action[]) => actions.reduce(update, EMPTY);
const event = (event: AgentEvent): Action => ({ type: 'event', event });

test('reads events that are split across chunks', async () => {
  const bytes = new TextEncoder().encode('{"type":"reply","text":"Rp1 é"}\n{"type":"closed"}\n');
  const body = new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(new Uint8Array([byte]));
      controller.close();
    },
  });
  expect(await Array.fromAsync(readEvents(new Response(body)))).toEqual([{ type: 'reply', text: 'Rp1 é' }, { type: 'closed' }]);
});

test('keeps each step with the message that caused it', () => {
  const step = { tool: 'read_policy', input: {}, result: { title: 'Limits' } };
  const { turns } = play({ type: 'send', text: 'One' }, event({ type: 'step', ...step }), { type: 'done' }, { type: 'send', text: 'Two' });
  expect(turns).toEqual([{ question: 'One', steps: [step] }, { question: 'Two', steps: [] }]);
});

test('shows a ticket once', () => {
  const ticket = event({ type: 'ticket', ticket_id: 'T1' });
  expect(play({ type: 'send', text: 'Hi' }, ticket, ticket).items.filter(item => item.kind === 'ticket')).toHaveLength(1);
});

test('shows a refund once, as a decision', () => {
  const decision: AgentEvent = { type: 'decision', transaction_id: 'TRX-1', counterparty: 'Ani', amount: 1, outcome: 'refunded', reason: '', checks: [] };
  expect(play(event(decision), event({ type: 'refund' })).items).toEqual([{ kind: 'decision', decision }]);
});

test('a retry replaces the error and does not repeat the message', () => {
  const failed = play({ type: 'send', text: 'Hi' }, event({ type: 'error', message: 'Busy' }), { type: 'done' });
  expect(failed.items.at(-1)).toEqual({ kind: 'error', message: 'Busy', canRetry: true });
  expect(update(failed, { type: 'send', text: null }).items).toEqual([{ kind: 'customer', text: 'Hi' }]);
  // A new message leaves the old one unanswered, so its error stays.
  expect(update(failed, { type: 'send', text: 'New' }).items[1]).toEqual({ kind: 'error', message: 'Busy', canRetry: false });
});

test('a closed conversation stays closed until it restarts', () => {
  const closed = play({ type: 'send', text: 'Hi' }, event({ type: 'closed' }), { type: 'done' });
  expect(closed.closed).toBe(true);
  expect(update(closed, { type: 'restart' })).toEqual(EMPTY);
});

test('describes refund decisions', () => {
  const refund = (outcome: string) =>
    describeStep({ tool: 'request_refund', input: { transaction_id: 'TRX-1' }, result: { outcome, reason: 'Because.' } });
  expect(refund('refunded')).toEqual({ title: 'Checked refund rules for TRX-1', detail: 'Because.', tone: 'good' });
  expect(refund('escalated').tone).toBe('staff');
  expect(refund('declined').tone).toBe('bad');
});
