'use client';

import { useRef, useState } from 'react';
import Icon from '../site/Icon';
import type { Measured } from './tracks';

/** From one dot to the next, and how many there are above the one in the middle of the loudest column. */
const GAP = 8, HIGH = 5;

/** Like "3:38". */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** A piece of music. The dots are as high as it's loud, and you can go to any place in it. */
export default function Player({ title, by, year, file, seconds, loudness }: Measured) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false), [at, setAt] = useState(0), [broken, setBroken] = useState(false);
  const src = `/music/${file}`;

  function toggle() {
    const track = audio.current!;
    if (!track.paused) return track.pause();
    document.querySelectorAll('audio').forEach(other => other.pause()); // one at a time
    // If the file can't be played there is an error event too. All that's left is somebody who pressed twice.
    track.play().catch(() => {});
  }

  return (
    <div className="track">
      <audio
        ref={audio} src={src} preload="none"
        onPlay={() => {
          setPlaying(true);
          // For the lock screen of a phone.
          if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title, artist: by });
        }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={e => setAt(e.currentTarget.currentTime)}
        onError={() => { setPlaying(false); setBroken(true); }}
      />
      <button type="button" className="track-play" aria-label={`${playing ? 'Pause' : 'Play'} ${title}`} onClick={toggle}>
        <Icon name={playing ? 'pause' : 'play'} size={24} />
      </button>
      <div>
        <h3 className="text-lead font-semibold">{title}</h3>
        <p className="text-soft">{by}, {year}</p>
      </div>
      <p className="track-time">{broken ? <a className="link" href={src}>Open the file</a> : `${clock(at)} / ${clock(seconds)}`}</p>
      <div className="track-line">
        <Dots loudness={loudness} />
        <Dots loudness={loudness} played={at / seconds} />
        <input
          type="range" min={0} max={Math.floor(seconds)} value={at} aria-label={`Where you are in ${title}`} aria-valuetext={`${clock(at)} of ${clock(seconds)}`}
          onChange={e => setAt(audio.current!.currentTime = Number(e.target.value))}
        />
      </div>
    </div>
  );
}

/** A column of dots for every number. With `played`, only the first part of them. */
function Dots({ loudness, played }: { loudness: readonly number[]; played?: number }) {
  const middle = GAP * (HIGH + 0.5);
  return (
    <svg
      viewBox={`0 0 ${loudness.length * GAP} ${2 * middle}`} aria-hidden="true"
      style={played === undefined ? undefined : { color: 'var(--accent)', clipPath: `inset(0 ${100 * (1 - played)}% 0 0)` }}
    >
      <path d={loudness.map((loud, i) => { const far = Math.round(loud * HIGH) * GAP; return `M${(i + 0.5) * GAP} ${middle - far}v${2 * far + 0.01}`; }).join('')} />
    </svg>
  );
}
