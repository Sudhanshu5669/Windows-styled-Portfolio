import { usePathname } from 'next/navigation';

/**
 * Which page this is. Whatever is already in the HTML has to ask this, and not `usePathname`.
 *
 * The front page is put together again every hour, for the year on GitHub. While Vercel does that, it calls the page /index
 * (https://github.com/vercel/next.js/issues/95648). So the page would come with the menu and the drawing of one that doesn't
 * exist, and React would throw all of it away, because in the browser it's / again.
 */
export function usePath(): string {
  const path = usePathname();
  return path === '/index' ? '/' : path;
}
