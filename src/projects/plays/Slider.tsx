interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** What it says next to the label, if that isn't just the number. */
  says?: string;
  onChange(value: number): void;
}

export default function Slider({ label, value, min, max, step = 1, says, onChange }: Props) {
  return (
    <label className="slider">
      <span>{label}</span>
      <output>{says ?? value}</output>
      <input type="range" {...{ min, max, step, value }} aria-valuetext={says} onChange={e => onChange(Number(e.target.value))} />
    </label>
  );
}
