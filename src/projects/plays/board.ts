// A small version of devstory's reducer: the board is whatever you get by going through the events in order.
// The rules are the ones in shared/reducer.js and shared/agents.js of that project.

export type Column = 'Backlog' | 'Ready' | 'In progress' | 'Done';
export const COLUMNS: Column[] = ['Backlog', 'Ready', 'In progress', 'Done'];

export type Event =
  | { type: 'plan.created' }
  | { type: 'ticket.created'; ticketId: string; title: string; tier: number; dependsOn: string[] }
  | { type: 'ticket.started'; ticketId: string; agent: string }
  | { type: 'ticket.attempt'; ticketId: string; agent: string; outcome: 'failed' | 'rejected' }
  | { type: 'ticket.completed'; ticketId: string };

export interface Ticket {
  id: string;
  title: string;
  /** How strong an agent it was planned for, from 1 to 3. */
  planned: number;
  dependsOn: string[];
  status: 'todo' | 'in_progress' | 'done';
  agent?: string;
  failures: number;
}

const ESCALATE_EVERY = 2, MAX_TIER = 3;

/** How strong an agent it needs now. */
export const tierOf = ({ planned, failures }: Ticket) => Math.min(MAX_TIER, planned + Math.floor(failures / ESCALATE_EVERY));

export function reduce(events: readonly Event[]): Ticket[] {
  const tickets = new Map<string, Ticket>();
  for (const event of events) {
    if (event.type === 'plan.created') continue;
    if (event.type === 'ticket.created') {
      const { ticketId: id, title, tier: planned, dependsOn } = event;
      tickets.set(id, { id, title, planned, dependsOn, status: 'todo', failures: 0 });
      continue;
    }
    const ticket = tickets.get(event.ticketId)!;
    if (event.type === 'ticket.started') Object.assign(ticket, { status: 'in_progress', agent: event.agent });
    if (event.type === 'ticket.completed') ticket.status = 'done';
    // A failed try puts the ticket back in the pool.
    if (event.type === 'ticket.attempt') Object.assign(ticket, { status: 'todo', agent: undefined, failures: ticket.failures + 1 });
  }
  return [...tickets.values()];
}

/** Nobody says that a ticket is ready. It just is, once everything it builds on is done. */
export function columnOf(ticket: Ticket, all: readonly Ticket[]): Column {
  if (ticket.status === 'done') return 'Done';
  if (ticket.status === 'in_progress') return 'In progress';
  return ticket.dependsOn.every(id => all.find(other => other.id === id)?.status === 'done') ? 'Ready' : 'Backlog';
}

/** A made-up project: a service that shortens links. */
export const SAMPLE: readonly Event[] = [
  { type: 'plan.created' },
  { type: 'ticket.created', ticketId: 'LS-1', title: 'Agree on what a link is', tier: 3, dependsOn: [] },
  { type: 'ticket.created', ticketId: 'LS-2', title: 'Save short links', tier: 2, dependsOn: ['LS-1'] },
  { type: 'ticket.created', ticketId: 'LS-3', title: 'Send visitors on', tier: 2, dependsOn: ['LS-1'] },
  { type: 'ticket.created', ticketId: 'LS-4', title: 'Test it end to end', tier: 1, dependsOn: ['LS-2', 'LS-3'] },
  { type: 'ticket.started', ticketId: 'LS-1', agent: 'claude' },
  { type: 'ticket.completed', ticketId: 'LS-1' },
  { type: 'ticket.started', ticketId: 'LS-2', agent: 'codex' },
  { type: 'ticket.completed', ticketId: 'LS-2' },
  { type: 'ticket.started', ticketId: 'LS-3', agent: 'codex' },
  { type: 'ticket.attempt', ticketId: 'LS-3', agent: 'codex', outcome: 'failed' },
  { type: 'ticket.started', ticketId: 'LS-3', agent: 'codex' },
  { type: 'ticket.attempt', ticketId: 'LS-3', agent: 'codex', outcome: 'rejected' },
  { type: 'ticket.started', ticketId: 'LS-3', agent: 'claude' },
  { type: 'ticket.completed', ticketId: 'LS-3' },
  { type: 'ticket.started', ticketId: 'LS-4', agent: 'gemini' },
  { type: 'ticket.completed', ticketId: 'LS-4' },
];

/** How strong each agent is in this example. */
export const AGENTS: Record<string, number> = { gemini: 1, codex: 2, claude: 3 };
