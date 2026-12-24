/** The projects that somebody has drawn a shape for, by the address of their page. `SHAPES` in shapes.ts has the same order. */
export const DRAWN = ['claims-automation', 'voicebot-pipeline', 'applier-2', 'devstory', 'auto-slop'] as const;

/** Which shape belongs to a project, if it has one. */
export function shapeOf(slug: string): number | undefined {
  const index = (DRAWN as readonly string[]).indexOf(slug);
  return index < 0 ? undefined : index;
}
