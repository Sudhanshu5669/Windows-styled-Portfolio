import { DIAGRAMS, type Spec } from './diagrams';
import { BODY, inWords, LABEL, type Line, plan, type Placed, type Plan, sketch, TITLE } from './layout';

// Draws a diagram as SVG while the site is being built, so it needs no JavaScript. Its lines are rows of dots that move
// the way the data goes (see site.css).

const HEAD = 7;

/** The way a line goes when it arrives. */
function arrival({ points }: Line): [number, number] {
  const [[ax, ay], [bx, by]] = points.slice(-2);
  return [Math.sign(bx - ax), Math.sign(by - ay)];
}

function Lines({ lines, head = HEAD }: { lines: Line[]; head?: number }) {
  return lines.map(line => {
    const [dx, dy] = arrival(line), [x, y] = line.points.at(-1)!;
    const path = [...line.points.slice(0, -1), [x - dx * head, y - dy * head]];
    return (
      <g key={`${line.from} ${line.to}`}>
        <path className="diagram-line" d={`M${path.map(point => point.join(' ')).join('L')}`} />
        <path className="diagram-head" d={`M${x} ${y}l${-dx * head - dy * head * 0.62} ${-dy * head - dx * head * 0.62}l${dy * head * 1.24} ${dx * head * 1.24}z`} />
      </g>
    );
  });
}

function Shape({ box: { x, y, w, h, kind, main }, lid }: { box: Placed; lid: number }) {
  const className = `diagram-box${main ? ' diagram-main' : ''}${kind === 'outside' ? ' diagram-outside' : ''}`;
  if (kind !== 'store') return <rect className={className} x={x} y={y} width={w} height={h} />;
  const arc = (way: number) => `a${w / 2} ${lid} 0 0 ${way} `;
  return (
    <>
      <path className={className} d={`M${x} ${y + lid}${arc(1)}${w} 0v${h - 2 * lid}${arc(1)}${-w} 0z`} />
      <path className={`${className} diagram-lid`} d={`M${x} ${y + lid}${arc(0)}${w} 0`} />
    </>
  );
}

function Words({ box: { x, y, w, h, title, body, kind } }: { box: Placed }) {
  const height = title.length * TITLE.line + body.length * BODY.line;
  const top = y + (h - height) / 2 + (kind === 'store' ? 4 : 0) - 5, below = top + title.length * TITLE.line;
  return (
    <>
      {title.map((text, i) => <text key={`t${text}`} className="diagram-title" x={x + w / 2} y={top + (i + 1) * TITLE.line} fontSize={TITLE.size}>{text}</text>)}
      {body.map((text, i) => <text key={text} x={x + w / 2} y={below + (i + 1) * BODY.line} fontSize={BODY.size}>{text}</text>)}
    </>
  );
}

function Drawing({ drawn: { width, height, boxes, lines }, about, className }: { drawn: Plan; about: string; className: string }) {
  return (
    <svg className={`diagram-drawing ${className}`} viewBox={`-1 -1 ${width + 2} ${height + 2}`} role="img" aria-label={about}>
      <Lines lines={lines} />
      {boxes.map(box => <g key={box.id}><Shape box={box} lid={7} /><Words box={box} /></g>)}
      {lines.map(({ from, to, label }) => label && (
        <text key={`${from} ${to}`} className="diagram-label" x={label.x} y={label.y} style={{ textAnchor: label.anchor }} fontSize={LABEL}>{label.text}</text>
      ))}
    </svg>
  );
}

export const WIDE = 672, NARROW = 348;

/** One for wide screens and one for phones. Only one of them is ever shown. */
export default function Diagram({ name, caption }: { name: string; caption: string }) {
  const spec: Spec | undefined = DIAGRAMS[name];
  if (!spec) throw new Error(`src/projects/diagrams.ts has no diagram called "${name}"`);
  const about = inWords(spec);
  return (
    <figure className="exhibit">
      <Drawing drawn={plan(spec, spec.wide, WIDE)} about={about} className="diagram-wide" />
      <Drawing drawn={plan(spec, spec.narrow, NARROW)} about={about} className="diagram-narrow" />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** The small one, without words. */
export function Thumbnail({ name }: { name: string }) {
  const spec = DIAGRAMS[name], { width, height, boxes, lines } = sketch(spec, 168, 105, 11);
  return (
    <svg className="thumbnail" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <Lines lines={lines} head={3.4} />
      {boxes.map(box => <Shape key={box.id} box={box} lid={3} />)}
    </svg>
  );
}
