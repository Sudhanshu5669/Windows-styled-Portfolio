import Link from 'next/link';
import { profile } from '@/src/config/profile';
import { siteUrl } from '@/src/config/site';
import Days from '@/src/github/Days';
import { lastYear } from '@/src/github/lastYear';
import { allArticles } from '@/src/projects/articles';
import JsonLd from '@/src/site/JsonLd';
import { pageMeta } from '@/src/site/meta';
import { typeset } from '@/src/site/typeset';

export const metadata = pageMeta({ path: '/', description: profile.intro, figure: 'monitor' });

const person = {
  '@type': 'Person',
  name: profile.name,
  url: siteUrl,
  jobTitle: profile.role,
  worksFor: { '@type': 'Organization', name: profile.company },
  alumniOf: profile.education.map(e => ({ '@type': 'CollegeOrUniversity', name: e.school })),
  knowsAbout: profile.skills.flatMap(group => group.items),
  sameAs: [profile.links.github, profile.links.linkedin, profile.links.leetcode],
};

export default async function AboutPage() {
  const [first, ...rest] = profile.about, year = await lastYear();
  return (
    <>
      <div className="intro">
        <h1>
          <span className="hello">Hey, I’m</span>
          {profile.name}.
        </h1>
        <p className="mt-4 text-lead text-soft">{typeset(profile.intro)}</p>
        <div className="mt-6 flex w-fit flex-wrap gap-3">
          <a href={`mailto:${profile.links.email}`} className="button button-solid">Email me</a>
          <a href={profile.links.resume} className="button">Resume</a>
        </div>
      </div>

      <div className="body">
        <section className="section">
          <p>{typeset(first.body)}</p>
        </section>

        <section className="section">
          <h2>Things I’ve built</h2>
          <ul className="mt-4 space-y-4">
            {allArticles().slice(0, 3).map(({ slug, project }) => (
              <li key={slug}>
                <h3><Link href={`/projects/${slug}`} className="link font-semibold">{project.name}</Link></h3>
                <p className="text-soft">{typeset(project.description.split(/(?<=\.) /)[0])}</p>
              </li>
            ))}
          </ul>
          <p className="mt-5"><Link href="/projects" className="link">All projects</Link></p>
        </section>

        <section className="section">
          <h2>What I work with</h2>
          <dl className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-[auto_1fr]">
            {profile.skills.map(group => (
              <div key={group.label} className="sm:col-span-2 sm:grid sm:grid-cols-subgrid">
                <dt className="font-semibold">{group.label}</dt>
                <dd className="text-soft">{group.items.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </section>

        {rest.map(section => (
          <section key={section.body} className="section">
            {section.heading && <h2 className="mb-3">{section.heading}</h2>}
            <p>{typeset(section.body)}</p>
          </section>
        ))}

        {year && (
          <section className="section">
            <h2 className="mb-3">A year on GitHub</h2>
            <Days {...year} />
            <p className="mt-4 text-soft">
              Every dot is a day, and the larger it is, the more I did. <a href={profile.links.github} className="link">See it on GitHub</a>
            </p>
          </section>
        )}
      </div>

      <JsonLd data={person} />
    </>
  );
}
