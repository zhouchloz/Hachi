import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

const Svg = ({ children }: { children: ReactNode }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{children}</svg>;
export const ArrowIcon = () => <Svg><path d="M5 12h14M13 6l6 6-6 6" /></Svg>;
export const CalendarIcon = () => <Svg><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></Svg>;
export const ClockIcon = () => <Svg><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Svg>;
export const PinIcon = () => <Svg><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Svg>;
/** Share: a tray with an arrow rising out of it. */
export const ShareIcon = () => <Svg><path d="M12 15V4M8 7.500l4-4 4 4" /><path d="M6 11.500H5a1.500 1.500 0 0 0-1.500 1.500v6A1.500 1.500 0 0 0 5 20.500h14a1.500 1.500 0 0 0 1.500-1.500v-6a1.500 1.500 0 0 0-1.500-1.500h-1" /></Svg>;
export const UserIcon = () => <Svg><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></Svg>;

export function Sparkle({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={'sparkle ' + className} style={style} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 0c.7 7.2 4.8 11.3 12 12-7.2.7-11.3 4.800-12 12-.7-7.2-4.800-11.3-12-12 7.2-.7 11.3-4.800 12-12z" />
    </svg>
  );
}

export function GlassButton({ quiet, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { quiet?: boolean }) {
  return <button className={`btn${quiet ? ' btn--quiet' : ''} ${className}`} {...rest}>{children}</button>;
}
/** Icon-only share button for the top bar. The label is for assistive tech and the tooltip only. */
export function ShareButton({ onClick, label = 'Share' }: { onClick: () => void; label?: string }) {
  return <button type="button" className="back share-btn" onClick={onClick} aria-label={label} title={label}><ShareIcon /></button>;
}
export function BackButton({ onClick, label = 'Back' }: { onClick: () => void; label?: string }) {
  return <button type="button" className="back" onClick={onClick} aria-label={label}><Svg><path d="M15 5l-7 7 7 7" /></Svg></button>;
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> { id: string; label: string; hideLabel?: boolean; icon?: ReactNode; hint?: string; error?: string | null }
/** A labelled glass input. The label is always present for assistive tech, even when visually hidden. */
export function Field({ id, label, hideLabel, icon, hint, error, ...input }: FieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="fieldwrap">
      <label className={hideLabel ? 'sr-only' : 'label'} htmlFor={id}>{label}</label>
      <div className={'field' + (error ? ' field--error' : '')}>
        {icon}
        <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      </div>
      {error ? <p id={`${id}-error`} className="hint hint--error" role="alert">{error}</p> : hint ? <p id={`${id}-hint`} className="hint">{hint}</p> : null}
    </div>
  );
}

export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  const id = 'seg-' + label.toLowerCase().replace(/\W+/g, '-');
  return (
    <div className="fieldwrap">
      <span className="label" id={id}>{label}</span>
      <div className="seg" role="group" aria-labelledby={id}>
        {options.map((o) => <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)}>{o}</button>)}
      </div>
    </div>
  );
}

/** The dusk sky every screen sits on. Decorative layers are hidden from assistive tech. */
export function Sky({ children, mountains }: { children: ReactNode; mountains?: boolean }) {
  return (
    <div className="sky">
      <div className="stars" aria-hidden="true" />
      <div className="cloud c1" aria-hidden="true" /><div className="cloud c2" aria-hidden="true" />
      {mountains && <img className="mountains" src={asset('scenes/mountains.png')} alt="" decoding="async" />}
      {children}
    </div>
  );
}
export function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="meter">
      <span>{label}</span>
      <span className="pips" role="img" aria-label={`${value} out of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= value ? 'on' : ''} />)}</span>
      <b aria-hidden="true">{value}/5</b>
    </div>
  );
}
export const DISCLAIMER = 'Hachi readings are symbolic and for entertainment. They are not evidence of your pet’s actual ancestry, breed, behavior, health or future.';
/** Balanced wrapping: two even lines on a phone, never a short orphaned last line. */
export const Disclaimer = () => <p className="disclaimer">{DISCLAIMER}</p>;

/** Resolves a path under public/assets for both the Vercel build and the relative-path preview build. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}assets/${path}`;
