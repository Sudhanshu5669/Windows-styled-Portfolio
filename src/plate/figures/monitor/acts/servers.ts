import { mix } from '../../../maths';
import { seeded } from '../../../stipple';
import type { Act, Add } from '../screen';
import { bump, glide, part, pop } from './motion';

// Requests come in, and a balancer deals them out to four servers. Halfway through, one of those
// goes down. What it was working on goes back and gets done by the others.

type Place = readonly [number, number];
/** One stretch of the way a request goes. */
export interface Leg { from: Place; to: Place; start: number; end: number }

const VISITORS: Place[] = [[-73, 27], [-73, -7], [-73, -41]];
const BALANCER: Place = [-34, -7];
export const SERVERS = [30, 6, -18, -42].map((y): Place => [19, y - 1]);
export const DATABASE: Place = [72, -7];
const WIDE = 44, HIGH = 18;
/** Places for requests in a server, from its middle. */
const SEATS = [-4, 3, 10];

/** Which server fails, when, and when it's back. */
export const DOWN = { server: 1, from: 2.9, to: 5.4 };
const EVERY = 0.16, LONG = 7.4;
const TRAVEL = 0.42, WORK = 0.8;

const inlet = ([x, y]: Place): Place => [x - WIDE / 2, y];

/** Works out where every request goes. */
export function schedule(): Leg[][] {
  const random = seeded(5);
  /** From when to when every place in every server is taken. */
  const taken: (readonly [from: number, to: number])[][][] = SERVERS.map(() => SEATS.map(() => []));
  let server = 0;
  /** Every server gets one in turn, except when it's down or full. */
  const balance = (at: number) => {
    const there = at + TRAVEL + 0.12;
    for (let tries = 0; tries < SERVERS.length; tries++) {
      server = (server + 1) % SERVERS.length;
      if (server === DOWN.server && at > DOWN.from - 0.05 && at < DOWN.to) continue;
      const seat = taken[server].findIndex(stays => stays.every(([from, to]) => to <= there || from >= there + WORK));
      if (seat < 0) continue;
      taken[server][seat].push([there, there + WORK]);
      return { server, seat, there };
    }
    throw new Error('There is no place left on any of the servers');
  };
  return Array.from({ length: Math.ceil((LONG - 0.6) / EVERY) }, (_, n) => {
    const legs: Leg[] = [];
    const go = (to: Place, long: number, start = legs[legs.length - 1].end) => {
      legs.push({ from: legs.length ? legs[legs.length - 1].to : to, to, start, end: start + long });
    };
    const work = (): void => {
      const start = legs[legs.length - 1].end, { server, seat, there } = balance(start), [x, y] = SERVERS[server];
      go(inlet(SERVERS[server]), TRAVEL);
      go([x + SEATS[seat], y], 0.12);
      if (server === DOWN.server && start < DOWN.from && there + WORK > DOWN.from) {
        // It fails with this one on its way or in the middle of it.
        while (legs[legs.length - 1].start >= DOWN.from) legs.pop();
        const leg = legs[legs.length - 1], k = Math.min(1, (DOWN.from - leg.start) / (leg.end - leg.start));
        leg.to = [mix(leg.from[0], leg.to[0], k), mix(leg.from[1], leg.to[1], k)];
        leg.end = Math.min(leg.end, DOWN.from);
        go(BALANCER, TRAVEL, DOWN.from + 0.12 + seat * 0.06);
        work();
        return;
      }
      go([x + WIDE / 2, y], 0.12, there + WORK);
      go(DATABASE, TRAVEL);
    };
    const visitor = VISITORS[Math.floor(random() * VISITORS.length)], start = 0.35 + n * EVERY;
    legs.push({ from: visitor, to: BALANCER, start, end: start + TRAVEL });
    work();
    return legs;
  });
}

export function servers(add: Add): Act {
  const requests = schedule();
  /** When the balancer sends something to which server. */
  const sent = requests.flatMap(legs => legs.filter(leg => leg.from === BALANCER).map(leg => ({ at: leg.start, to: leg.to })))
    .sort((a, b) => a.at - b.at);
  const angle = ([x, y]: Place) => Math.atan2(y - BALANCER[1], x - BALANCER[0]);

  const outside = add(pen => {
    for (const [x, y] of VISITORS) {
      pen.box(15, 10, {}, 1.5, x, y + 2);
      pen.line([[x - 10, y - 6], [x + 10, y - 6]]);
      pen.line([[x - 8, y - 4.5], [x + 8, y - 4.5]], { tone: 0.6 });
      pen.line([[x + 12, y], [BALANCER[0] - 11, mix(y, BALANCER[1], 0.86)]], { gap: 2.4, tone: 0.5 });
    }
  });
  const roads = SERVERS.map(server => add(pen => {
    const [x, y] = inlet(server);
    pen.line([[BALANCER[0] + 10, mix(y, BALANCER[1], 0.7)], [x - 1, y]], { gap: 2.4, tone: 0.5 });
    pen.line([[x + WIDE + 1, y], [DATABASE[0] - 11, mix(y, DATABASE[1], 0.75)]], { gap: 2.4, tone: 0.5 });
  }));
  const hub = add(pen => { pen.cover(9); pen.ring(9.5); pen.ring(7.5, { tone: 0.5 }); });
  const needle = add(pen => pen.link({}, 2, 7), 1);
  const boxes = SERVERS.map(() => add(pen => {
    pen.coverBox(WIDE, HIGH);
    pen.box(WIDE, HIGH);
    for (const y of [-4, 0, 4]) pen.line([[-18, y], [-10, y]], { gap: 1.3 });
    for (const x of SEATS) pen.ring(2.9, { tone: 0.45 }, x, 0);
  }));
  const lights = SERVERS.map(() => add(pen => pen.block(-1, -1, 1, 1)));
  const cross = add(pen => { pen.line([[-6, -6], [6, 6]]); pen.line([[-6, 6], [6, -6]]); pen.line([[-5, -6], [7, 6]]); pen.line([[-5, 6], [7, -6]]); }, 1);
  const store = add(pen => {
    const oval = (y: number, from = 0, to = 1) => (t: number) => {
      const a = mix(from, to, t) * 2 * Math.PI;
      return [10 * Math.cos(a), y + 3.4 * Math.sin(a)] as const;
    };
    pen.coverBox(20, 36);
    pen.paths([oval(16)]);
    for (const y of [5.5, -5, -16]) pen.paths([oval(y, 0.5, 1)], { tone: y < -10 ? 1 : 0.6 });
    pen.line([[-10, 16], [-10, -16]]);
    pen.line([[10, 16], [10, -16]]);
  });
  const tokens = requests.map(() => add(pen => pen.disc(2.3), 2));

  return {
    name: 'servers',
    note: 'It runs on a few servers. When one goes down, the others take over.',
    long: LONG,
    best: 3.55,
    pose(t) {
      outside.put(0, 0);
      const down = glide(t, DOWN.from, 0.12) * (1 - glide(t, DOWN.to, 0.2));
      const shake = 1.6 * Math.sin(t * 90) * bump(t, DOWN.from - 0.05, 0.4);
      SERVERS.forEach(([x, y], i) => {
        const off = i === DOWN.server ? down : 0, sway = i === DOWN.server ? shake : 0;
        boxes[i].put(x + sway, y, mix(1, 0.22, off));
        roads[i].put(0, 0, mix(1, 0.2, off));
        lights[i].put(x + 18 + sway, y + 5, off < 0.5 && (t * 2.3 + i * 0.37) % 1 < 0.75 ? 1 : 0);
      });
      cross.put(SERVERS[DOWN.server][0], SERVERS[DOWN.server][1], down, 0, Math.max(0.01, pop(t, DOWN.from) * (1 - part(t, DOWN.to, 0.15))));

      let k = 0;
      while (k < sent.length - 1 && sent[k + 1].at < t + 0.08) k++;
      const turn = mix(angle(sent[Math.max(0, k - 1)].to), angle(sent[k].to), pop(t, sent[k].at - 0.08));
      hub.put(...BALANCER);
      needle.join(BALANCER[0], BALANCER[1], BALANCER[0] + 7 * Math.cos(turn), BALANCER[1] + 7 * Math.sin(turn));

      let arrived = 0;
      requests.forEach((legs, n) => {
        const end = legs[legs.length - 1].end;
        if (t > end) arrived = Math.max(arrived, bump(t, end, 0.3));
        let leg = legs[0];
        for (const next of legs) if (next.start <= t) leg = next;
        const f = glide(t, leg.start, leg.end - leg.start);
        const on = t > legs[0].start && t < end ? 1 : 0;
        tokens[n].put(mix(leg.from[0], leg.to[0], f), mix(leg.from[1], leg.to[1], f), on, 1);
      });
      store.put(DATABASE[0], DATABASE[1], 1, 0, 1 + 0.05 * arrived);
    },
  };
}
