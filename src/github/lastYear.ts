import { unstable_cache } from 'next/cache';
import { profile } from '../config/profile';
import { readCalendar } from './read';

/** In seconds. Whoever comes after that still gets the page as it is, and meanwhile it's put together again for the next one. */
const HOUR = 3600;

// This outlives a new version of the site. So if Calendar ever changes, it needs another name.
const calendar = unstable_cache(async () => {
  const answer = await fetch(`https://github.com/users/${profile.links.githubUsername}/contributions`, { signal: AbortSignal.timeout(10_000) });
  if (!answer.ok) throw new Error(`GitHub answers with ${answer.status}`);
  return readCalendar(await answer.text());
}, ['a year on GitHub'], { revalidate: HOUR });

/**
 * What you did on GitHub in the last year. If GitHub can't be reached, it's what GitHub said the last time. There is only
 * nothing if it has never said anything, and then the page does without it and asks again in an hour.
 */
export async function lastYear() {
  try {
    return await calendar();
  } catch (error) {
    console.warn('The page about you does without your year on GitHub for now.', error);
  }
}
