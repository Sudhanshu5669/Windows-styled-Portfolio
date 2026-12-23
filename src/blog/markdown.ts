import { Marked } from 'marked';
import { typeset } from '../site/typeset';

// What blog posts and project pages have in common: Markdown files that start with a few settings.

export interface Source {
  /** A setting from the top of the file, or undefined. */
  setting(name: string): string | undefined;
  /** The same, but it has to be there. */
  need(name: string): string;
  markdown: string;
}

/** Reads a file, and calls `fail` with exactly what is wrong if it can't. */
export function readSource(source: string, fail: (why: string) => never): Source {
  const parts = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
  if (!parts) return fail('it should start with a block of settings between two lines of ---');

  const settings = new Map<string, string>();
  for (const line of parts[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const at = line.indexOf(':');
    if (at < 1) fail(`"${line}" should look like "name: value"`);
    settings.set(line.slice(0, at).trim(), line.slice(at + 1).trim().replace(/^(["'])(.*)\1$/, '$2'));
  }
  return {
    setting: name => settings.get(name),
    need: name => settings.get(name) || fail(`"${name}" is missing`),
    markdown: parts[2].trim(),
  };
}

const marked = new Marked({
  // Only plain text is touched. Code keeps its straight quotes.
  walkTokens(token) {
    if (token.type === 'text' && !('tokens' in token && token.tokens)) token.text = typeset(token.text);
  },
});

/** Markdown as HTML. Long lines of code scroll sideways, so keyboards need to reach them. */
export const toHtml = (markdown: string) =>
  marked.parse(markdown, { async: false }).replaceAll('<pre>', '<pre tabindex="0">');

/** Minutes it takes to read, at 220 words a minute. */
export const minutesOf = (markdown: string): number =>
  Math.max(1, Math.round(markdown.split(/\s+/).length / 220));
