import type { Metadata } from 'next';
import Link from 'next/link';
import { minutesOf, toHtml } from '@/src/blog/markdown';
import { profile } from '@/src/config/profile';
import { absolute, siteUrl } from '@/src/config/site';
import { allArticles, partsOf } from '@/src/projects/articles';
import Diagram from '@/src/projects/Diagram';
import Play from '@/src/projects/plays';
import JsonLd from '@/src/site/JsonLd';
import { pageMeta } from '@/src/site/meta';

type Props = { params: Promise<{ slug: string }> };

// Every page is built ahead of time. Any other address is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => allArticles().map(({ slug }) => ({ slug }));

async function find({ params }: Props) {
  const { slug } = await params;
  return allArticles().find(article => article.slug === slug)!;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, project, description } = await find(props);
  return pageMeta({ path: `/projects/${slug}`, title: project.name, description, figure: 'cave', asMarkdown: true });
}

export default async function ProjectPage(props: Props) {
  const { slug, project, description, markdown } = await find(props), { url, type, for: company } = project;
  const all = allArticles(), next = all[(all.findIndex(article => article.slug === slug) + 1) % all.length];
  const article = {
    '@type': 'TechArticle',
    headline: project.name,
    description,
    url: absolute(`/projects/${slug}`),
    author: { '@type': 'Person', name: profile.name, url: siteUrl },
  };

  return (
    <>
      <div className="intro">
        <h1>{project.name}</h1>
        <p className="mt-3 text-lead text-soft">{description}</p>
        <p className="mt-3 text-small text-soft">
          {type}{company && ` for ${company}`}. {minutesOf(markdown)} min read.{' '}
          {url && <a href={url} className="link">{url.includes('//github.com/') ? 'Code on GitHub' : 'Try it'}</a>}
        </p>
      </div>

      <div className="body">
        <article className="section story">
          {partsOf(markdown).map((part, i) => {
            if ('text' in part) return <div key={i} className="prose" dangerouslySetInnerHTML={{ __html: toHtml(part.text) }} />;
            const { kind, name, caption } = part;
            return kind === 'diagram' ? <Diagram key={i} name={name} caption={caption} /> : <Play key={i} name={name} caption={caption} />;
          })}
        </article>
        <p className="mt-14 flex flex-wrap justify-between gap-x-6">
          <Link href="/projects" className="link">All projects</Link>
          <span>Next: <Link href={`/projects/${next.slug}`} className="link">{next.project.name}</Link></span>
        </p>
      </div>

      <JsonLd data={article} />
    </>
  );
}
