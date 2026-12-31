import type { MarginName, SceneName } from '../plate/figures';

/** A drawing on a page. */
export interface Scene {
  figure: SceneName;
  /** True when it has a box of its own beside the title. The others spread out behind it. */
  boxed?: boolean;
  /** True when the drawing should just scroll away, so it does not distract from reading. */
  passing?: boolean;
  /** Which shape is held up to the fire in the cave. Pointing at a project changes it. */
  shape?: number;
  /** True when it closes the page, after all the text, instead of standing next to the title. */
  last?: boolean;
  /** True when the camera never stands still, so that even a short pause would show. */
  film?: boolean;
}

/** The drawings on every page, from top to bottom. */
export const SCENES: Record<string, readonly Scene[]> = {
  '/': [{ figure: 'monitor', boxed: true }, { figure: 'krishna', last: true }],
  '/experience': [{ figure: 'banyan' }, { figure: 'onward', last: true, film: true }],
  '/projects': [{ figure: 'cave' }, { figure: 'matrix', last: true }],
  '/blogs': [{ figure: 'river' }, { figure: 'monkeys', last: true }],
  '/behind-the-code': [{ figure: 'vishwaroop', film: true }, { figure: 'warriors', last: true, film: true }],
};

export const LOST: readonly Scene[] = [{ figure: 'abyss' }];

/** What stands in the margins of a page while no drawing is in sight. On the projects page that's a shape for every project. */
export const marginOf = (path: string): MarginName => (path === '/projects' ? 'projects' : 'desk');

export const CAPTIONS: Record<SceneName, { title: string; text: string }> = {
  monitor: {
    title: 'Under the screen',
    text: 'One line of code, and everything it stands on. Press it to go a layer deeper.',
  },
  krishna: {
    title: 'Krishna on Kaliya',
    text: 'The serpent had poisoned the river. Krishna danced on every head that wouldn’t bow, and then he let him go.',
  },
  ship: {
    title: 'The Ship of Theseus',
    text: 'Every plank gets replaced, one at a time. When the last one goes, is it still the same ship?',
  },
  banyan: {
    title: 'The banyan',
    text: 'Every root that reaches the ground becomes a trunk. What it’s been through ends up carrying it.',
  },
  cave: {
    title: 'Plato’s cave',
    text: 'The prisoners have only ever seen shadows, so they take them for the real thing.',
  },
  river: {
    title: 'Heraclitus’ river',
    text: 'You can’t step into the same river twice. It has moved on, and so have you.',
  },
  monkeys: {
    title: 'Infinite monkeys',
    text: 'Give them infinite typewriters, and one of them types a word. Then a sentence. Then your favourite novel.',
  },
  matrix: {
    title: 'The Matrix',
    text: 'The cave again, 2,400 years later and with better graphics. Everybody falls the first time.',
  },
  vishwaroop: {
    title: 'Vishwaroop',
    text: 'Arjun asked to see his real form. It was everything at once, us included, so he asked him to change back.',
  },
  warriors: {
    title: 'Ten thousand days',
    text: 'A thousand days of practice to forge, said Musashi, and ten thousand to refine. Then Arjun, Achilles, Hanuman and Lancelot: nobody here is in a hurry.',
  },
  onward: {
    title: 'One more step',
    text: 'It storms, it burns, it’s Monday. Whoever it is, and whatever is in the way, it’s always the same step.',
  },
  abyss: {
    title: 'Nietzsche’s abyss',
    text: 'If you gaze long into an abyss, the abyss also gazes into you.',
  },
};
