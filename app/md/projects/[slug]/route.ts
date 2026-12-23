import { articleText } from '@/src/config/agentsText';
import { allArticles } from '@/src/projects/articles';

// Project pages as Markdown, the same way as blog posts (see app/md/[slug]).
export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => allArticles().map(({ slug }) => ({ slug }));

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = allArticles().find(x => x.slug === slug)!;
  return new Response(articleText(article), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
