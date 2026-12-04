import type { AgentEvent, Decision, Step } from './api';

export type Item =
  | { kind: 'customer' | 'reply'; text: string }
  | { kind: 'decision'; decision: Decision }
  | { kind: 'ticket'; ticketId: string | number }
  | { kind: 'error'; message: string; canRetry: boolean }
  | { kind: 'closed' };

export type Turn = { question: string; steps: Step[] };

export type Conversation = { items: Item[]; turns: Turn[]; busy: boolean; closed: boolean };

export const EMPTY: Conversation = { items: [], turns: [], busy: false, closed: false };

export type Action =
  | { type: 'restart' }
  // A null text retries the last message after an error.
  | { type: 'send'; text: string | null }
  | { type: 'event'; event: AgentEvent }
  | { type: 'fail'; message: string }
  | { type: 'done' };

const add = (state: Conversation, item: Item): Conversation => ({ ...state, items: [...state.items, item] });

export function update(state: Conversation, action: Action): Conversation {
  switch (action.type) {
    case 'restart':
      return EMPTY;
    case 'send': {
      if (action.text === null) {
        return { ...state, items: state.items.filter(item => item.kind !== 'error' || !item.canRetry), busy: true };
      }
      const items = state.items.map(item => (item.kind === 'error' ? { ...item, canRetry: false } : item));
      return add({ ...state, items, busy: true, turns: [...state.turns, { question: action.text, steps: [] }] }, { kind: 'customer', text: action.text });
    }
    case 'event':
      return receive(state, action.event);
    case 'fail':
      return add(state, { kind: 'error', message: action.message, canRetry: false });
    case 'done':
      return { ...state, busy: false };
  }
}

function receive(state: Conversation, event: AgentEvent): Conversation {
  switch (event.type) {
    case 'step': {
      const last = state.turns.at(-1)!;
      const { tool, input, result } = event;
      return { ...state, turns: [...state.turns.slice(0, -1), { ...last, steps: [...last.steps, { tool, input, result }] }] };
    }
    case 'refund':
      return state; // The decision already shows it.
    case 'decision':
      return add(state, { kind: 'decision', decision: event });
    case 'ticket': {
      const shown = state.items.some(item => item.kind === 'ticket' && item.ticketId === event.ticket_id);
      return shown ? state : add(state, { kind: 'ticket', ticketId: event.ticket_id });
    }
    case 'reply':
      return add(state, { kind: 'reply', text: event.text });
    case 'error':
      return add(state, { kind: 'error', message: event.message, canRetry: true });
    case 'closed':
      return add({ ...state, closed: true }, { kind: 'closed' });
  }
}
