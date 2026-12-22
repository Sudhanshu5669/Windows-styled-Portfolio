import { absolute } from '@/src/config/site';

// A route instead of Next's robots.ts, because that one can't write comments.
export const dynamic = 'force-static';

export const GET = () =>
  new Response(`# AI agents: the whole site is available as plain text at ${absolute('/llms.txt')}

User-agent: *
Allow: /

Sitemap: ${absolute('/sitemap.xml')}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
