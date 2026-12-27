'use client';

import { useEffect, useLayoutEffect } from 'react';
import Icon from './Icon';
import { setTheme } from './theme';

/** Keeps the browser's own toolbar the same colour as the page. */
function matchToolbar() {
  const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', paper));
}

function flip() {
  const root = document.documentElement;
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem('theme', next);
  } catch {
    // Private browsing: it still works, it just won't be remembered.
  }
  matchToolbar();
}

export default function ThemeSwitch() {
  // When the page isn't what React expects, it starts all over, and takes everything off <html> that it doesn't know about.
  // Without a theme, site.css would think that there is no JavaScript, and hide the drawings until somebody reloads the page.
  useLayoutEffect(setTheme, []);
  useEffect(matchToolbar, []); // the visitor may have chosen a theme last time

  return (
    <button type="button" onClick={flip} aria-label="Switch between light and dark" className="theme-switch">
      <Icon name="yin-yang" size={24} />
    </button>
  );
}
