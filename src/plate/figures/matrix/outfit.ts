import { limbsOf, shape, Sheet, type Limb } from '../../limb';
import { mix } from '../../maths';
import { LONG, type Curve } from '../../rig';
import type { Stipple } from '../../stipple';
import { drawCat, still } from './cat';
import { COLUMNS, hang, ROWS, show, skirt } from './coat';
import { TALL } from './course';
import { BLACK, BODY, CLOTH, GAP, GLASSES, HAIR, SHADED, SKIN } from './parts';
import { arms, head, legs, POSES, rig, shoes, take, torso } from './runner';

// What they look like: a long black coat, black trousers, black shoes, short hair and sunglasses.

/** Half the width and half the depth of everything, in heights of a person. */
const TORSO = shape([[0, 0.084, 0.064], [1, 0.074, 0.056], [2, 0.095, 0.07], [2.65, 0.106, 0.062], [3, 0.076, 0.05], [3.3, 0.034, 0.037], [4, 0.03, 0.034]], TALL);
const HEAD = shape([[0, 0.018, 0.03], [0.12, 0.029, 0.045], [0.4, 0.038, 0.056], [0.65, 0.043, 0.063], [0.86, 0.035, 0.052], [1, 0.013, 0.019]], TALL);
const ARM = shape([[0, 0.037], [0.2, 0.041], [1, 0.034], [2, 0.03], [2.06, 0.018], [2.5, 0.021], [3, 0.011]], TALL);
const LEG = shape([[0, 0.06], [0.4, 0.056], [1, 0.041], [1.4, 0.038], [2, 0.027]], TALL);
const SHOE = shape([[0, 0.026], [0.5, 0.027], [1, 0.018]], TALL);

/** Everybody stands on the spot, in the units of the drawing. That's how the dots are laid out. */
function stand(): void {
  hang(take(POSES.stand, { x: 0, y: 0, z: 0 }));
  show();
  still();
  const { joints } = rig;
  for (let i = 0; i < joints.length; i++) if (i % 4 !== 3) joints[i] *= TALL;
}

/** Hides a little of what is right next to a limb. That leaves a gap between two of them where one is in front of the other. */
const clear = (limb: Limb, from: number, to: number) => {
  for (const side of [-1, 1]) limb.mark(t => [side * (limb.shape(from + (to - from) * t)[0] + 0.009), from + (to - from) * t, 0], { tone: GAP, hide: 0.018, gap: 0.011 });
};

export function dress(s: Stipple): void {
  stand();
  const limb = limbsOf(s, rig), hide = 0.03;
  const body = limb(torso, TORSO, BODY);
  body.fill(0, 3.2, 11000, { tone: BLACK, hide, sliding: true });
  body.fill(3.3, 4, 20000, { tone: SKIN, hide, sliding: true });
  body.edge(0.1, 3.05);
  drawHead(s, limb(head, HEAD, BODY), head);
  arms.forEach((curve, i) => {
    const arm = limb(curve, ARM, BODY), tone = i ? SHADED : BLACK;
    arm.fill(0, 2.02, 11000, { tone, hide });
    arm.fill(2.05, 3, 26000, { tone: SKIN, hide });
    arm.edge(0, 3);
    clear(arm, 0.15, 3);
  });
  legs.forEach((curve, i) => {
    const leg = limb(curve, LEG, BODY), shoe = limb(shoes[i], SHOE, BODY), tone = i ? SHADED : BLACK;
    leg.fill(0, 2, 11000, { tone, hide });
    leg.edge(0.2, 2);
    clear(leg, 0.3, 2);
    shoe.fill(0, 1, 16000, { tone, hide });
    shoe.edge(0, 1);
  });
  for (let i = 0; i < COLUMNS - 1; i++) {
    const cloth = new Sheet(s, rig, [skirt[i], skirt[i + 1]], CLOTH);
    cloth.fill(0, ROWS - 1, 11000, { tone: BLACK, hide: 0.05 });
    cloth.trace(t => [ROWS - 1, t * 2 - 1]);
    // Its edges in front, and a few folds.
    if (i === 0) cloth.trace(t => [t * (ROWS - 1), -1]);
    if (i === COLUMNS - 2) cloth.trace(t => [t * (ROWS - 1), 1]);
  }
  drawCat(s);
}

/** Seen from in front it's a face with sunglasses, and from behind it's hair. */
function drawHead(s: Stipple, skull: Limb, { id }: Curve): void {
  skull.edge(0.02, 0.99);
  clear(skull, 0.02, 0.98);
  const ROUND = 26, HIGH = 15;
  for (let row = 0; row < HIGH; row++) {
    const u = (row + 0.5) / HIGH, [w, d] = skull.shape(u);
    for (let i = 0; i < ROUND; i++) {
      // How far around it is: 0 is in front.
      const angle = ((i + (row % 2) / 2) / ROUND) * 2 * Math.PI, x = Math.sin(angle), z = Math.cos(angle), front = Math.abs(angle > Math.PI ? 2 * Math.PI - angle : angle);
      const glasses = front < 1.45 && u > 0.5 && u < 0.67, hair = u > (front < 0.9 ? 0.82 : front < 1.45 ? mix(0.82, 0.62, (front - 0.9) / 0.55) : front < 1.75 ? 0.36 : 0.14);
      s.dot(BODY, rig.find(head, x * w, u, z * d), {
        tone: glasses ? GLASSES : hair ? HAIR : SKIN, hide: 0.028, order: id, n: [x, 0, z], store: [x * w, u / LONG, z * d],
      });
    }
  }
}

