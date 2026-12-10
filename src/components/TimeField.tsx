import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ClockIcon, GlassButton } from './ui';
import { Sheet } from './Premium';

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));

/** One scrolling column of the picker. Arrow keys move the selection; the chosen row is kept centred. */
function Wheel({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current, el = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (box && el) box.scrollTop = el.offsetTop - (box.clientHeight - el.offsetHeight) / 2; // set directly: no smooth scroll, so reduced motion is respected
  }, [value]);
  // scrolling picks: when the column comes to rest, the row nearest the centre becomes the selection
  const timer = useRef<number>();
  const onScroll = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const box = ref.current; if (!box) return;
      const mid = box.scrollTop + box.clientHeight / 2;
      let best = value, dist = Infinity;
      for (const el of box.querySelectorAll<HTMLElement>('[role="option"]')) { const d = Math.abs(el.offsetTop + el.offsetHeight / 2 - mid); if (d < dist) { dist = d; best = el.textContent ?? value; } }
      if (best !== value) onChange(best);
    }, 140);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const step = (d: number) => onChange(options[(options.indexOf(value) + d + options.length) % options.length]);
  return (
    <div className="wheel-col">
      <p className="overline" id={`wheel-${label}`}>{label}</p>
      <div className="wheel" ref={ref} onScroll={onScroll} role="listbox" tabIndex={0} aria-labelledby={`wheel-${label}`} aria-activedescendant={`wheel-${label}-${value}`}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); step(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); } else if (e.key === 'Home') { e.preventDefault(); onChange(options[0]); } else if (e.key === 'End') { e.preventDefault(); onChange(options[options.length - 1]); } }}>
        {options.map((o) => <div key={o} id={`wheel-${label}-${o}`} role="option" aria-selected={o === value} className="wheel-opt" onClick={() => onChange(o)}>{o}</div>)}
      </div>
    </div>
  );
}

/**
 * Birth time picker: tap the field, scroll the hour and minute columns, 24-hour clock.
 * The value is "HH:MM" or "" when the time is unknown. Nothing is ever filled in for the user.
 */
export function TimeField({ id, label, hideLabel, value, onChange, hint, placeholder = 'Birth time (optional)' }: { id: string; label: string; hideLabel?: boolean; value: string; onChange: (v: string) => void; hint?: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  const [h, setH] = useState(m?.[1] ?? '12');
  const [min, setMin] = useState(m?.[2] ?? '00');
  const titleId = useId();
  const close = useCallback(() => setOpen(false), []); // stable, so the sheet keeps focus where the user put it
  const show = () => { setH(m?.[1] ?? '12'); setMin(m?.[2] ?? '00'); setOpen(true); };
  return (
    <div className="fieldwrap">
      <label className={hideLabel ? 'sr-only' : 'label'} htmlFor={id}>{label}</label>
      <button type="button" id={id} className={'field field--button' + (value ? '' : ' is-empty')} aria-haspopup="dialog" aria-describedby={hint ? `${id}-hint` : undefined} onClick={show}>
        <ClockIcon /><span data-testid={`${id}-value`}>{value || placeholder}</span>
      </button>
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {open && (
        <Sheet onClose={close} labelledBy={titleId}>
          <h2 className="heading center" id={titleId}>{label.replace(/\s*\(optional\)/, '')}</h2>
          <p className="help center">24-hour clock. Scroll or tap to choose.</p>
          <div className="wheels">
            <Wheel label="Hour" options={HOURS} value={h} onChange={setH} />
            <span className="wheel-sep" aria-hidden="true">:</span>
            <Wheel label="Minute" options={MINUTES} value={min} onChange={setMin} />
          </div>
          <p className="wheel-now center" aria-live="polite">{h}:{min}</p>
          <div className="cta stack">
            <GlassButton onClick={() => { onChange(`${h}:${min}`); setOpen(false); }}>Set time</GlassButton>
            <button type="button" className="textlink" onClick={() => { onChange(''); setOpen(false); }}>I don't know the time</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
