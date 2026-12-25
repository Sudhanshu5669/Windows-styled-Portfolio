'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { pages } from '../config/site';

export default function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      {pages.map(page => {
        const here = path === page.path ? 'page' : path.startsWith(`${page.path}/`) ? 'true' : undefined;
        return (
          <Link key={page.path} href={page.path} aria-current={here} className="nav-link">
            <span className={page.short && 'max-md:sr-only'}>{page.label}</span>
            {page.short && <span className="md:hidden" aria-hidden="true">{page.short}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
