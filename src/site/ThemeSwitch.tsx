'use client';

import { useEffect } from 'react';
import Icon from './Icon';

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
  useEffect(matchToolbar, []); // the visitor may have chosen a theme last time

  return (
    <button type="button" onClick={flip} aria-label="Switch between light and dark" className="theme-switch">
      <Icon name="yin-yang" size={24} />
    </button>
  );
}
