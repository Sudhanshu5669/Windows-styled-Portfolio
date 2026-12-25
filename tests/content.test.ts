import fs from 'node:fs';
import zlib from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { allPosts } from '../src/blog/posts';
import { agentsText, postText } from '../src/config/agentsText';
import { profile, shownProjects } from '../src/config/profile';
import { pages } from '../src/config/site';
import type { SceneName } from '../src/plate/figures';
import { allArticles, hiddenArticles } from '../src/projects/articles';
import { CAPTIONS } from '../src/site/scenes';

const inPublic = (path: string) => fs.existsSync(`public${path}`);

/** Everything a PDF from LaTeX says, without the spaces. */
function wordsIn(path: string): string {
  const streams = fs.readFileSync(path, 'latin1').matchAll(/stream\r?\n([^]*?)\r?\nendstream/g);
  return [...streams].map(([, stream]) => {
    try {
      const page = zlib.inflateSync(Buffer.from(stream, 'latin1')).toString('latin1');
      // A line of text is a list of pieces and the gaps between them: [(Pune,)-333(Maharash)28(tra)]TJ
      return page.includes(']TJ') ? [...page.matchAll(/\(((?:\\.|[^\\()])*)\)/g)].map(([, piece]) => piece).join('') : '';
    } catch {
      return ''; // not a page
    }
  }).join('');
}

describe('links to our own pages and files work', () => {
  // Pages about hidden projects aren't among them, or nobody could hide one without leaving a dead link somewhere.
  const known = new Set<string>([
    ...pages.map(page => page.path), ...allPosts().map(post => `/blogs/${post.slug}`), ...allArticles().map(({ slug }) => `/projects/${slug}`),
    '/windows', '/llms.txt',
  ]);

  test('the resume is there', () => {
    expect(inPublic(profile.links.resume)).toBe(true);
  });

  // Everyone can read it, so it has to be a copy without one.
  test('the resume has no phone number on it', () => {
    const words = wordsIn(`public${profile.links.resume}`);
    expect(words, 'this test can only read a PDF from LaTeX').toContain(profile.firstName);
    expect(words).not.toMatch(/(\d-?){10}/);
  });

  test.each([...allPosts(), ...allArticles()].map(page => [page.slug, page]))('in %s', (_, post) => {
    const links = [...post.markdown.matchAll(/\]\((\/[^)\s#]*)/g)].map(match => match[1]);
    expect(links.filter(link => !known.has(link) && !inPublic(link))).toEqual([]);
  });
});

test.each(Object.keys(CAPTIONS) as SceneName[])('%s has a link preview of the right size', figure => {
  const png = fs.readFileSync(`public/og/${figure}.png`);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

describe('/llms.txt', () => {
  const text = agentsText();

  test('has everything in it', () => {
    const expected = [
      profile.name, profile.role, profile.company, profile.links.email,
      ...profile.about.map(section => section.body),
      ...profile.experience.flatMap(job => [job.title, job.period, ...job.highlights]),
      ...profile.education.flatMap(study => [study.degree, study.school]),
      ...profile.hackathons.map(event => event.name),
      ...profile.skills.flatMap(group => group.items),
      ...shownProjects.flatMap(project => [project.name, project.url ?? project.name]),
      ...allPosts().map(post => post.title),
      ...profile.stories.flatMap(({ title, text = [], music = [] }) => [title, ...text, ...music.flatMap(track => [track.title, track.file])]),
    ];
    expect(expected.filter(item => !text.includes(item))).toEqual([]);
  });

  test('has nothing broken in it', () => {
    expect(text).not.toMatch(/undefined|NaN|\[object/);
  });

  test('says nothing about hidden projects', () => {
    const hidden = profile.projects.filter(project => project.hidden);
    const secrets = [...hidden.map(project => project.description), ...hiddenArticles().flatMap(({ slug, description }) => [`/projects/${slug}`, description])];
    expect(secrets.filter(secret => text.includes(secret))).toEqual([]);
  });

  test('keeps the easter egg a secret', () => {
    expect(text).not.toContain('/windows');
  });

  test('posts come with their own text', () => {
    for (const post of allPosts()) expect(postText(post)).toContain(post.markdown);
  });
});
