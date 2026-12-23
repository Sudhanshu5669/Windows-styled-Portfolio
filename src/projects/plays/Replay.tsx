'use client';

import { useState } from 'react';
import { COLUMNS, columnOf, reduce, SAMPLE, tierOf } from './board';
import Slider from './Slider';

export default function Replay() {
  const [upto, setUpto] = useState(11);
  const tickets = reduce(SAMPLE.slice(0, upto));
  return (
    <>
      <Slider label="Go back and forth in time" min={0} max={SAMPLE.length} value={upto} says={`${upto} of ${SAMPLE.length} events`} onChange={setUpto} />
      <ol className="play-log" aria-label="The end of the log">
        {[2, 1, 0].map(back => upto - 1 - back).map((i, line) => (
          <li key={line}>{SAMPLE[i] ? JSON.stringify(SAMPLE[i]).replace(/,"(title|tier|dependsOn)".*/, ',…}') : ' '}</li>
        ))}
      </ol>
      <div className="play-board">
        {COLUMNS.map(column => (
          <section key={column}>
            <h4>{column}</h4>
            {tickets.filter(ticket => columnOf(ticket, tickets) === column).map(ticket => (
              <p key={ticket.id} className={ticket.failures ? 'play-ticket play-hot' : 'play-ticket'}>
                {ticket.title}
                <small>
                  Tier {tierOf(ticket)}{ticket.agent && `, ${ticket.agent}`}
                  {ticket.failures > 0 && `, failed ${ticket.failures === 1 ? 'once' : 'twice'}`}
                </small>
              </p>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
