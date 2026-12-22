import fs from 'node:fs';
import path from 'node:path';
import { Marked } from 'marked';
import type { SceneName } from '../plate/figures';
import { typeset } from '../site/typeset';

// Blog posts are Markdown files in content/blog. The file name is the address.
// They are read while the site is being built, so none of this reaches visitors.

const FOLDER = path.join(process.cwd(), 'content/blog');
const FIGURES: readonly SceneName[] = ['monitor', 'krishna', 'ship', 'sisyphus', 'cave', 'river', 'abyss'];

export interface Post {
  slug: string;
  title: string;
  description: string;
  /** YYYY-MM-DD */
  date: string;
  figure: SceneName;
  /** Drafts show up in `npm run dev` but are never published. */
  draft: boolean;
  markdown: string;
}

/** Turns one file into a post, or explains exactly what is wrong with it. */
export function parsePost(slug: string, source: string): Post {
  const fail = (why: string): never => {
    throw new Error(`content/blog/${slug}.md: ${why}`);
  };
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    fail('the file name should be lowercase words joined by hyphens, like my-first-post.md');
  }
  const parts = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
  if (!parts) return fail('it should start with a block of settings between two lines of ---');

  const settings = new Map<string, string>();
  for (const line of parts[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const at = line.indexOf(':');
    if (at < 1) fail(`"${line}" should look like "name: value"`);
    settings.set(line.slice(0, at).trim(), line.slice(at + 1).trim().replace(/^(["'])(.*)\1$/, '$2'));
  }
  const need = (name: string) => settings.get(name) || fail(`"${name}" is missing`);

  const date = need('date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toISOString().slice(0, 10) !== date) {
    fail(`"${date}" is not a real date in the form 2026-01-31`);
  }
  const figure = (settings.get('figure') ?? 'river') as SceneName;
  if (!FIGURES.includes(figure)) fail(`figure "${figure}" should be one of ${FIGURES.join(', ')}`);

  return {
    slug,
    title: typeset(need('title')),
    description: typeset(need('description')),
    date,
    figure,
    draft: settings.get('draft') === 'true',
    markdown: parts[2].trim(),
  };
}

let posts: Post[] | undefined;

/** Every published post, newest first. */
export function allPosts(): Post[] {
  const drafts = process.env.NODE_ENV === 'development';
  if (posts && !drafts) return posts;
  posts = fs
    .readdirSync(FOLDER)
    .filter(file => file.endsWith('.md'))
    .map(file => parsePost(file.slice(0, -3), fs.readFileSync(path.join(FOLDER, file), 'utf8')))
    .filter(post => drafts || !post.draft)
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  return posts;
}

const markdown = new Marked({
  // Only plain text is touched. Code keeps its straight quotes.
  walkTokens(token) {
    if (token.type === 'text' && !('tokens' in token && token.tokens)) token.text = typeset(token.text);
  },
});

/** Minutes it takes to read, at 220 words a minute. */
export const minutes = (post: Post): number =>
  Math.max(1, Math.round(post.markdown.split(/\s+/).length / 220));

/** The post as HTML. Long lines of code scroll sideways, so keyboards need to reach them. */
export const postHtml = (post: Post) =>
  markdown.parse(post.markdown, { async: false }).replaceAll('<pre>', '<pre tabindex="0">');

export const readableDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(date));
