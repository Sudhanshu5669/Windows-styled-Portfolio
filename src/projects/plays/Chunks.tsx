'use client';

import { useState } from 'react';
import { alike, DOCUMENT, QUESTIONS, split } from './chunking';
import Slider from './Slider';

const KEEP = 2;

export default function Chunks() {
  const [size, setSize] = useState(220), [overlap, setOverlap] = useState(50), [asked, setAsked] = useState<number>();
  // An overlap of half a chunk or more could never get to the end of the text.
  const most = Math.min(100, size / 2 - 10), chunks = split(DOCUMENT, size, Math.min(overlap, most));
  const scores = chunks.map(chunk => (asked === undefined ? 0 : alike(QUESTIONS[asked], chunk.text)));
  const best = [...scores].sort((a, b) => b - a)[KEEP - 1];
  return (
    <>
      <div className="play-sliders">
        <Slider label="Length of a chunk" min={120} max={400} step={10} value={size} says={`${size} characters`} onChange={setSize} />
        <Slider label="Shared with the one before" min={0} max={most} step={10} value={Math.min(overlap, most)} says={`${Math.min(overlap, most)} characters`} onChange={setOverlap} />
      </div>
      <div className="play-choice" role="group" aria-label="Ask something">
        {QUESTIONS.map((question, i) => (
          <button key={question} type="button" className="button button-small" aria-pressed={i === asked} onClick={() => setAsked(i === asked ? undefined : i)}>{question}</button>
        ))}
      </div>
      <ol className="play-chunks" data-asked={asked !== undefined}>
        {chunks.map(({ text, shared }, i) => (
          <li key={i} className={asked !== undefined && scores[i] > 0 && scores[i] >= best ? 'play-hot' : undefined}>
            {shared > 0 && <mark>{text.slice(0, shared)}</mark>}{text.slice(shared)}
          </li>
        ))}
      </ol>
    </>
  );
}
