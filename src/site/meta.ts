import type { Metadata } from 'next';
import { profile } from '../config/profile';
import type { SceneName } from '../plate/figures';
import { CAPTIONS } from './scenes';

interface Page {
  path: string;
  /** Left out on the front page, which uses your name and role. */
  title?: string;
  description: string;
  /** The link preview shows the same drawing as the page. */
  figure: SceneName;
  /** Only for blog posts. */
  date?: string;
  /** True when the page also exists as Markdown, at the same address with .md on the end. */
  asMarkdown?: boolean;
}

/**
 * What search engines and link previews are told about a page. Next replaces
 * nested metadata instead of merging it, so every page gets the full set here.
 */
export function pageMeta({ path, title, description, figure, date, asMarkdown = Boolean(date) }: Page): Metadata {
  const shared = {
    title: title ?? `${profile.name}, ${profile.role}`,
    description,
    url: path,
    siteName: profile.name,
    locale: 'en_IN',
    images: [{ url: `/og/${figure}.png`, width: 1200, height: 630, alt: CAPTIONS[figure].title }],
  };
  return {
    title: title ?? { absolute: shared.title },
    description,
    alternates: { canonical: path, ...(asMarkdown && { types: { 'text/markdown': `${path}.md` } }) },
    openGraph: date
      ? { ...shared, type: 'article', publishedTime: date, authors: [profile.name] }
      : { ...shared, type: 'website' },
    twitter: { card: 'summary_large_image' },
  };
}
