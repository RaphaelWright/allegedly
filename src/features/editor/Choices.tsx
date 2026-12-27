"use client";

/** A row of buttons with one picked. */
export function Choices<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <fieldset className="choices">
      <legend>{label}</legend>
      {(Object.keys(options) as T[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onPick(key)}
        >
          {options[key]}
        </button>
      ))}
    </fieldset>
  );
}
