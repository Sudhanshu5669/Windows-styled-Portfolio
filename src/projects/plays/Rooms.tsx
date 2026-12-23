'use client';

import { useState } from 'react';
import { joinRoom, roomMessage, START } from './chat';

const OTHER: Record<string, string> = { tea: 'chess', chess: 'tea' };

export default function Rooms() {
  const [server, setServer] = useState(START), [drafts, setDrafts] = useState<Record<string, string>>({});
  return (
    <>
      <div className="play-terminals">
        {server.sockets.map(({ id, room, screen }, i) => (
          <section key={id} aria-label={`Terminal ${i + 1}`}>
            <h4>{id.slice(0, 4)}<button type="button" onClick={() => setServer(joinRoom(server, id, OTHER[room!]))}>Go to {OTHER[room!]}</button></h4>
            <ol aria-live="polite">{screen.slice(-4).map((line, n) => <li key={screen.length + n}>{line}</li>)}</ol>
            <form
              onSubmit={e => {
                e.preventDefault();
                const text = drafts[id]?.trim();
                if (text) setServer(roomMessage(server, id, text));
                setDrafts({ ...drafts, [id]: '' });
              }}
            >
              <span aria-hidden="true">&gt;</span>
              <input
                value={drafts[id] ?? ''} onChange={e => setDrafts({ ...drafts, [id]: e.target.value })}
                aria-label={`Type in terminal ${i + 1}`} placeholder={i ? '' : 'Say something'} maxLength={60} autoComplete="off" enterKeyHint="send"
              />
            </form>
          </section>
        ))}
      </div>
      <p className="play-state">On the server: <code>{'{ '}{Object.entries(server.rooms).map(([room, people]) => `${room}: ${people}`).join(', ')}{' }'}</code></p>
    </>
  );
}
