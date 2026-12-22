import type { Metadata } from 'next';
import StyleRegistry from '@/src/Components/Desktop/StyleRegistry';
import { profile } from '@/src/config/profile';
import './windows.css';

// The previous portfolio, kept running as an easter egg. Nothing links here
// openly: it is found from the river on the blog, or a phrase in one post.
export const metadata: Metadata = {
  title: `${profile.name} 95`,
  description: 'An older portfolio, still running.',
  robots: { index: false, follow: false },
};

export default function WindowsLayout({ children }: { children: React.ReactNode }) {
  return <StyleRegistry>{children}</StyleRegistry>;
}
