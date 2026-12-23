import type { MetadataRoute } from 'next';
import { allPosts } from '@/src/blog/posts';
import { profile } from '@/src/config/profile';
import { absolute, pages } from '@/src/config/site';
import { allArticles } from '@/src/projects/articles';

// One page is missing on purpose. It is meant to be found, not listed.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...pages.map(({ path }) => ({ url: absolute(path), lastModified: profile.lastUpdated })),
    ...allArticles().map(({ slug }) => ({ url: absolute(`/projects/${slug}`), lastModified: profile.lastUpdated })),
    ...allPosts().map(post => ({ url: absolute(`/blogs/${post.slug}`), lastModified: post.date })),
  ];
}
