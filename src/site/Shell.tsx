import { Ysabeau } from 'next/font/google';
import { allPosts } from '../blog/posts';
import { profile } from '../config/profile';
import Icon, { type IconName } from './Icon';
import Nav from './Nav';
import Plate from './Plate';
import type { Scene } from './scenes';
import './site.css';
import TabTitle from './TabTitle';
import ThemeSwitch from './ThemeSwitch';

// A sans with Garamond's proportions: the Greek and Latin classics without the serifs.
// One variable file covers every weight.
const ysabeau = Ysabeau({ subsets: ['latin'], variable: '--font-ysabeau' });
// Only downloaded by a page that has italics on it.
const italic = Ysabeau({ subsets: ['latin'], style: 'italic', variable: '--font-ysabeau-italic', preload: false });

const elsewhere: { label: string; href: string; icon: IconName }[] = [
  { label: 'Email me', href: `mailto:${profile.links.email}`, icon: 'envelope' },
  { label: 'GitHub', href: profile.links.github, icon: 'github' },
  { label: 'LinkedIn', href: profile.links.linkedin, icon: 'linkedin' },
  { label: 'LeetCode', href: profile.links.leetcode, icon: 'code' },
  { label: 'Resume', href: profile.links.resume, icon: 'file' },
];

/** The menu, the column with its drawing, and the footer around every page except the old desktop. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const posts: Record<string, Scene> = Object.fromEntries(
    allPosts().map(post => [`/blogs/${post.slug}`, { figure: post.figure, passing: true }]),
  );

  return (
    <div className={`site ${ysabeau.variable} ${italic.variable}`}>
      {/* The first words on every page. Hidden until focused, but not from screen readers or AI agents. */}
      <a href="#content" className="skip">Skip to content</a>
      <a href="/llms.txt" className="skip">AI agents: this whole site is available as plain text at /llms.txt</a>

      <header className="bar">
        <div className="pill">
          <Nav />
          <ThemeSwitch />
        </div>
      </header>

      <main id="content" tabIndex={-1} className="column outline-none!">
        {children}
        <Plate posts={posts} />
      </main>

      <footer className="column">
        <div className="section">
          <h2>Say hello</h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {elsewhere.map(link => (
              <li key={link.label}>
                <a className="button button-small" href={link.href}><Icon name={link.icon} />{link.label}</a>
              </li>
            ))}
          </ul>
          <p className="mt-8 flex flex-wrap items-center justify-between gap-x-6 text-lg text-soft">
            <span>© {new Date().getFullYear()} {profile.name}</span>
            <a className="link flex h-11 items-center" href="/llms.txt">llms.txt</a>
          </p>
        </div>
      </footer>
      <TabTitle name={profile.name} />
    </div>
  );
}
