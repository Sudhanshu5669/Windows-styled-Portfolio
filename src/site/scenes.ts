import type { SceneName } from '../plate/figures';

/** Which drawing goes with a page. */
export interface Scene {
  figure: SceneName;
  /** True when the drawing should just scroll away, so it does not distract from reading. */
  passing?: boolean;
}

export const SCENES: Record<string, Scene> = {
  '/': { figure: 'ship' },
  '/experience': { figure: 'sisyphus' },
  '/projects': { figure: 'cave' },
  '/blogs': { figure: 'river' },
};

export const LOST: Scene = { figure: 'abyss' };

export const CAPTIONS: Record<SceneName, { title: string; text: string }> = {
  ship: {
    title: 'The Ship of Theseus',
    text: 'Every plank gets replaced, one at a time. When the last one goes, is it still the same ship?',
  },
  sisyphus: {
    title: 'Sisyphus',
    text: 'The boulder always rolls back down. Camus said we must imagine him happy.',
  },
  cave: {
    title: 'Plato’s cave',
    text: 'The prisoners have only ever seen shadows, so they take them for the real thing.',
  },
  river: {
    title: 'Heraclitus’ river',
    text: 'You can’t step into the same river twice. It has moved on, and so have you.',
  },
  abyss: {
    title: 'Nietzsche’s abyss',
    text: 'If you gaze long into an abyss, the abyss also gazes into you.',
  },
};
