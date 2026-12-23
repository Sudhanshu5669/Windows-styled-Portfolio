import Link from 'next/link';
import { profile } from '@/src/config/profile';
import { SOLIDS } from '@/src/plate/figures/solids';
import { allArticles, type Article } from '@/src/projects/articles';
import { Thumbnail } from '@/src/projects/Diagram';
import { pageMeta } from '@/src/site/meta';
import { typeset } from '@/src/site/typeset';

export const metadata = pageMeta({
  path: '/projects',
  title: 'Projects',
  description: `Things ${profile.name} has built, and how they work.`,
  figure: 'cave',
});

export default function ProjectsPage() {
  const articles = allArticles(), companies = new Set(articles.flatMap(({ project }) => project.for ?? []));
  return (
    <>
      <div className="intro">
        <h1>Projects</h1>
        <p className="mt-3 text-lead text-soft">
          Things I’ve built, from a backend for claims to a chat app that never leaves the terminal.
        </p>
      </div>

      <div className="body">
        {[...companies].map(company => (
          <Group key={company} title={`For ${company}`} of={articles.filter(({ project }) => project.for === company)} />
        ))}
        <Group title="Personal" of={articles.filter(({ project }) => !project.for)} />
      </div>
    </>
  );
}

function Group({ title, of }: { title: string; of: Article[] }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      <ul className="rows">
        {of.map(({ slug, project, number }) => (
          // Plate listens for data-solid: each project is a different solid in the drawing.
          // There are only five of those, so after that they start again.
          <li key={slug} data-solid={number % SOLIDS} className="row">
            <Thumbnail name={slug} />
            <div>
              <h3><Link href={`/projects/${slug}`} className="row-link">{project.name}</Link></h3>
              <p>{typeset(project.description.split(/(?<=\.) /)[0])}</p>
              <p className="row-stack">{project.type}. {project.stack.join(', ')}.</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
