import type { Metadata, Viewport } from 'next';
import { profile } from '@/src/config/profile';
import { siteUrl } from '@/src/config/site';
import Html from './Html';

// Two very different sites share this file: the portfolio in (site) and the
// Windows 95 desktop in windows. Keep it to what both need.

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${profile.name}, ${profile.role}`, template: `%s | ${profile.name}` },
  description: profile.intro,
  authors: [{ name: profile.name, url: siteUrl }],
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#101010' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <Html>{children}</Html>;
}
