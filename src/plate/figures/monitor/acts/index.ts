import { LEFT, MAX_THINGS, RIGHT, Thing, type Act, type Add } from '../screen';
import { answer, code } from './code';
import { gates } from './gates';
import { network } from './network';
import { packets } from './packets';
import { path } from './path';
import { rag } from './rag';
import { servers } from './servers';
import { sort } from './sort';
import { switches } from './switches';
import { tree } from './tree';

type Make = (add: Add) => Act;

/** From the top down: each of them stands on the next. */
const LAYERS: Make[] = [rag, network, servers, packets, path, tree, sort, gates, switches];

/** Makes an act, and writes its name at the top of the screen. */
function make(from: Make, count = ''): { act: Act; all: Thing[] } {
  const all: Thing[] = [];
  const add: Add = (draw, level = 0) => {
    const thing = new Thing(all.length, draw, level);
    all.push(thing);
    return thing;
  };
  const act = from(add);
  const title = add(pen => {
    pen.text(act.name, LEFT, 54);
    pen.text(count, RIGHT + 1 - count.length * 6, 54, { tone: 0.6 });
    pen.line([[LEFT, 46], [RIGHT, 46]], { gap: 3, tone: 0.6 });
  });
  title.put(0, 0);
  if (all.length > MAX_THINGS) throw new Error(`"${act.name}" has ${all.length} things, and ${MAX_THINGS} is the most`);
  return {
    all,
    act: { ...act, pose(t) { title.put(0, 0); act.pose(t); } },
  };
}

export const ACTS = [
  make(code),
  ...LAYERS.map((layer, i) => make(layer, `${i + 1}/${LAYERS.length}`)),
  make(answer),
];
