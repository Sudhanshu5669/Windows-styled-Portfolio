'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Engine, Palette } from '../plate/engine';
import type { FigureName, SceneName } from '../plate/figures';
import { CAPTIONS, LOST, SCENES, type Scene } from './scenes';

// The drawing on every page. It lives in the shared layout, so it survives
// navigation and one picture can turn into the next. The text never waits for
// it: the engine is only fetched once the page has settled.
//
// On a wide screen the canvas lies behind the whole page (see site.css). Scroll
// down and the dots leave the drawing for the margins, to make room for the text.

const PHONE = '(max-width: 47.99rem)';
const STILL = '(prefers-reduced-motion: reduce)';
/** With less than this much of the drawing left on screen, the dots go to the margins. */
const ENOUGH = 0.4;

function whenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(run, { timeout: 1500 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(run, 200); // Safari
  return () => clearTimeout(id);
}

/** The drawing uses the page's own colours, from site.css. */
function palette(): Palette {
  const root = document.documentElement, style = getComputedStyle(root);
  const read = (name: string) => {
    const n = parseInt(style.getPropertyValue(name).trim().slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const;
  };
  return { ink: read('--ink'), accent: read('--accent'), dark: root.dataset.theme === 'dark' };
}

/** The box around just the words. An element's own box is as wide as its line could be. */
function wordsIn(element: Element): Range {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range;
}

function draw(engine: Engine | null, { scene, solid, aside }: { scene: Scene; solid: number; aside: boolean }): void {
  // A blog post is for reading, so there the margins stay empty.
  if (aside && !scene.passing) engine?.show('elements');
  else engine?.show(scene.figure, scene.figure === 'cave' ? solid : 0);
}

export default function Plate({ posts }: { posts: Record<string, Scene> }) {
  const path = usePathname();
  const scene = SCENES[path] ?? posts[path] ?? LOST;
  const caption = CAPTIONS[scene.figure];

  const figure = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const afloat = useRef<HTMLAnchorElement>(null);
  const engine = useRef<Engine | null>(null);
  /** What to draw: the page's own scene, or the solids in the margins once it is `aside`. */
  const showing = useRef({ scene, solid: 0, aside: false });
  const [note, setNote] = useState<{ figure: SceneName; text: string }>();

  // Runs before the start-up effect below, so that one knows what to draw.
  useEffect(() => {
    showing.current.scene = scene;
    showing.current.solid = 0;
    draw(engine.current, showing.current);
  }, [scene]);

  useEffect(() => {
    const box = stage.current!;
    const column = figure.current!.parentElement!;
    const root = document.documentElement;
    const stops: (() => void)[] = [];
    let gone = false;

    async function start() {
      const { createEngine, hold, noteFor } = await import('../plate');
      if (gone) return;

      // The engine throws its canvas away when it stops, so it always gets a new one.
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      box.append(canvas);
      const still = matchMedia(STILL);
      const made = createEngine(canvas, {
        stage: box,
        beside: () => getComputedStyle(box).getPropertyValue('--beside') === '1',
        column,
        text: () => [...[...column.querySelectorAll('.intro > *')].map(wordsIn), ...column.querySelectorAll('figcaption > *, .body')],
        dots: matchMedia(PHONE).matches ? 9000 : 16000,
        maxPixelRatio: 2,
        still: still.matches,
        palette: palette(),
        onAnchor(x, y, radius, shown) {
          const link = afloat.current;
          if (!link) return;
          const size = Math.max(48, radius * 2.3);
          link.style.transform = `translate(${x - 32}px, ${y - 32}px) scale(${size / 64})`;
          if (link.dataset.shown !== String(shown)) {
            link.dataset.shown = String(shown);
            link.tabIndex = shown ? 0 : -1;
          }
        },
      });
      if (!made) {
        canvas.remove();
        root.dataset.plate = 'off'; // site.css then gives the text the whole page
        return;
      }
      engine.current = made;
      draw(made, showing.current);

      // Only a canvas behind the whole page has margins to go to.
      const pageWide = () => getComputedStyle(canvas).position === 'fixed';
      let enough = true;
      const settle = () => {
        const aside = !enough && pageWide();
        if (aside === showing.current.aside) return;
        showing.current.aside = aside;
        draw(made, showing.current);
      };
      const sight = new IntersectionObserver(([{ intersectionRatio }]) => {
        enough = intersectionRatio >= ENOUGH;
        settle();
      }, { threshold: ENOUGH });
      sight.observe(box);
      const size = new ResizeObserver(settle); // margins come and go with the size of the window
      size.observe(canvas);

      // On the projects page, pointing at a project (or tabbing to it) holds its solid up.
      const point = (e: Event) => {
        const solid = (e.target as Element).closest?.('[data-solid]')?.getAttribute('data-solid');
        hold(solid ? Number(solid) : -1);
        if (!solid) return;
        showing.current.solid = Number(solid);
        if (!showing.current.aside) draw(made, showing.current);
      };
      document.addEventListener('pointerover', point);
      document.addEventListener('focusin', point);

      const theme = new MutationObserver(() => made.setPalette(palette()));
      theme.observe(root, { attributeFilter: ['data-theme'] });
      const motion = () => made.setStill(still.matches);
      still.addEventListener('change', motion);
      const ticking = setInterval(() => {
        const { figure } = showing.current.scene;
        const text = still.matches ? '' : noteFor(figure, made.time);
        setNote(old => (old?.figure === figure && old.text === text ? old : { figure, text }));
      }, 400);

      // Have the other drawings ready before anyone asks for them.
      const others: FigureName[] = Object.values(SCENES).map(s => s.figure).filter(f => f !== showing.current.scene.figure);
      if (pageWide()) others.unshift('elements');
      let cancel = () => {};
      const next = () => {
        const other = others.shift();
        if (!other) return;
        made.prepare(other);
        cancel = whenIdle(next);
      };
      const soon = setTimeout(next, 2500);

      stops.push(() => {
        clearTimeout(soon);
        cancel();
        clearInterval(ticking);
        sight.disconnect();
        size.disconnect();
        document.removeEventListener('pointerover', point);
        document.removeEventListener('focusin', point);
        theme.disconnect();
        still.removeEventListener('change', motion);
        engine.current = null;
        made.destroy();
        canvas.remove();
      });
    }

    stops.push(whenIdle(() => void start()));
    return () => {
      gone = true;
      stops.forEach(stop => stop());
    };
  }, []);

  // Pages slide in after a click, but not on the first load, where it would only
  // delay the text.
  const first = useRef(path);
  useLayoutEffect(() => {
    if (path !== first.current) document.documentElement.dataset.moved = '';
  }, [path]);

  return (
    <figure className="plate" ref={figure} data-figure={scene.figure} data-passing={scene.passing}>
      <div className="stage" ref={stage}>
        {scene.figure === 'river' && (
          // Not a <Link>: a full page load leaves this site's styles behind.
          <a ref={afloat} href="/windows" className="afloat" tabIndex={-1} aria-label="Something from 1995 is floating past. Climb in." />
        )}
      </div>
      <figcaption key={scene.figure}>
        <span><strong>{caption.title}.</strong> {caption.text}</span>
        <span className="plate-note">{note?.figure === scene.figure ? note.text : ''}</span>
      </figcaption>
    </figure>
  );
}
