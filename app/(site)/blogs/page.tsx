import Link from 'next/link';
import { allPosts, minutes, readableDate } from '@/src/blog/posts';
import { profile } from '@/src/config/profile';
import { pageMeta } from '@/src/site/meta';

export const metadata = pageMeta({
  path: '/blogs',
  title: 'Blogs',
  description: `Writing by ${profile.name} on building things and the ideas behind them.`,
  figure: 'river',
});

export default function BlogsPage() {
  const posts = allPosts();
  return (
    <>
      <div className="intro">
        <h1>Blogs</h1>
        <p className="mt-3 text-[1.375rem] leading-snug text-soft">
          Notes on the things I build and the ideas that got me there.
        </p>
      </div>

      <div className="body">
        <div className="section space-y-9">
          {posts.length === 0 && <p>Nothing published yet.</p>}
          {posts.map(post => (
            <article key={post.slug}>
              <p className="flex justify-between gap-6 text-lg text-soft">
                <time dateTime={post.date}>{readableDate(post.date)}{post.draft && ', draft'}</time>
                <span>{minutes(post)} min read</span>
              </p>
              <h2 className="mt-1"><Link href={`/blogs/${post.slug}`} className="link">{post.title}</Link></h2>
              <p className="mt-2">{post.description}</p>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}
