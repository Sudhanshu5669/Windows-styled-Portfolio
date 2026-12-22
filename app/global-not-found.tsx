import type { Metadata } from 'next';
import Link from 'next/link';
import { profile } from '@/src/config/profile';
import Shell from '@/src/site/Shell';
import Html from './Html';

// Shown for every address that doesn't exist. Layouts don't apply here, so it brings
// its own. It is plain HTML, so it also works without JavaScript.

export { viewport } from './layout';

export const metadata: Metadata = { title: `Page not found | ${profile.name}` };

export default function NotFound() {
  return (
    <Html>
      <Shell>
        <div className="intro">
          <h1>There’s nothing here.</h1>
          <p className="mt-3 text-[1.375rem] leading-snug text-soft">
            You went looking for a page that doesn’t exist, and now it’s looking at you.
          </p>
          <Link href="/" className="button button-solid mt-6">Back to the start</Link>
        </div>
      </Shell>
    </Html>
  );
}
