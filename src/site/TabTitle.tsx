'use client';

import { useEffect } from 'react';

/** "To be is to be perceived," said Berkeley. So what is a tab nobody is looking at? */
export default function TabTitle({ name }: { name: string }) {
  useEffect(() => {
    let seen = '';
    const look = () => {
      if (document.hidden) {
        seen = document.title;
        document.title = `${name} (unperceived)`;
      } else if (seen) {
        document.title = seen;
        seen = '';
      }
    };
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, [name]);
  return null;
}
