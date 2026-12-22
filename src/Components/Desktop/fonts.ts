import { Special_Elite, VT323 } from 'next/font/google';

// Neither is downloaded until a window that uses it is open.

const vt323 = VT323({
  weight: '400',
  subsets: ['latin'],
  preload: false,
  adjustFontFallback: false,
  fallback: ['Courier New', 'monospace'],
});

const specialElite = Special_Elite({
  weight: '400',
  subsets: ['latin'],
  preload: false,
  adjustFontFallback: false,
  fallback: ['Courier New', 'monospace'],
});

/** The MS-DOS prompt. */
export const terminalFont = vt323.style.fontFamily;

/** readme.txt in Notepad. */
export const typewriterFont = specialElite.style.fontFamily;
