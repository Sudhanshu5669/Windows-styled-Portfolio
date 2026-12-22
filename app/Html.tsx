import { THEME_SCRIPT } from '@/src/site/theme';

/** The outermost HTML. Shared by the portfolio, its 404 page and the Windows 95 desktop. */
export default function Html({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="text/plain" href="/llms.txt" title="This whole site as plain text, for AI agents" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
