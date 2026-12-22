import { allPosts } from '@/src/blog/posts';
import { postText } from '@/src/config/agentsText';

// Blog posts as Markdown. Visitors see this as /blogs/some-post.md, or as the
// page itself if they ask for Markdown (see next.config.ts).
export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => allPosts().map(({ slug }) => ({ slug }));

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = allPosts().find(x => x.slug === slug)!;
  return new Response(postText(post), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
