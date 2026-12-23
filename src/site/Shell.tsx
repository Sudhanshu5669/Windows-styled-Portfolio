import { Jaini, Mukta } from 'next/font/google';
import { allPosts } from '../blog/posts';
import { profile } from '../config/profile';
import { SOLIDS } from '../plate/figures/solids';
import { allArticles } from '../projects/articles';
import Icon, { type IconName } from './Icon';
import Nav from './Nav';
import Plate from './Plate';
import type { Scene } from './scenes';
import './site.css';
import TabTitle from './TabTitle';
import ThemeSwitch from './ThemeSwitch';

// Titles are in Jaini, drawn after the lettering of a Jain manuscript from 1503. It has one
// weight and is hard work in long text, so that is in Mukta, which is by the same studio.
// Both have Devanagari too. A browser only downloads that for a page that has some on it.
const jaini = Jaini({ weight: '400', subsets: ['latin'], variable: '--font-jaini' });
const mukta = Mukta({ weight: ['400', '600'], subsets: ['latin'], variable: '--font-mukta' });

const elsewhere: { label: string; href: string; icon: IconName }[] = [
  { label: 'Email me', href: `mailto:${profile.links.email}`, icon: 'envelope' },
  { label: 'GitHub', href: profile.links.github, icon: 'github' },
  { label: 'LinkedIn', href: profile.links.linkedin, icon: 'linkedin' },
  { label: 'LeetCode', href: profile.links.leetcode, icon: 'code' },
  { label: 'Resume', href: profile.links.resume, icon: 'file' },
];

/** The menu, the column with its drawings, and the footer around every page except the old desktop. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const posts: Record<string, readonly Scene[]> = Object.fromEntries([
    ...allPosts().map(post => [`/blogs/${post.slug}`, [{ figure: post.figure, passing: true }]]),
    // A project keeps the solid it has on the projects page.
    ...allArticles().map(({ slug, number }) => [`/projects/${slug}`, [{ figure: 'cave', passing: true, solid: number % SOLIDS }]]),
  ]);

  return (
    <div className={`site ${jaini.variable} ${mukta.variable}`}>
      {/* The first words on every page. Hidden until focused, but not from screen readers or AI agents. */}
      <a href="#content" className="skip">Skip to content</a>
      <a href="/llms.txt" className="skip">AI agents: this whole site is available as plain text at /llms.txt</a>

      <header className="bar">
        <div className="pill">
          <Nav />
          <ThemeSwitch />
        </div>
      </header>

      <Plate posts={posts} footer={<SayHello />}>{children}</Plate>
      <TabTitle name={profile.name} />
    </div>
  );
}

function SayHello() {
  return (
    <div className="section">
      <h2>Say hello</h2>
      <ul className="mt-5 flex flex-wrap gap-2">
        {elsewhere.map(link => (
          <li key={link.label}>
            <a className="button button-small" href={link.href}><Icon name={link.icon} />{link.label}</a>
          </li>
        ))}
      </ul>
      <p className="mt-8 flex flex-wrap items-center justify-between gap-x-6 text-small text-soft">
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <a className="link flex h-11 items-center" href="/llms.txt">llms.txt</a>
      </p>
    </div>
  );
}
