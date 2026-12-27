import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import Shell from '../src/site/Shell';
import { setTheme, THEME_SCRIPT } from '../src/site/theme';

const next = vi.hoisted(() => ({ path: '' }));
vi.mock('next/navigation', () => ({ usePathname: () => next.path }));
vi.mock('next/font/google', () => ({ Jaini: () => ({}), Mukta: () => ({}) })); // they only exist in a build

/** Everything around a page, the way the server puts it together when Next.js says that this is the path. */
function around(path: string): string {
  next.path = path;
  return renderToStaticMarkup(createElement(Shell, null, 'Hello'));
}

// Vercel calls it that when the page is put together again, an hour after a push. Nowhere else can you see what that breaks.
test('the front page is still the front page when it is called /index', () => {
  const front = around('/');
  expect(front).toMatch(/<a aria-current="page"[^>]*href="\/">/);
  expect(front).toContain('data-figure="monitor"');
  expect(around('/index')).toBe(front);
  expect(around('/nowhere')).not.toBe(front);
});

// React uses it as a function. In the head of the page it's a script, and has to do without everything around it.
describe.each([
  ['React', setTheme],
  ['the script in the head', () => (0, eval)(THEME_SCRIPT)],
])('the theme that %s puts on', (_, run) => {
  afterEach(() => vi.unstubAllGlobals());

  function themeFor(chosen: () => string | null, dark: boolean): string | undefined {
    const html = { dataset: {} as DOMStringMap };
    vi.stubGlobal('document', { documentElement: html });
    vi.stubGlobal('localStorage', { getItem: chosen });
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-color-scheme: dark)' && dark }));
    run();
    return html.dataset.theme;
  }

  test.each(['light', 'dark'])('is %s if that is what the visitor chose last time', chosen => {
    expect([true, false].map(dark => themeFor(() => chosen, dark))).toEqual([chosen, chosen]);
  });

  test.each([
    ['somebody new', () => null],
    ['somebody whose choice makes no sense', () => 'purple'],
    ['somebody in a private window', () => { throw new Error('Access is denied'); }],
  ])('is the one of the system for %s', (_, chosen) => {
    expect([true, false].map(dark => themeFor(chosen, dark))).toEqual(['dark', 'light']);
  });
});
