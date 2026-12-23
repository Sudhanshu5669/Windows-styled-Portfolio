'use client';

import { useState } from 'react';
import { LEVELS, MOST, score } from './levels';
import Slider from './Slider';

const signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)}`;

export default function Mood() {
  const [levels, setLevels] = useState([7, 5, 2, 4, 1]);
  const total = score(levels);
  return (
    <>
      <div className="play-sliders">
        {LEVELS.map(({ name, weight }, i) => (
          <Slider
            key={name} label={name} min={0} max={MOST} value={levels[i]} says={`${levels[i]} × ${Math.abs(weight)} = ${signed(weight * levels[i])}`}
            onChange={value => setLevels(levels.map((old, n) => (n === i ? value : old)))}
          />
        ))}
      </div>
      <p className="play-total">Mood score <output>{signed(total)}</output></p>
      <div className="play-scale" aria-hidden="true"><span style={{ left: `${50 + (total / MOST) * 50}%` }} /></div>
    </>
  );
}
