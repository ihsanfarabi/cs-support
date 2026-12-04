import { useReducer, useRef } from 'react';
import { api, problem, readEvents } from './api';
import { EMPTY, update } from './conversation';

export function useConversation(customerId: string) {
  const [state, dispatch] = useReducer(update, EMPTY);
  const id = useRef<string | null>(null);

  async function send(text: string | null) {
    if (state.busy || state.closed) return;
    dispatch({ type: 'send', text });
    try {
      id.current ??= (await (await api('/api/conversations', { customer_id: customerId })).json()).id as string;
      const response = await api(`/api/conversations/${id.current}/messages`, { text });
      for await (const event of readEvents(response)) dispatch({ type: 'event', event });
    } catch (error) {
      dispatch({ type: 'fail', message: problem(error) });
    } finally {
      dispatch({ type: 'done' });
    }
  }

  function restart() {
    id.current = null;
    dispatch({ type: 'restart' });
  }

  async function reset() {
    try {
      await api('/api/reset', {});
      restart();
    } catch (error) {
      dispatch({ type: 'fail', message: problem(error) });
    }
  }

  return { ...state, send, restart, reset };
}

export type Chat = ReturnType<typeof useConversation>;
