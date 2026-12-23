'use client';

import { useEffect, useRef, useState } from 'react';
import { PICTURES, scattered, step } from './dots';

/** After this many seconds every dot is in its place, and nothing has to be drawn any more. */
const ENOUGH = 3;

export default function Spring() {
  const canvas = useRef<HTMLCanvasElement>(null), dots = useRef(scattered());
  const [picture, setPicture] = useState(0);

  useEffect(() => {
    const element = canvas.current!, pen = element.getContext('2d')!, { places } = PICTURES[picture];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let since = 0, last = 0, frame = 0, inSight = false;

    const draw = () => {
      const { width, height } = element, scale = height / 2, size = height / 190;
      pen.clearRect(0, 0, width, height);
      pen.fillStyle = getComputedStyle(element).color;
      pen.beginPath();
      for (const { x, y } of dots.current) {
        pen.moveTo(width / 2 + x * scale + size, height / 2 + y * scale);
        pen.arc(width / 2 + x * scale, height / 2 + y * scale, size, 0, 7);
      }
      pen.fill();
    };
    const run = (now: number) => {
      // Small steps, so that a slow frame doesn't make a dot shoot past its place.
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      for (let i = 0; i < 4; i++) {
        since += dt / 4;
        dots.current.forEach((dot, n) => step(dot, places[n], since, dt / 4));
      }
      draw();
      frame = since < ENOUGH ? requestAnimationFrame(run) : 0;
    };
    if (still) dots.current.forEach((dot, n) => { [dot.x, dot.y] = places[n]; dot.vx = dot.vy = 0; });

    const size = new ResizeObserver(() => {
      const ratio = Math.min(2, devicePixelRatio || 1);
      element.width = element.clientWidth * ratio;
      element.height = element.clientHeight * ratio;
      draw();
    });
    size.observe(element);
    // It waits until you can see it.
    const sight = new IntersectionObserver(([{ isIntersecting }]) => {
      inSight = isIntersecting;
      cancelAnimationFrame(frame);
      last = 0;
      if (inSight && !still && since < ENOUGH) frame = requestAnimationFrame(run);
    }, { threshold: 0.3 });
    sight.observe(element);
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      sight.disconnect();
      theme.disconnect();
    };
  }, [picture]);

  return (
    <>
      <canvas ref={canvas} className="play-canvas" role="img" aria-label={`Dots in the shape of ${PICTURES[picture].name.toLowerCase()}`} />
      <div className="play-choice" role="group" aria-label="Picture">
        {PICTURES.map(({ name }, i) => (
          <button key={name} type="button" className="button button-small" aria-pressed={i === picture} onClick={() => setPicture(i)}>{name}</button>
        ))}
      </div>
    </>
  );
}
