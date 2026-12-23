'use client';

import { useState } from 'react';
import Slider from './Slider';
import { cheapest, fits, STEPS, type Voicebot, VOICEBOTS } from './voicebots';

const WIDTH = 600, HEIGHT = 230, EDGE = 9;
const range = (of: number[]) => [Math.min(...of), Math.max(...of)] as const;
const [FAST, SLOW] = range(VOICEBOTS.map(bot => bot.delay)), [CHEAP, DEAR] = range(VOICEBOTS.map(bot => bot.cost));

const x = (delay: number) => EDGE + ((delay - FAST) / (SLOW - FAST)) * (WIDTH - 2 * EDGE);
const y = (cost: number) => HEIGHT - EDGE - ((cost - CHEAP) / (DEAR - CHEAP)) * (HEIGHT - 2 * EDGE);

export default function Voices() {
  const [delay, setDelay] = useState(800), [quality, setQuality] = useState(7);
  const best = cheapest(delay, quality), left = VOICEBOTS.filter(bot => fits(bot, delay, quality)).length;
  // The later a dot is drawn, the further it is in front.
  const front = (bot: Voicebot) => (bot === best ? 2 : fits(bot, delay, quality) ? 1 : 0);
  return (
    <>
      <div className="play-sliders">
        <Slider label="Answers within" min={350} max={1400} step={50} value={delay} says={`${(delay / 1000).toFixed(2)} seconds`} onChange={setDelay} />
        <Slider label="At least this good" min={4} max={9} value={quality} says={`${quality} out of 10`} onChange={setQuality} />
      </div>
      <div className="play-plot">
        <span>More expensive ↑</span>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${left} of ${VOICEBOTS.length} combinations are fast and good enough`}>
          {[...VOICEBOTS].sort((a, b) => front(a) - front(b)).map(bot => (
            <circle
              key={bot.names.join('')} cx={x(bot.delay).toFixed(1)} cy={y(bot.cost).toFixed(1)} r={bot === best ? 8 : 3.6}
              className={[undefined, 'play-fits', 'play-best'][front(bot)]}
            />
          ))}
        </svg>
        <span>Slower →</span>
      </div>
      <p role="status">
        {best
          ? <>{left} of {VOICEBOTS.length} are left. The cheapest costs <strong>{best.cost.toFixed(1)} cents a minute</strong>: {STEPS.map((step, i) => `${step.name} ${best.names[i]}`).join(', ')}.</>
          : 'None of them can do that. Give them a little more time, or be less strict.'}
      </p>
    </>
  );
}
