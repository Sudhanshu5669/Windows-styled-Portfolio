// Every way to combine a few made-up models, for the page about the voicebot. None of these numbers belong to a real one.

interface Model {
  name: string;
  /** Milliseconds. */
  delay: number;
  /** Cents for a minute of talking. */
  cost: number;
  /** From 1 to 10. */
  quality: number;
}

const models = (...rows: [delay: number, cost: number, quality: number][]): Model[] =>
  rows.map(([delay, cost, quality], i) => ({ name: 'ABCDEFG'[i], delay, cost, quality }));

export const STEPS: { name: string; models: Model[] }[] = [
  { name: 'Speech to text', models: models([140, 0.9, 8], [210, 0.5, 7], [90, 1.3, 7], [320, 0.3, 6], [180, 1.6, 9], [260, 0.7, 8], [120, 0.4, 4]) },
  { name: 'LLM', models: models([420, 1.4, 8], [190, 0.6, 6], [760, 2.6, 10], [300, 1.1, 7], [540, 0.9, 8], [150, 0.3, 4]) },
  { name: 'Text to speech', models: models([160, 1.2, 8], [280, 2.4, 10], [110, 0.8, 6], [220, 0.6, 7], [90, 1.9, 8], [350, 0.4, 5]) },
];

export interface Voicebot extends Omit<Model, 'name'> {
  /** The name of the model for each step. */
  names: string[];
}

export const VOICEBOTS: Voicebot[] = STEPS.reduce<Voicebot[]>(
  (soFar, step) => soFar.flatMap(bot => step.models.map(model => ({
    names: [...bot.names, model.name],
    delay: bot.delay + model.delay,
    cost: bot.cost + model.cost,
    // It's only as good as its weakest step.
    quality: Math.min(bot.quality, model.quality),
  }))),
  [{ names: [], delay: 0, cost: 0, quality: 10 }],
);

export const fits = (bot: Voicebot, delay: number, quality: number) => bot.delay <= delay && bot.quality >= quality;

/** The cheapest one that is fast and good enough, or undefined if there is none. */
export const cheapest = (delay: number, quality: number): Voicebot | undefined =>
  VOICEBOTS.filter(bot => fits(bot, delay, quality)).sort((a, b) => a.cost - b.cost || a.delay - b.delay)[0];
