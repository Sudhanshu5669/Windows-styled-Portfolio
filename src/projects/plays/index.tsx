import type { ComponentType } from 'react';
import Chunks from './Chunks';
import Day from './Day';
import Fusion from './Fusion';
import Mood from './Mood';
import Replay from './Replay';
import Rooms from './Rooms';
import Spring from './Spring';
import Voices from './Voices';
import Workers from './Workers';

/** What you can play with on the project pages. Each does the same sums as the project it's about, or says that it's made up. */
export const PLAYS: Record<string, ComponentType> = {
  workers: Workers, voices: Voices, fusion: Fusion, replay: Replay, day: Day, chunks: Chunks, mood: Mood, rooms: Rooms, spring: Spring,
};

export default function Play({ name, caption }: { name: string; caption: string }) {
  const Exhibit = PLAYS[name];
  if (!Exhibit) throw new Error(`src/projects/plays has nothing called "${name}"`);
  return (
    <figure className="exhibit">
      <div className="play"><Exhibit /></div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
