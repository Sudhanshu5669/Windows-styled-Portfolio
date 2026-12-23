import fs from 'node:fs';
import path from 'node:path';
import { readSource } from '../blog/markdown';
import { profile, type Project } from '../config/profile';
import { typeset } from '../site/typeset';
import { DIAGRAMS } from './diagrams';
import { inWords } from './layout';
import { slugOf } from './slug';

// Every project in profile.ts has a page about how it works, unless it's hidden. The text is a Markdown file in
// content/projects. They are read while the site is being built, so none of this reaches visitors.

const FOLDER = path.join(process.cwd(), 'content/projects');

export interface Article {
  /** The page is at /projects/<slug>, and its diagram has the same name. */
  slug: string;
  project: Project;
  /** Which project it is, counted from the top. Every one has its own solid in the cave. */
  number: number;
  description: string;
  markdown: string;
}

let articles: Article[] | undefined;

/** Every project with a page, in the order of profile.ts. */
export function allArticles(): Article[] {
  if (articles && process.env.NODE_ENV !== 'development') return articles;
  articles = profile.projects.filter(project => !project.hidden).map((project, number) => {
    const slug = slugOf(project.name), file = `content/projects/${slug}.md`;
    const fail = (why: string): never => {
      throw new Error(`${file}: ${why}`);
    };
    if (!fs.existsSync(path.join(FOLDER, `${slug}.md`))) fail(`this file is missing. It's the page about ${project.name}`);
    const { need, markdown } = readSource(fs.readFileSync(path.join(FOLDER, `${slug}.md`), 'utf8'), fail);
    if (!DIAGRAMS[slug]) fail(`src/projects/diagrams.ts has no diagram called "${slug}"`);
    return { slug, project, number, description: typeset(need('description')), markdown };
  });
  return articles;
}

/** A piece of an article: text, a diagram, or something to play with. */
export type Part = { text: string } | { kind: 'diagram' | 'play'; name: string; caption: string };

/** These stand on a line of their own: ![The caption.](diagram:devstory) or ![The caption.](play:replay) */
const EMBED = /^!\[([^\]\n]+)\]\((diagram|play):([a-z0-9-]+)\)[ \t]*\r?$/m;

export function partsOf(markdown: string): Part[] {
  const parts: Part[] = [], pieces = markdown.split(EMBED);
  for (let i = 0; i < pieces.length; i += 4) {
    if (pieces[i].trim()) parts.push({ text: pieces[i].trim() });
    if (i + 1 < pieces.length) parts.push({ caption: typeset(pieces[i + 1]), kind: pieces[i + 2] as 'diagram' | 'play', name: pieces[i + 3] });
  }
  return parts;
}

/** An article for someone who can't see the pictures: diagrams are spelled out, and what can be played with is left out. */
export const plainText = (markdown: string): string =>
  partsOf(markdown).flatMap(part => {
    if ('text' in part) return part.text;
    return part.kind === 'diagram' ? `Diagram: ${inWords(DIAGRAMS[part.name])}\n\n${part.caption}` : [];
  }).join('\n\n');
