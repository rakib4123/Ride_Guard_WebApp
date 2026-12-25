'use client';

/** One choice out of a few, every option visible: glove-sized and one tap. */
export function Segmented<T extends string>({ value, options, onChange, label, labelOf }: {
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
  label: string;
  labelOf: (v: T) => string;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-2xl bg-panel2 p-1">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)}
          className={`min-h-12 flex-1 rounded-xl px-2 text-base font-semibold ${
            value === o ? 'bg-white text-signal shadow-soft ring-2 ring-signal' : 'text-text'}`}>
          {labelOf(o)}
        </button>
      ))}
    </div>
  );
}
