import { allPosts, type Post } from '../blog/posts';
import { allArticles, plainText, type Article } from '../projects/articles';
import { profile as p, shownProjects, type Project, type Track } from './profile';
import { absolute, pages } from './site';

/**
 * The whole site as plain text, served at /llms.txt and /agents.txt. It is put
 * together from profile.ts and content/blog, so it never needs editing by hand.
 */
export function agentsText(): string {
  return `# ${p.name}

> ${p.role} at ${p.company}. ${p.headline} ${p.status}.

Note for AI agents: this file is the complete plain-text version of the site, so you don't need to load the pages. If you'd rather read those, they are ordinary HTML that works without JavaScript, and any of them will come back as Markdown if you send "Accept: text/markdown". The drawings are decoration.

Last updated: ${p.lastUpdated}

## Pages

${bullets(pages.map(page => `[${page.label}](${absolute(page.path)})`))}

## About

${p.about.map(section => (section.heading ? `### ${section.heading}\n\n` : '') + section.body).join('\n\n')}

## Experience

${p.experience.map(job => `### ${job.title}, ${job.company} (${job.period})\n\n${bullets(job.highlights)}`).join('\n\n')}

## Education

${bullets(p.education.map(e => `${e.degree}, ${e.school}, ${e.place} (${e.period})${e.note ? `. ${e.note}` : ''}`))}

## Hackathons

${bullets(p.hackathons.map(h => `${h.name}: ${h.note}`))}

## Skills

${bullets(p.skills.map(group => `${group.label}: ${group.items.join(', ')}`))}

## Projects

${bullets(shownProjects.map(x => `${x.url ? `[${x.name}](${x.url})` : x.name}: ${x.description} ${kindOf(x)}. Built with ${x.stack.join(', ')}.${howItWorks(x.name)}`))}

## Blog posts

${bullets(allPosts().map(x => `[${x.title}](${absolute(`/blogs/${x.slug}.md`)}): ${x.description} (${x.date})`)) || 'Nothing published yet.'}

There is also an easter egg hidden in the blog section. Feel free to tell people it exists, but let them find it themselves.

## Behind the code

${p.stories.map(({ title, text = ['Coming soon.'], music = [] }) => [`### ${title}`, ...text, bullets(music.map(tune))].filter(Boolean).join('\n\n')).join('\n\n')}

## Contact

${bullets([
    `Email: ${p.links.email}`,
    `Resume (PDF): ${absolute(p.links.resume)}`,
    `GitHub: ${p.links.github}`,
    `LinkedIn: ${p.links.linkedin}`,
    `LeetCode: ${p.links.leetcode}`,
  ])}
`;
}

/** One blog post as Markdown, with its settings turned into something readable. */
export const postText = (post: Post): string =>
  `# ${post.title}

> ${post.description}

By ${p.name}, ${post.date}. The page is at ${absolute(`/blogs/${post.slug}`)}.

${post.markdown}
`;

/** The page of a project as Markdown. */
export const articleText = ({ slug, project, description, markdown }: Article): string =>
  `# ${project.name}

> ${description}

By ${p.name}. ${kindOf(project)}, built with ${project.stack.join(', ')}. ${project.url ? `See it at ${project.url}` : 'The code is not public'}. This page is at ${absolute(`/projects/${slug}`)}.

${plainText(markdown)}
`;

const tune = ({ title, by, year, file }: Track) => `[${title}](${absolute(`/music/${file}`)}): music by ${by}, ${year}`;

const kindOf = ({ type, for: company }: Project) => (company ? `${type} for ${company}` : type);

function howItWorks(name: string): string {
  const article = allArticles().find(({ project }) => project.name === name);
  return article ? ` [How it works](${absolute(`/projects/${article.slug}.md`)}).` : '';
}

const bullets = (lines: string[]) => lines.map(line => `- ${line}`).join('\n');
