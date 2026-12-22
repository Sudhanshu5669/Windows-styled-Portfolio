import type { SceneName } from './figures';
import { bowed, HEADS } from './figures/krishna';
import { nowShowing } from './figures/monitor';
import { BEAT, PLANKS } from './figures/ship';
import { trips } from './figures/sisyphus';

/** The line under a drawing that changes while you watch. */
export function noteFor(figure: SceneName, time: number): string {
  switch (figure) {
    case 'monitor':
      return nowShowing().note;
    case 'krishna':
      return bowed() < HEADS
        ? `${bowed()} of ${HEADS} heads have bowed. Press and hold to speed up the dance.`
        : `All ${HEADS} heads have bowed.`;
    case 'ship': {
      const planks = Math.min(PLANKS, Math.floor(time / BEAT));
      return planks < PLANKS
        ? `${planks} of ${PLANKS} planks replaced since you arrived.`
        : `All ${PLANKS} planks replaced since you arrived.`;
    }
    case 'sisyphus':
      return `Trip ${trips() + 1} up the hill. Press and hold to help.`;
    case 'cave':
      // Only the projects page has something to point at, and only a cursor can point.
      return document.querySelector('[data-solid]') && matchMedia('(hover: hover)').matches
        ? 'Point at a project to hold its shape up to the fire.'
        : '';
    case 'river':
      return 'Keep watching. Things float past.';
    case 'abyss':
      return 'Press and hold if you’d rather it didn’t look.';
  }
}
