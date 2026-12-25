import { describe, expect, test } from 'vitest';
import { allPosts, parsePost, postHtml, readableDate } from '../src/blog/posts';
import { typeset } from '../src/site/typeset';

const file = (changes: Record<string, string | undefined> = {}, body = 'Hello.') => {
  const settings = { title: 'A title', date: '2026-01-31', description: 'About something', ...changes };
  const lines = Object.entries(settings).filter(([, value]) => value !== undefined).map(([name, value]) => `${name}: ${value}`);
  return `---\n${lines.join('\n')}\n---\n\n${body}\n`;
};

describe('reading a post', () => {
  test('takes the settings from the top of the file', () => {
    expect(parsePost('my-post', file({ figure: 'cave', draft: 'true' }))).toEqual({
      slug: 'my-post', title: 'A title', description: 'About something', date: '2026-01-31',
      figure: 'cave', draft: true, markdown: 'Hello.',
    });
  });

  test('has sensible defaults', () => {
    expect(parsePost('my-post', file())).toMatchObject({ figure: 'river', draft: false });
  });

  test('copes with quotes, colons and Windows line endings', () => {
    const post = parsePost('my-post', file({ title: '"Plato: the cave"' }).replaceAll('\n', '\r\n'));
    expect(post.title).toBe('Plato: the cave');
    expect(post.markdown).toBe('Hello.');
  });

  test.each([
    ['my-post', file({ title: undefined }), '"title" is missing'],
    ['my-post', file({ date: '2026-02-30' }), 'not a real date'],
    ['my-post', file({ date: '31 January 2026' }), 'not a real date'],
    ['my-post', file({ figure: 'dog' }), 'should be one of monitor, krishna, ship, banyan, cave, river, vishwaroop, abyss'],
    ['my-post', 'Just some text', 'block of settings'],
    ['My Post', file(), 'lowercase words joined by hyphens'],
  ])('explains what is wrong with %s', (slug, source, message) => {
    expect(() => parsePost(slug, source)).toThrow(message);
    expect(() => parsePost(slug, source)).toThrow(`content/blog/${slug}.md`);
  });
});

test('published posts are newest first, without drafts', () => {
  const posts = allPosts();
  expect(posts.some(post => post.draft)).toBe(false);
  expect(posts.map(post => post.date)).toEqual(posts.map(post => post.date).sort().reverse());
});

test('text gets curly quotes, code keeps straight ones', () => {
  const html = postHtml(parsePost('my-post', file({}, `It's "fine", *isn't it*?\n\n\`it's\`\n\n\`\`\`js\nconst a = 'b';\n\`\`\``)));
  expect(html).toContain('It’s “fine”, <em>isn’t it</em>?');
  expect(html).toContain('<code>it&#39;s</code>');
  expect(html).toContain('const a = &#39;b&#39;;');
});

test('quotes curl the right way', () => {
  expect(typeset(`"I'm in 'the 90s'," said Theseus' father. It was the '90s.`))
    .toBe('“I’m in ‘the 90s’,” said Theseus’ father. It was the ’90s.');
});

test('dates do not depend on where the site is built', () => {
  expect(readableDate('2026-12-22')).toBe('22 December 2026');
});
