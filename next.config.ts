import type { NextConfig } from 'next';
import { pages as menu } from './src/config/site';

const pages = menu.map(({ path }) => path);
const post = '/blogs/:slug([^/.]+)', project = '/projects/:slug([^/.]+)';

// AI agents often ask for Markdown and accept HTML as a second choice.
const wantsMarkdown = [{ type: 'header' as const, key: 'accept', value: '.*text/markdown.*' }];

// A typo would go unnoticed, because the drawing would just take the other one.
const wind = process.env.NEXT_PUBLIC_WIND_DIRECTION;
if (wind && wind !== 'left' && wind !== 'right') throw new Error(`NEXT_PUBLIC_WIND_DIRECTION can be left or right, but it is "${wind}"`);

const nextConfig: NextConfig = {
  compiler: {
    styledComponents: true, // only the Windows 95 desktop uses it
  },

  experimental: {
    // Makes app/global-not-found.tsx the 404 page. The usual not-found file would add
    // the 404, its styles and its scripts to every page, the Windows 95 desktop included.
    globalNotFound: true,
  },

  headers: async () => [
    // Every page tells agents about /llms.txt before they have read a byte of HTML.
    ...[...pages, post, project].map(source => ({
      source,
      headers: [
        { key: 'Link', value: '</llms.txt>; rel="alternate"; type="text/plain", </llms.txt>; rel="llms-txt"' },
        { key: 'X-Llms-Txt', value: '/llms.txt' },
      ],
    })),
    // The sculptures. What is in a file can only change together with its name, so nobody has to fetch one twice.
    ...['vishwaroop', 'warriors', 'onward'].map(film => ({ source: `/${film}/:file`, headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] })),
  ],

  rewrites: async () => ({
    beforeFiles: [
      { source: `${post}.md`, destination: '/md/:slug' },
      { source: post, has: wantsMarkdown, destination: '/md/:slug' },
      { source: `${project}.md`, destination: '/md/projects/:slug' },
      { source: project, has: wantsMarkdown, destination: '/md/projects/:slug' },
      ...pages.map(source => ({ source, has: wantsMarkdown, destination: '/md' })),
    ],
    afterFiles: [],
    fallback: [],
  }),
};

export default nextConfig;
