'use client';

import { useEffect, useState } from 'react';
import { addWorker, BATCH, effort, isBusy, MOST_WAITING, MOST_WORKERS, push, removeWorker, START, tick } from './topic';

/** Milliseconds for one step. */
const STEP = 300;

export default function Workers() {
  const [topic, setTopic] = useState(START), [started, setStarted] = useState(false);
  const { waiting, workers, done, steps } = topic, busy = isBusy(topic), running = started && busy && workers.length > 0;

  useEffect(() => {
    if (!running) return;
    const clock = setInterval(() => setTopic(tick), STEP);
    return () => clearInterval(clock);
  }, [running]);

  return (
    <>
      <div className="play-choice">
        {started
          ? <button type="button" className="button button-small" disabled={waiting.length + BATCH > MOST_WAITING} onClick={() => setTopic(push(topic))}>Push {BATCH} more claims</button>
          : <button type="button" className="button button-small" onClick={() => setStarted(true)}>Start</button>}
        <button type="button" className="button button-small" disabled={workers.length === MOST_WORKERS} onClick={() => setTopic(addWorker(topic))}>Add a worker</button>
        <button type="button" className="button button-small" disabled={!workers.length} onClick={() => setTopic(removeWorker(topic))}>Take one away</button>
      </div>
      <div>
        <p>Waiting in Kafka: <output>{waiting.length}</output></p>
        <div className="play-topic" aria-hidden="true">{waiting.map(claim => <span key={claim} />)}</div>
      </div>
      <ul className="play-workers">
        {workers.map(({ claim, left, done: mine }, i) => (
          <li key={i}>
            <span>Worker {i + 1}</span>
            <span className="play-meter" style={{ '--share': claim === undefined ? 0 : 1 - left / effort(claim) } as React.CSSProperties} />
            <small>{claim === undefined ? 'Nothing to do' : `Claim ${claim}`}, {mine} done</small>
          </li>
        ))}
      </ul>
      <p role="status">
        {!started && 'The claims of the day are in the topic.'}
        {started && !workers.length && busy && 'Nobody is working, and nothing is lost.'}
        {running && 'Everyone takes the next claim when they’re done with the last.'}
        {started && !busy && `All ${done} are done. It took ${Math.round((steps * STEP) / 1000)} seconds.`}
      </p>
    </>
  );
}
