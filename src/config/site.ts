// Where this site lives. Used for absolute links in /llms.txt, the sitemap and
// social previews. Set NEXT_PUBLIC_SITE_URL to override what Vercel provides.
const host =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ??
  'http://localhost:3000';

export const siteUrl = host.replace(/\/+$/, '');

export const absolute = (path: string) => (/^[a-z]+:/i.test(path) ? path : siteUrl + path);

/** The top bar, in order. */
export const pages = [
  { path: '/', label: 'About' },
  { path: '/experience', label: 'Experience' },
  { path: '/projects', label: 'Projects' },
  { path: '/blogs', label: 'Blogs' },
] as const;
