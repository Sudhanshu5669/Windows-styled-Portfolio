import type { Figure } from '../figure';
import { abyss } from './abyss';
import { cave } from './cave';
import { desk } from './desk';
import { elements } from './elements';
import { krishna } from './krishna';
import { monitor } from './monitor';
import { river } from './river';
import { ship } from './ship';
import { sisyphus } from './sisyphus';

/** The drawings that belong to a page. */
export type SceneName = 'monitor' | 'krishna' | 'ship' | 'sisyphus' | 'cave' | 'river' | 'abyss';
/** And what the dots make in the margins while no drawing is in sight. */
export type MarginName = 'desk' | 'elements';
export type FigureName = SceneName | MarginName;

/** `variant` picks the solid in the cave, and the act on the monitor. The others ignore it. */
export function figureFor(name: FigureName, variant = 0): Figure {
  switch (name) {
    case 'monitor': return monitor(variant);
    case 'krishna': return krishna;
    case 'ship': return ship;
    case 'sisyphus': return sisyphus;
    case 'cave': return cave(variant);
    case 'river': return river;
    case 'abyss': return abyss;
    case 'desk': return desk;
    case 'elements': return elements;
  }
}
