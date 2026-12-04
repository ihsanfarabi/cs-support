export type Customer = { id: string; name: string; balance: number };

/** One refund rule, and how a transaction does on it. */
export type Check = { rule: string; value: string; passed: boolean };

export type Decision = {
  transaction_id: string;
  counterparty: string;
  amount: number;
  outcome: 'refunded' | 'already_refunded' | 'escalated' | 'rejected';
  reason: string;
  checks: Check[];
};

export type Step = {
  tool: string;
  input: { transaction_id?: string; summary?: string };
  result: {
    error?: string;
    transactions?: unknown[];
    id?: string;
    amount?: number | null;
    status?: string;
    deducted?: boolean;
    title?: string;
    outcome?: string;
    reason?: string;
  };
};

export type AgentEvent =
  | ({ type: 'step' } & Step)
  | { type: 'refund' }
  | ({ type: 'decision' } & Decision)
  | { type: 'ticket'; ticket_id: string | number }
  | { type: 'reply'; text: string }
  | { type: 'error'; message: string }
  | { type: 'closed' };

export type Review = {
  transaction_id: string;
  ticket_id: string | number;
  customer: string;
  counterparty: string;
  amount: number;
  created_at: string;
  checks: Check[];
  decision: 'approved' | 'declined' | null;
};

export type Run = {
  case_id: string;
  rep: number;
  status: string;
  passed: boolean;
  critical: string[];
  failures: string[];
  messages: string[];
  replies: string[];
  steps: Step[];
};

export type Report = {
  created_at: string;
  agent_model: string;
  cost_usd: number;
  median_seconds: number;
  errors: number;
  critical: unknown[];
  groups: { name: string; passed: number; total: number }[];
  runs: Run[];
};

export async function api(path: string, body?: unknown): Promise<Response> {
  const response = await fetch(path, body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const { detail } = await response.json().catch(() => ({}));
    throw new Error(typeof detail === 'string' ? detail : 'The message could not be sent.');
  }
  return response;
}

export const get = async <T>(path: string): Promise<T> => (await api(path)).json();

/** What to tell the user when a request fails. */
export function problem(error: unknown): string {
  if (error instanceof TypeError) return 'The app is not responding. Check that it is still running.';
  return error instanceof Error ? error.message : String(error);
}

/** Read the agent's events, one JSON object per line, as they arrive. */
export async function* readEvents(response: Response): AsyncGenerator<AgentEvent> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  for (let buffer = ''; ;) {
    const { value, done } = await reader.read();
    if (done) return;
    const lines = (buffer + decoder.decode(value, { stream: true })).split('\n');
    buffer = lines.pop()!;
    for (const line of lines) yield JSON.parse(line);
  }
}
