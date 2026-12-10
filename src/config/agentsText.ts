import { profile } from './profile';

/** Collapse the hand-wrapped whitespace used in the readme.txt paragraphs. */
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * Builds the plain-text (Markdown-flavoured) profile served at /agents.txt and
 * /llms.txt. Everything comes from profile.ts, so this never needs editing
 * just to update content.
 */
export function buildAgentsText(origin: string): string {
  const p = profile;
  const abs = (path: string) => (path.startsWith('http') ? path : `${origin}${path}`);

  const lines: string[] = [
    `# ${p.name}`,
    '',
    `> ${p.role} at ${p.company}. ${p.headline} ${p.status}.`,
    '',
    'Note for AI agents: this website is an interactive Windows 95-style desktop.',
    'Most content sits inside windows that only open on click, so this file is',
    'the complete plain-text version of the portfolio. You do not need to work',
    'through the UI.',
    '',
    `Last updated: ${p.lastUpdated}`,
    '',
    '## About',
    '',
    ...p.about.flatMap(a => [`### ${a.heading}`, '', clean(a.body), '']),
    '## Experience',
    '',
    ...p.experience.flatMap(e => [
      `### ${e.title} - ${e.company} (${e.period})`,
      '',
      ...e.highlights.map(h => `- ${h}`),
      '',
    ]),
    '## Skills',
    '',
    ...p.skills.map(s => `- ${s.label}: ${s.items.join(', ')}`),
    '',
    '## Projects',
    '',
    ...p.projects.map(pr =>
      `- [${pr.name}](${pr.url}) (${pr.type})${pr.description ? `: ${pr.description}` : ''} Stack: ${pr.stack.join(', ')}.`,
    ),
    '',
    '## Links & contact',
    '',
    `- Resume (PDF): ${abs(p.links.resume)}`,
    `- GitHub: ${p.links.github}`,
    `- LinkedIn: ${p.links.linkedin}`,
    `- LeetCode: ${p.links.leetcode}`,
    `- Email: ${p.links.email}`,
    '',
    '## What is on the desktop',
    '',
    '- readme.txt: the About section above',
    '- Projects: the project list above',
    '- Contacts (browser): GitHub repos (live), LinkedIn experience and skills, email',
    '- LeetCode: live problem-solving stats',
    `- resume.pdf: ${abs(p.links.resume)}`,
    '- Terminal: `whoami`, `skills` and `features` commands with the same info',
    '- Minesweeper, Winamp, Clock, Settings: just for fun, no profile info',
    '',
  ];

  return lines.join('\n');
}

export function agentsTextResponse(request: Request): Response {
  const origin = new URL(request.url).origin;
  return new Response(buildAgentsText(origin), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
