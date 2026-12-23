'use client';

import { useState } from 'react';
import { ASK, FACTS, STAGES } from './ranking';

export default function Fusion() {
  const [stage, setStage] = useState(0);
  const { scores, digits } = STAGES[stage], most = Math.max(...scores);
  const order = scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a]);
  return (
    <>
      <p>The requirement: <strong>{ASK}</strong></p>
      <div className="play-choice" role="group" aria-label="Sort by">
        {STAGES.map(({ name }, i) => (
          <button key={name} type="button" className="button button-small" aria-pressed={i === stage} onClick={() => setStage(i)}>{name}</button>
        ))}
      </div>
      {/* They stay in the same order in the page and only move, so that you can follow them with your eyes. */}
      <ul className="play-ranking" style={{ '--facts': FACTS.length } as React.CSSProperties}>
        {FACTS.map((fact, i) => (
          <li key={fact.text} className={order[0] === i ? 'play-hot' : undefined} style={{ '--place': order.indexOf(i), '--share': scores[i] / most } as React.CSSProperties}>
            <span>{fact.text}</span>
            <output>{scores[i] ? scores[i].toFixed(digits) : '–'}</output>
          </li>
        ))}
      </ul>
    </>
  );
}
