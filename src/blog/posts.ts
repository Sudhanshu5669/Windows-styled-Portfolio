import fs from 'node:fs';
import path from 'node:path';
import type { SceneName } from '../plate/figures';
import { typeset } from '../site/typeset';
import { minutesOf, readSource, toHtml } from './markdown';

// Blog posts are Markdown files in content/blog. The file name is the address.
// They are read while the site is being built, so none of this reaches visitors.

const FOLDER = path.join(process.cwd(), 'content/blog');
const FIGURES: readonly SceneName[] = ['monitor', 'krishna', 'ship', 'banyan', 'cave', 'river', 'vishwaroop', 'abyss'];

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
  const { setting, need, markdown } = readSource(source, fail);

  const date = need('date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toISOString().slice(0, 10) !== date) {
    fail(`"${date}" is not a real date in the form 2026-01-31`);
  }
  const figure = (setting('figure') ?? 'river') as SceneName;
  if (!FIGURES.includes(figure)) fail(`figure "${figure}" should be one of ${FIGURES.join(', ')}`);

  return {
    slug,
    title: typeset(need('title')),
    description: typeset(need('description')),
    date,
    figure,
    draft: setting('draft') === 'true',
    markdown,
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

export const minutes = (post: Post) => minutesOf(post.markdown);

export const postHtml = (post: Post) => toHtml(post.markdown);

export const readableDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(date));
