import fs from 'node:fs';
import { describe, expect, test } from 'vitest';

const css = fs.readFileSync('src/site/site.css', 'utf8');

/** The --names set by the rule that starts with `selector`. */
function colours(selector: string): Record<string, string> {
  const from = css.indexOf(`${selector} {`);
  if (from < 0) throw new Error(`site.css has no rule for ${selector}`);
  const rule = css.slice(from, css.indexOf('}', from));
  return Object.fromEntries([...rule.matchAll(/--([a-z]+): ([^;]+);/g)].map(match => [match[1], match[2]]));
}

const themes = { light: colours(':root'), dark: colours(':root[data-theme="dark"]') };

/** WCAG 2 contrast between two colours, from 1 to 21. */
function contrast(a: string, b: string): number {
  const [hi, lo] = [a, b].map(hex => {
    const [r, g, blue] = [1, 3, 5].map(i => {
      const x = parseInt(hex.slice(i, i + 2), 16) / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  }).sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each(Object.entries(themes))('%s theme', (_, theme) => {
  test('uses six-digit hex, the only kind the drawing understands', () => {
    expect(Object.keys(theme).sort()).toEqual(['accent', 'ink', 'paper', 'rule', 'soft']);
    for (const value of Object.values(theme)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
  });

  // 4.5 is the minimum for text (WCAG AA), 7 is the stricter level (AAA).
  test.each([['ink', 7], ['soft', 4.5], ['accent', 4.5]])('%s can be read', (name, least) => {
    expect(contrast(theme[name], theme.paper)).toBeGreaterThanOrEqual(least);
  });
});

test('visitors without JavaScript get the same dark colours', () => {
  expect(colours(':root:not([data-theme])')).toEqual(themes.dark);
});

test('dark is for screens only, so that printed text is dark on white', () => {
  for (const selector of [':root[data-theme="dark"] {', ':root:not([data-theme]) {']) {
    const before = css.slice(0, css.indexOf(selector));
    expect(before.slice(before.lastIndexOf('@media'))).toMatch(/^@media screen\b/);
  }
});

test('the browser toolbar matches the page', () => {
  const layout = fs.readFileSync('app/layout.tsx', 'utf8');
  expect(layout).toContain(`(prefers-color-scheme: light)', color: '${themes.light.paper}'`);
  expect(layout).toContain(`(prefers-color-scheme: dark)', color: '${themes.dark.paper}'`);
});
