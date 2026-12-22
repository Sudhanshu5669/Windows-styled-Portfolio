import { mix } from '../../../maths';
import type { Act, Add } from '../screen';
import { bump, glide, pop } from './motion';

// A word goes across the internet, one letter to a packet. They take different ways and don't
// arrive in order. One never does, so it gets sent again.

const WORD = [...'NAMASTE'];
type Place = readonly [number, number];
const row = (i: number) => 34 - 13.4 * i;
const FROM = -74, TO = 74, MIDDLE = row(3);
/** The routers on the way, and the two ends. */
const NET: Record<string, Place> = {
  s: [FROM + 9, MIDDLE], a: [-38, 27], b: [-42, -9], c: [-36, -44], d: [-1, 33], e: [-4, -4], f: [3, -38], g: [36, 17], h: [38, -27], r: [TO - 9, MIDDLE],
};
const LINKS = ['sa', 'sb', 'sc', 'ad', 'ae', 'be', 'bc', 'cf', 'de', 'ef', 'dg', 'eg', 'eh', 'fh', 'gh', 'gr', 'hr'];
const WAYS = ['sadgr', 'sbegr', 'scfhr', 'saehr', 'sbeh', 'scfhr', 'sadgr'];
/** The packet that gets lost, and the way its copy takes. */
const LOST = 4, AGAIN = 'sbegr';

/** Where a packet is at a moment, if it leaves at `start`. It waits a little at every router. */
interface Trip { stops: Place[]; times: number[] }
function trip(way: string, start: number, pace = 1): Trip {
  const stops = [...way].map(name => NET[name]), times = [start];
  for (let i = 1; i < stops.length; i++) {
    const long = Math.hypot(stops[i][0] - stops[i - 1][0], stops[i][1] - stops[i - 1][1]);
    times.push(times[i - 1] + (0.15 + long / 150) / pace);
  }
  return { stops, times };
}
const at = ({ stops, times }: Trip, t: number): Place => {
  let i = 1;
  while (i < stops.length - 1 && t > times[i]) i++;
  const k = glide(t, times[i - 1], (times[i] - times[i - 1]) * 0.88);
  return [mix(stops[i - 1][0], stops[i][0], k), mix(stops[i - 1][1], stops[i][1], k)];
};
const end = ({ times }: Trip) => times[times.length - 1];

const START = 0.45, EVERY = 0.3;

export function packets(add: Add): Act {
  const trips = WAYS.map((way, i) => trip(way, START + i * EVERY + 0.2));
  const lost = trips[LOST], falls = lost.times[3] - 0.22;
  const all = Math.max(...trips.filter((_, i) => i !== LOST).map(end)) + 0.25;
  // The other side notices the gap and asks for it.
  const ask = trip([...AGAIN].reverse().join(''), all + 0.25, 1.9);
  const again = trip(AGAIN, end(ask) + 0.25, 1.3);
  const done = end(again) + 0.25;

  const net = add(pen => {
    for (const [a, b] of LINKS) pen.line([NET[a], NET[b]], { gap: 2.2, tone: 0.5 });
    for (let i = 0; i < WORD.length; i++) pen.box(11, 11, { gap: 2, tone: 0.45 }, 2, TO, row(i));
  });
  const routers = Object.keys(NET).filter(name => name !== 's' && name !== 'r').map(name => ({
    name,
    /** When a packet comes by. */
    visits: [...trips, again].flatMap(({ stops, times }, i) => {
      const k = stops.indexOf(NET[name]);
      return k < 0 || (i === LOST && times[k] > falls) ? [] : [times[k]];
    }),
    thing: add(pen => { pen.cover(5); pen.ring(4.8); pen.disc(1.4); }),
  }));
  const letter = (i: number, level: number) => add(pen => {
    pen.coverBox(11, 11);
    pen.box(11, 11);
    pen.label(WORD[i], 0.5, 0);
  }, level);
  const kept = WORD.map((_, i) => letter(i, 0));
  const sent = WORD.map((_, i) => letter(i, 2));
  const copy = letter(LOST, 2);
  const gap = add(pen => pen.box(11, 11), 1);
  const cross = add(pen => { pen.line([[-4, -4], [4, 4]]); pen.line([[-4, 4], [4, -4]]); }, 2);
  const call = add(pen => { pen.cover(3); pen.disc(2.6); }, 2);

  return {
    name: 'packets',
    note: 'They talk in packets. When one gets lost, it’s sent again.',
    long: done + 1.15,
    best: trips[LOST].times[1] + 0.12,
    pose(t) {
      net.put(0, 0);
      routers.forEach(({ name, visits, thing }) => {
        const near = visits.reduce((most, visit) => Math.max(most, bump(t, visit - 0.08, 0.24)), 0);
        thing.put(...NET[name], 1, 0, 1 + 0.18 * near);
      });
      const cheer = (i: number) => bump(t, done + 0.05 + i * 0.06, 0.4);
      const fly = (thing: typeof copy, i: number, way: Trip) => {
        const [y0, out] = [row(i), way.times[0]];
        if (t < out) {
          const k = glide(t, out - 0.2, 0.2);
          thing.put(mix(FROM, NET.s[0], k), mix(y0, NET.s[1], k), t > out - 0.2 ? 1 : 0, 1, 0.92);
        } else if (t < end(way)) thing.put(...at(way, t), 1, 1, 0.92);
        else {
          const k = glide(t, end(way), 0.22);
          thing.put(mix(NET.r[0], TO, k), mix(NET.r[1], y0, k) + 3 * cheer(i), 1, Math.max(1 - glide(t, end(way) + 0.3, 0.3), cheer(i) > 0.1 ? 1 : 0), 0.92 + 0.08 * pop(t, end(way) + 0.2));
        }
      };
      WORD.forEach((_, i) => {
        kept[i].put(FROM, row(i), t > trips[i].times[0] - 0.2 ? 0.4 : 1, 0);
        if (i !== LOST || t < falls) return fly(sent[i], i, trips[i]);
        // It drops off the line.
        const since = t - falls, [x, y] = at(lost, falls);
        sent[i].put(x + 8 * since, y - 95 * since * since, since < 0.55 ? 1 - since * 1.6 : 0, 1, Math.max(0.01, 0.92 - since));
      });
      cross.put(...at(lost, falls), t > falls && t < end(ask) ? 1 : 0, 1, Math.max(0.01, pop(t, falls)));
      fly(copy, LOST, again);
      if (t < again.times[0] - 0.2) copy.put(FROM, row(LOST), 0);
      gap.put(TO, row(LOST), t > all && t < end(again) && (t - all) % 0.4 < 0.26 ? 1 : 0, 1);
      call.put(...at(ask, t), t > ask.times[0] && t < end(ask) ? 1 : 0, 1);
    },
  };
}
