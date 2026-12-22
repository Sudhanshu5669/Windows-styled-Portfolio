import type { Figure } from '../figure';
import { abyss } from './abyss';
import { cave } from './cave';
import { elements } from './elements';
import { river } from './river';
import { ship } from './ship';
import { sisyphus } from './sisyphus';

/** The drawings that belong to a page. */
export type SceneName = 'ship' | 'sisyphus' | 'cave' | 'river' | 'abyss';
export type FigureName = SceneName | 'elements';

/** `variant` only matters to the cave, where it picks the solid. */
export function figureFor(name: FigureName, variant = 0): Figure {
  switch (name) {
    case 'ship': return ship;
    case 'sisyphus': return sisyphus;
    case 'cave': return cave(variant);
    case 'river': return river;
    case 'abyss': return abyss;
    case 'elements': return elements;
  }
}
