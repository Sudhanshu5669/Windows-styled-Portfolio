import type { Figure } from '../figure';
import { abyss } from './abyss';
import { banyan } from './banyan';
import { cave } from './cave';
import { desk } from './desk';
import { krishna } from './krishna';
import { monitor } from './monitor';
import { projects } from './projects';
import { river } from './river';
import { ship } from './ship';

/** The drawings that belong to a page. */
export type SceneName = 'monitor' | 'krishna' | 'ship' | 'banyan' | 'cave' | 'river' | 'monkeys' | 'matrix' | 'vishwaroop' | 'warriors' | 'onward' | 'abyss';
/** And what the dots make in the margins while no drawing is in sight. */
export type MarginName = 'desk' | 'projects';
export type FigureName = SceneName | MarginName;

/** There is more to these than to the other drawings, and each of them is only on one page. So their code comes on its own. */
let vishwaroop: typeof import('./vishwaroop') | undefined;
let monkeys: typeof import('./monkeys') | undefined;
let matrix: typeof import('./matrix') | undefined;
let warriors: typeof import('./warriors') | undefined;
let onward: typeof import('./onward') | undefined;

/** Fetches whatever a drawing still needs. Has to be done before anybody asks for it. */
export async function fetchFigure(name: FigureName): Promise<void> {
  if (name === 'vishwaroop') vishwaroop ??= await import('./vishwaroop');
  if (name === 'monkeys') monkeys ??= await import('./monkeys');
  if (name === 'matrix') matrix ??= await import('./matrix');
  if (name === 'warriors') warriors ??= await import('./warriors');
  if (name === 'onward') onward ??= await import('./onward');
}

/** What the line under the drawing of Vishnu says right now. */
export const vishwaroopNote = () => vishwaroop!.note();

/** `variant` picks what is held up in the cave, and the act on the monitor. The others ignore it. */
export function figureFor(name: FigureName, variant = 0): Figure {
  switch (name) {
    case 'monitor': return monitor(variant);
    case 'krishna': return krishna;
    case 'ship': return ship;
    case 'banyan': return banyan;
    case 'cave': return cave(variant);
    case 'river': return river;
    case 'monkeys': return monkeys!.monkeys;
    case 'matrix': return matrix!.matrix;
    case 'vishwaroop': return vishwaroop!.vishwaroop();
    case 'warriors': return warriors!.warriors();
    case 'onward': return onward!.onward();
    case 'abyss': return abyss;
    case 'desk': return desk;
    case 'projects': return projects;
  }
}
