import { useEffect, useId, useRef, useState } from 'react';
import { PinIcon } from './ui';
import { resolvePlace, searchPlaces, type Place } from '../places/places';

interface Props { id: string; label: string; hideLabel?: boolean; placeholder: string; text: string; place: Place | null; onChange: (text: string, place: Place | null) => void }
/**
 * Birthplace with suggestions from the bundled city list. Choosing a suggestion fixes the time zone
 * used for the chart. Text that matches no city is kept but flagged, and the chart then makes no
 * time-zone assumption at all.
 */
export function PlaceField({ id, label, hideLabel, placeholder, text, place, onChange }: Props) {
  const [options, setOptions] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const seq = useRef(0);
  const unresolved = text.trim() !== '' && !place;

  useEffect(() => {
    if (place || text.trim().length < 2) { setOptions([]); return; }
    const mine = ++seq.current;
    const t = setTimeout(() => { searchPlaces(text).then((r) => { if (seq.current === mine) { setOptions(r); setActive(-1); } }); }, 120);
    return () => clearTimeout(t);
  }, [text, place]);

  const choose = (p: Place) => { onChange(p.label, p); setOpen(false); setOptions([]); };
  const onBlur = () => { setTimeout(() => setOpen(false), 120); if (unresolved) resolvePlace(text).then((p) => p && onChange(p.label, p)); };
  const showList = open && options.length > 0;
  const hint = place ? `Time zone: ${place.timeZone.replace(/_/g, ' ')}. Clock changes for daylight saving are applied.`
    : unresolved ? 'We don’t know that place yet. Pick a suggestion, or leave this blank.'
    : 'Sets the time zone for the birth time. Leave blank if unknown.';
  return (
    <div className="fieldwrap combo">
      <label className={hideLabel ? 'sr-only' : 'label'} htmlFor={id}>{label}</label>
      <div className="field">
        <PinIcon />
        <input id={id} role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined} aria-describedby={`${id}-hint`}
          autoComplete="off" maxLength={80} placeholder={placeholder} value={text}
          onChange={(e) => { onChange(e.target.value, null); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={onBlur}
          onKeyDown={(e) => {
            if (!showList) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % options.length); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? options.length - 1 : a - 1)); }
            else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(options[active]); }
            else if (e.key === 'Escape') setOpen(false);
          }} />
      </div>
      {showList && (
        <ul className="combo-list" id={listId} role="listbox" aria-label={`${label} suggestions`}>
          {options.map((p, i) => (
            <li key={p.label + p.timeZone} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); choose(p); }}>{p.label}</li>
          ))}
        </ul>
      )}
      <p id={`${id}-hint`} className={'hint' + (unresolved ? ' hint--warn' : '')}>{hint}</p>
    </div>
  );
}
