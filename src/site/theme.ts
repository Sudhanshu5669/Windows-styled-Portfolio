// The theme lives on <html data-theme>. This runs in <head>, before anything is
// painted, so there is never a flash of the wrong one. ThemeSwitch changes it.
export const THEME_SCRIPT = `(()=>{let t;try{t=localStorage.getItem('theme')}catch{}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light';document.documentElement.dataset.theme=t})()`;
