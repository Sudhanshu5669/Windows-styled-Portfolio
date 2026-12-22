import type { Metadata } from 'next';
import Link from 'next/link';
import { allPosts, minutes, postHtml, readableDate } from '@/src/blog/posts';
import { profile } from '@/src/config/profile';
import { absolute, siteUrl } from '@/src/config/site';
import JsonLd from '@/src/site/JsonLd';
import { pageMeta } from '@/src/site/meta';

type Props = { params: Promise<{ slug: string }> };

// Every post is built ahead of time. Any other address is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => allPosts().map(({ slug }) => ({ slug }));

async function find({ params }: Props) {
  const { slug } = await params;
  return allPosts().find(post => post.slug === slug)!;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const post = await find(props);
  return pageMeta({ ...post, path: `/blogs/${post.slug}` });
}

export default async function PostPage(props: Props) {
  const post = await find(props);
  const article = {
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    url: absolute(`/blogs/${post.slug}`),
    author: { '@type': 'Person', name: profile.name, url: siteUrl },
  };

  return (
    <>
      <div className="intro">
        <h1>{post.title}</h1>
        <p className="mt-3 text-[1.375rem] leading-snug text-soft">{post.description}</p>
        <p className="mt-3 text-lg text-soft">
          {profile.name}, <time dateTime={post.date}>{readableDate(post.date)}</time>. {minutes(post)} min read.
        </p>
      </div>

      <div className="body">
        <article className="section prose" dangerouslySetInnerHTML={{ __html: postHtml(post) }} />
        <p className="mt-14"><Link href="/blogs" className="link">All blogs</Link></p>
      </div>

      <JsonLd data={article} />
    </>
  );
}
