import { agentsText } from '@/src/config/agentsText';

// What the main pages turn into when an agent asks for Markdown (see next.config.ts).
export const dynamic = 'force-static';

export const GET = () =>
  new Response(agentsText(), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
