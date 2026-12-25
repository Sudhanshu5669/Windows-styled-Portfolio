'use client';

import { useState, type PointerEvent } from 'react';
import { dateOf, middleOf, monthsIn, sizeOf, type Calendar } from './calendar';

/** From one dot to the next. */
const GAP = 8;
/** How large the dots are. The first one is for a day on which nothing happened. */
const SIZES = [1.3, 2.8, 3.9, 5, 6.1, 7.2];

const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const contributions = (count: number) => `${count ? count.toLocaleString('en') : 'No'} contribution${count === 1 ? '' : 's'}`;

/** A year on GitHub. Every dot is a day and every column is a week. What you point at is in the line above them. */
export default function Days(calendar: Calendar) {
  const { from, counts } = calendar, today = counts.length - 1, weeks = Math.ceil(counts.length / 7), middle = middleOf(calendar);
  const [day, setDay] = useState<number>();
  const about = (day: number) => `${contributions(counts[day])} on ${date.format(dateOf(from, day))}`;

  return (
    <>
      <p className={day === undefined ? undefined : 'text-accent'}>
        {day === undefined ? `${contributions(counts.reduce((sum, count) => sum + count))} in the last year` : about(day)}
      </p>
      <div className="days" style={{ '--weeks': weeks, '--half': Math.max(middle, weeks - middle) } as React.CSSProperties}>
        <Weeks {...calendar} first={0} end={middle} day={day} onPoint={setDay} />
        <Weeks {...calendar} first={middle} end={weeks} day={day} onPoint={setDay} />
        {/* For keyboards and screen readers. */}
        <input
          type="range" min={0} max={today} value={day ?? today} aria-label="Day" aria-valuetext={about(day ?? today)}
          onChange={e => setDay(Number(e.target.value))} onFocus={() => setDay(day ?? today)} onBlur={() => setDay(undefined)}
        />
      </div>
    </>
  );
}

interface Part extends Calendar {
  /** The first of its weeks, and the first one that isn't in it anymore. */
  first: number;
  end: number;
  day?: number;
  onPoint: (day?: number) => void;
}

/** Half a year. */
function Weeks({ first, end, day, onPoint, ...calendar }: Part) {
  const { counts } = calendar, most = Math.max(...counts);
  const isHere = (day: number) => day >= 7 * first && day < 7 * end;
  const x = (day: number) => (Math.floor(day / 7) - first + 0.5) * GAP, y = (day: number) => ((day % 7) + 0.5) * GAP;

  function point({ currentTarget, clientX, clientY }: PointerEvent<SVGSVGElement>) {
    const { left, top, width } = currentTarget.getBoundingClientRect(), across = width / (end - first);
    const week = first + Math.floor((clientX - left) / across), weekday = Math.floor((clientY - top) / across), day = 7 * week + weekday;
    onPoint(weekday >= 0 && weekday < 7 && isHere(day) && day < counts.length ? day : undefined);
  }

  return (
    <div className="days-half" aria-hidden="true" style={{ gridColumn: `span ${end - first}` }}>
      {monthsIn(calendar).filter(({ week }) => isHere(7 * week)).map(({ week, name }) => <span key={week} style={{ gridColumn: week - first + 1 }}>{name}</span>)}
      <svg
        viewBox={`0 0 ${(end - first) * GAP} ${7 * GAP}`} onPointerMove={point} onPointerUp={point}
        // Then the finger only wanted to scroll. After a tap, the day stays.
        onPointerCancel={() => onPoint()} onPointerLeave={e => e.pointerType === 'mouse' && onPoint()}
      >
        {SIZES.map((size, i) => (
          <path key={size} strokeWidth={size} d={counts.map((count, day) => (isHere(day) && sizeOf(count, most, SIZES.length - 1) === i ? `M${x(day)} ${y(day)}h.01` : '')).join('')} />
        ))}
        {day !== undefined && isHere(day) && <circle cx={x(day)} cy={y(day)} r={4.6} />}
      </svg>
    </div>
  );
}
