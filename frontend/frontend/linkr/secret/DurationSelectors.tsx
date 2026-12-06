import { useState } from "react";
import { describeSeconds, TTL_MAX, TTL_MIN, TTL_OPTIONS, VIEW_MAX, VIEW_MIN, VIEW_OPTIONS } from "./rules";

type Option = { label: string; seconds: number };
type Props = {
  id: string;
  legend: string;
  hint: string;
  options: readonly Option[];
  units: readonly Option[];
  min: number;
  max: number;
  value: number;
  onChange: (seconds: number) => void;
};

function DurationSelector({ id, legend, hint, options, units, min, max, value, onChange }: Props) {
  const [custom, setCustom] = useState(false);
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState(units[0]?.seconds ?? 1);
  const emit = (text: string, size: number) => {
    const n = Number(text);
    onChange(text.trim() !== "" && Number.isFinite(n) ? Math.round(n * size) : 0);
  };
  const invalid = custom && !(Number.isInteger(value) && value >= min && value <= max);
  return (
    <fieldset className="ls-field ls-duration">
      <legend>{legend}</legend>
      <p className="ls-hint">{hint}</p>
      <div className="ls-chips">
        {options.map((o) => (
          <button type="button" key={o.seconds} className={`ls-chip ${!custom && o.seconds === value ? "is-on" : ""}`} aria-pressed={!custom && o.seconds === value} onClick={() => { setCustom(false); onChange(o.seconds); }}>
            {o.label}
          </button>
        ))}
        <button type="button" className={`ls-chip ${custom ? "is-on" : ""}`} aria-pressed={custom} onClick={() => { setCustom(true); emit(amount, unit); }}>Custom</button>
      </div>
      {custom && (
        <div className="ls-custom">
          <label className="sr-only" htmlFor={`${id}-amount`}>{legend} custom amount</label>
          <input id={`${id}-amount`} className="ls-input" type="number" inputMode="numeric" min={1} step={1} value={amount} placeholder="Amount" aria-invalid={invalid} aria-describedby={`${id}-range`} onChange={(e) => { setAmount(e.target.value); emit(e.target.value, unit); }} />
          <label className="sr-only" htmlFor={`${id}-unit`}>{legend} custom unit</label>
          <select id={`${id}-unit`} className="ls-input" value={unit} onChange={(e) => { const u = Number(e.target.value); setUnit(u); emit(amount, u); }}>
            {units.map((u) => <option key={u.seconds} value={u.seconds}>{u.label}</option>)}
          </select>
          <p id={`${id}-range`} className={`ls-range ${invalid ? "is-error" : ""}`} role={invalid ? "alert" : undefined}>
            Between {describeSeconds(min)} and {describeSeconds(max)}.
          </p>
        </div>
      )}
    </fieldset>
  );
}

type Bound = { value: number; onChange: (seconds: number) => void };

export function LinkExpirationSelector({ value, onChange }: Bound) {
  return (
    <DurationSelector id="ls-ttl" legend="LINK EXPIRES AFTER" hint="How long an unread message waits. The clock starts as soon as the link is created."
      options={TTL_OPTIONS} units={[{ label: "minutes", seconds: 60 }, { label: "hours", seconds: 3600 }, { label: "days", seconds: 86400 }]}
      min={TTL_MIN} max={TTL_MAX} value={value} onChange={onChange} />
  );
}

export function SelfDestructTimerSelector({ value, onChange }: Bound) {
  return (
    <DurationSelector id="ls-view" legend="DISAPPEAR AFTER READING" hint="How long the reader can look at the message once they reveal it."
      options={VIEW_OPTIONS} units={[{ label: "seconds", seconds: 1 }, { label: "minutes", seconds: 60 }]}
      min={VIEW_MIN} max={VIEW_MAX} value={value} onChange={onChange} />
  );
}
