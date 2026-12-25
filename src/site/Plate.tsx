'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Engine, Palette } from '../plate/engine';
import type { FigureName, SceneName } from '../plate/figures';
import { CAPTIONS, LOST, marginOf, SCENES, type Scene } from './scenes';

// The drawings on every page. They live in the shared layout, so they survive
// navigation and one picture can turn into the next. The text never waits for
// them: the engine is only fetched once the page has settled.
//
// However many drawings a page has, there is one canvas, and the dots go to the drawing that is
// in sight. On a wide screen the canvas lies behind the whole page (see site.css). While no
// drawing is in sight, the dots stand in the margins there and leave the middle to the text.

const PHONE = '(max-width: 47.99rem)';
const STILL = '(prefers-reduced-motion: reduce)';
/** With less than this much of a drawing on screen, the dots go to the margins. In the cave there has to be room for a shape. */
const enough = (figure: SceneName) => (figure === 'cave' ? 0.7 : 0.4);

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

interface Running {
  engine: Engine;
  canvas: HTMLCanvasElement;
  plate: typeof import('../plate');
}

interface Props {
  /** The drawings on blog posts and project pages, by address. */
  posts: Record<string, readonly Scene[]>;
  /** What the page says. */
  children: React.ReactNode;
  /** What every page ends with. Only a drawing that closes the page comes after it. */
  footer: React.ReactNode;
}

export default function Plate({ posts, children, footer }: Props) {
  const path = usePathname();
  const scenes = SCENES[path] ?? posts[path] ?? LOST, margin = marginOf(path);

  /** The box of every drawing on the page. */
  const stages = useRef<(HTMLDivElement | null)[]>([]);
  const afloat = useRef<HTMLAnchorElement>(null);
  const [running, setRunning] = useState<Running>();
  /** The scenes of the page, as soon as all the code for their drawings is here. */
  const [ready, setReady] = useState<readonly Scene[]>();
  const [notes, setNotes] = useState<Partial<Record<SceneName, string>>>({});

  // Start the engine.
  useEffect(() => {
    const root = document.documentElement;
    const box = stages.current[0]!, column = box.closest('main')!;
    let gone = false, stop = () => {};

    async function start() {
      const plate = await import('../plate');
      if (gone) return;

      // The engine throws its canvas away when it stops, so it always gets a new one.
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      box.append(canvas);
      const still = matchMedia(STILL);
      const engine = plate.createEngine(canvas, {
        beside: box => getComputedStyle(box).getPropertyValue('--beside') === '1',
        column,
        menu: parseFloat(getComputedStyle(root).scrollPaddingTop) || 0,
        text: () => [...[...column.querySelectorAll('.intro > *')].map(wordsIn), ...root.querySelectorAll('figcaption > *, .body, footer > :not(.plate)')],
        dots: matchMedia(PHONE).matches ? 12000 : 16000,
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
      if (!engine) {
        canvas.remove();
        root.dataset.plate = 'off'; // site.css then gives the text the whole page
        return;
      }
      const theme = new MutationObserver(() => engine.setPalette(palette()));
      theme.observe(root, { attributeFilter: ['data-theme'] });
      const motion = () => engine.setStill(still.matches);
      still.addEventListener('change', motion);
      setRunning({ engine, canvas, plate });
      stop = () => {
        theme.disconnect();
        still.removeEventListener('change', motion);
        setRunning(undefined);
        engine.destroy();
        canvas.remove();
      };
    }

    const cancel = whenIdle(() => void start());
    return () => {
      gone = true;
      cancel();
      stop();
    };
  }, []);

  // The canvas may have been in a drawing that went away with the last page.
  useLayoutEffect(() => {
    if (running && !running.canvas.isConnected) stages.current[0]!.append(running.canvas);
  }, [running, scenes]);

  // Some drawings have code of their own, which the other pages don't have to wait for.
  useEffect(() => {
    let gone = false;
    if (running) void Promise.all(scenes.map(({ figure }) => running.plate.fetchFigure(figure))).then(() => { if (!gone) setReady(scenes); });
    return () => { gone = true; };
  }, [running, scenes]);

  // Decide what to draw.
  useEffect(() => {
    if (!running || ready !== scenes) return;
    const { engine, canvas, plate: { fetchFigure, hold, noteFor, pointAt } } = running;
    const boxes = scenes.map((_, i) => stages.current[i]!);
    /** How much of each drawing is on screen. Empty before the first look. */
    const seen: number[] = [];
    /** Which one has the dots, and whether they are out in the margins instead. */
    let active = 0, aside: boolean | undefined;
    /** The shape that is held up to the fire in the cave. */
    let shape = scenes[0].shape ?? 0;

    const draw = () => {
      const { figure, passing } = scenes[active];
      // Blog posts and project pages are for reading, so there the margins stay empty.
      if (aside && !passing) engine.show(margin, boxes[active]);
      else engine.show(figure, boxes[active], figure === 'cave' ? shape : 0);
    };
    // Only a canvas behind the whole page has margins to go to.
    const pageWide = () => getComputedStyle(canvas).position === 'fixed';
    const settle = () => {
      // Once the page has changed, its boxes may be gone. The canvas has to stay on the new page then.
      if (!seen.length || !boxes[active].isConnected) return;
      const most = Math.max(...seen), wide = pageWide();
      const next = most > seen[active] ? seen.indexOf(most) : active, away = wide && most < enough(scenes[next].figure);
      // Any other canvas is as large as its drawing, so it goes along.
      if (!wide && canvas.parentElement !== boxes[next]) boxes[next].append(canvas);
      if (next === active && away === aside) return;
      active = next;
      aside = away;
      draw();
    };
    // Its first report comes right away, and starts the first drawing.
    const sight = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio } of entries) seen[boxes.indexOf(target as HTMLDivElement)] = intersectionRatio;
      settle();
    }, { threshold: [0, 0.2, 0.4, 0.6, 0.7, 0.8, 1] });
    boxes.forEach(box => sight.observe(box));
    const size = new ResizeObserver(settle); // margins come and go with the size of the window
    size.observe(canvas);

    // Have the other drawings ready before anyone asks for them, starting with what this page may need. Those that already
    // are cost nothing. The rest take a moment each, and in a film that would show. So there, only what goes on in the
    // background gets done, one after the other, and the rest once somebody points at a link to that page.
    const film = scenes.some(scene => scene.film), figuresOf = (scenes: readonly Scene[]): FigureName[] => scenes.map(scene => scene.figure);
    let gone = false;
    const each = async (figures: readonly FigureName[], work: (figure: FigureName) => boolean) => {
      for (const figure of figures) {
        await fetchFigure(figure);
        // Where there is no background, the drawing on show would stand still meanwhile. Better to do it once it's needed.
        while (!gone && engine.parallel && work(figure)) await new Promise<void>(done => whenIdle(done));
      }
    };
    const soon = setTimeout(async () => {
      await each(pageWide() ? [...figuresOf(scenes), margin] : figuresOf(scenes), engine.prepare);
      await each(figuresOf(Object.values(SCENES).flat()), film ? engine.compile : engine.prepare);
    }, 2500);

    const still = matchMedia(STILL);
    // On the projects page, pointing at a project (or tabbing to it) holds its shape up. On the experience page, pointing
    // at an entry lights up its trunk.
    const point = (e: Event) => {
      const numberOf = (name: string) => Number((e.target as Element).closest?.(`[${name}]`)?.getAttribute(name) ?? -1);
      const project = numberOf('data-shape');
      hold(project);
      if (project >= 0) shape = project;
      const changed = pointAt(numberOf('data-entry'));
      // Without motion, a drawing only changes when it's asked to.
      if (!aside && (project >= 0 || (changed && still.matches))) draw();
      // A finger is already on its way to the next page, and shouldn't have to wait.
      const link = (e as PointerEvent).pointerType !== 'touch' && (e.target as Element).closest?.('a');
      if (link) void each(figuresOf(SCENES[link.pathname] ?? []), engine.prepare);
    };
    document.addEventListener('pointerover', point);
    document.addEventListener('focusin', point);

    const ticking = setInterval(() => {
      const { figure } = scenes[active];
      // Without motion there is nothing to do or to wait for, except on the monitor.
      const note = still.matches && figure !== 'monitor' ? '' : noteFor(figure, engine.time);
      setNotes(old => (old[figure] === note ? old : { ...old, [figure]: note }));
    }, 250);

    return () => {
      gone = true;
      clearTimeout(soon);
      clearInterval(ticking);
      sight.disconnect();
      size.disconnect();
      document.removeEventListener('pointerover', point);
      document.removeEventListener('focusin', point);
      hold(-1); // after a tap nothing else says that you no longer point at it
    };
  }, [running, ready, scenes, margin]);

  // Pages slide in after a click, but not on the first load, where it would only
  // delay the text.
  const first = useRef(path);
  useLayoutEffect(() => {
    if (path !== first.current) document.documentElement.dataset.moved = '';
  }, [path]);

  const drawings = scenes.map(({ figure, boxed, passing, last }, i) => (
    // Not keyed by drawing: the first box stays when the page changes, and the canvas in it does too.
    <figure key={i} className={last ? 'plate section' : 'plate'} data-figure={figure} data-boxed={boxed} data-passing={passing} data-last={last}>
      <div className="stage" ref={box => { stages.current[i] = box; }}>
        {figure === 'monitor' && (
          <button type="button" className="deeper" aria-label="Go a layer deeper" onClick={() => running?.engine.tap()} />
        )}
        {figure === 'river' && (
          // Not a <Link>: a full page load leaves this site's styles behind.
          <a ref={afloat} href="/windows" className="afloat" tabIndex={-1} aria-label="Something from 1995 is floating past. Climb in." />
        )}
      </div>
      <figcaption key={figure}>
        <span><strong>{CAPTIONS[figure].title}.</strong> {CAPTIONS[figure].text}</span>
        {!last && <span className="plate-note">{notes[figure]}</span>}
      </figcaption>
    </figure>
  ));

  return (
    <>
      <main id="content" tabIndex={-1} className="column outline-none!">
        {children}
        {drawings.filter((_, i) => !scenes[i].last)}
      </main>
      <footer className="column">
        {footer}
        {drawings.filter((_, i) => scenes[i].last)}
      </footer>
    </>
  );
}
