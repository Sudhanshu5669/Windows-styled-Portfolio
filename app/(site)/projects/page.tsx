import { profile } from '@/src/config/profile';
import { SOLIDS } from '@/src/plate/figures/solids';
import Icon from '@/src/site/Icon';
import { pageMeta } from '@/src/site/meta';
import { typeset } from '@/src/site/typeset';

export const metadata = pageMeta({
  path: '/projects',
  title: 'Projects',
  description: `Things ${profile.name} has built, with links to the live versions and the code.`,
  figure: 'cave',
});

export default function ProjectsPage() {
  return (
    <>
      <div className="intro">
        <h1>Projects</h1>
        <p className="mt-3 text-lead text-soft">
          Things I’ve built, from a chatbot that reads your PDFs to a chat app that never leaves the terminal.
        </p>
      </div>

      <div className="body">
        <div className="section grid gap-4 sm:grid-cols-2">
          {profile.projects.filter(project => !project.hidden).map((project, i) => (
            // Plate listens for data-solid: each project is a different solid in the drawing.
            // There are only five of those, so after that they start again.
            <article key={project.name} data-solid={i % SOLIDS} className="card">
              <h2>
                <a href={project.url} className="card-link">{project.name}<Icon name="arrow-up-right" /></a>
              </h2>
              <p className="mt-2">{typeset(project.description)}</p>
              <p className="mt-auto pt-4 text-small text-soft">{project.type}. {project.stack.join(', ')}.</p>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}
