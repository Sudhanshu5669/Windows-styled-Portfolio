// How Mind Space turns five levels into one number. The weights are the ones in calcRes, in the app's addMood.dart.

export const LEVELS = [
  { name: 'Contentment', weight: 0.6 },
  { name: 'Excitement', weight: 0.4 },
  { name: 'Low mood', weight: -0.4 },
  { name: 'Anxiety', weight: -0.3 },
  { name: 'Frustration', weight: -0.3 },
] as const;

export const MOST = 10;

export const score = (levels: readonly number[]) => LEVELS.reduce((sum, { weight }, i) => sum + weight * levels[i], 0);
