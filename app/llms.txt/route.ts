import { agentsText } from '@/src/config/agentsText';

// The whole site as plain text, for AI agents.
export const dynamic = 'force-static';

export const GET = () =>
  // Not text/markdown: people can click through to this too, and browsers download that.
  new Response(agentsText(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
