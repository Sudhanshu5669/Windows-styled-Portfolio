// The theme lives on <html data-theme>. ThemeSwitch changes it.

/**
 * Puts on the theme that the visitor chose last time, or else the one their system asks for. This is also a script of its own
 * (see below), so it can't use anything from outside.
 */
export function setTheme(): void {
  let theme: string | null = null;
  try {
    theme = localStorage.getItem('theme');
  } catch {
    // Private browsing: there is no last time.
  }
  if (theme !== 'light' && theme !== 'dark') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
}

/** Runs in <head>, before anything is painted, so there is never a flash of the wrong theme. */
export const THEME_SCRIPT = `(${setTheme})()`;
