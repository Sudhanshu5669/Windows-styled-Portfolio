'use client';

import { useState } from 'react';
import { clock, DAY, dice, pickSources, randomMinutes } from './schedule';
import Slider from './Slider';

const KINDS = ['Horror story', 'Chat story', 'Gaming', 'Mystery', 'Comic'];

export default function Day() {
  const [seed, setSeed] = useState(7), [count, setCount] = useState(6), [gap, setGap] = useState(90);
  const [kinds, setKinds] = useState(KINDS.slice(0, 4));
  const random = dice(seed), picks = pickSources(kinds, count, random);
  const videos = randomMinutes(picks.length, 0, DAY - 1, gap, random).map((minute, i) => ({ minute, kind: picks[i] }));
  return (
    <>
      <div className="play-sliders">
        <Slider label="Videos" min={1} max={12} value={count} onChange={setCount} />
        <Slider label="Time in between" min={15} max={120} step={15} value={gap} says={`${gap} minutes or more`} onChange={setGap} />
      </div>
      <div className="play-choice" role="group" aria-label="Kinds of videos">
        {KINDS.map(kind => (
          <button
            key={kind} type="button" className="button button-small" aria-pressed={kinds.includes(kind)}
            onClick={() => setKinds(KINDS.filter(other => (other === kind ? !kinds.includes(kind) : kinds.includes(other))))}
          >
            {kind}
          </button>
        ))}
      </div>
      <div className="play-day" aria-hidden="true">
        {videos.map(({ minute }, i) => <span key={i} style={{ left: `${((minute / DAY) * 100).toFixed(2)}%` }} />)}
      </div>
      <ol className="play-plan">
        {videos.map(({ minute, kind }) => <li key={minute}><span>{clock(minute)}</span> {kind}</li>)}
        {!videos.length && <li>Nothing to make today.</li>}
      </ol>
      <button type="button" className="button" onClick={() => setSeed(seed + 1)}>Roll another day</button>
    </>
  );
}
