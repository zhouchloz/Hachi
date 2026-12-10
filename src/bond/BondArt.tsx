import { useId, useState } from 'react';
import { asset } from '../components/ui';
import { LAYERS, PAWS, SWATCH, pawFile, type PawId } from './paws';

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
/** The compatibility scene as three stacked layers: sky, pet paw, human hand. The names stay live text outside it. */
export function BondArt({ paw }: { paw: PawId }) {
  const [W, H] = LAYERS.canvas, h = LAYERS.hand.box, p = LAYERS.pawBox;
  const place = (b: number[]) => ({ left: pct(b[0], W), top: pct(b[1], H), width: pct(b[2] - b[0], W) });
  return (
    <div className="bondart" role="img" aria-label="A pet's paw and a human hand reaching toward each other under a golden star">
      <img className="bondart-bg" src={asset('scenes/bond/background.webp')} width={W} height={H} alt="" decoding="async" />
      <img className="bondart-layer" key={paw} style={place(p)} src={asset(pawFile(paw))} alt="" data-testid="bond-paw" data-paw={paw} decoding="async" />
      <img className="bondart-layer" style={place(h)} src={asset(`scenes/bond/${LAYERS.hand.file}`)} alt="" decoding="async" />
    </div>
  );
}
/** A small, quiet control for choosing a different paw. Closed by default. */
export function PawPicker({ value, suggested, onChange }: { value: PawId; suggested: PawId; onChange: (id: PawId | null) => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="pawpick">
      <button type="button" className="textlink onsky pawpick-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>Change paw</button>
      {open && (
        <div className="pawpick-row" id={id} role="radiogroup" aria-label="Paw colour">
          {PAWS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={value === p.id} aria-label={p.label + (p.id === suggested ? ' (suggested)' : '')} title={p.label} className="pawdot"
              style={{ background: `radial-gradient(circle at 50% 58%, ${SWATCH[p.id][1]} 0 30%, ${SWATCH[p.id][0]} 32%)` }} onClick={() => onChange(p.id === suggested ? null : p.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
/** Champagne-gold progress ring with the percentage in the middle. */
export function PercentRing({ value }: { value: number }) {
  const r = 52, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
  return (
    <div className="ring-pct" role="img" aria-label={`Compatibility ${v} percent, a symbolic Hachi index`} data-testid="bond-percent">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs><linearGradient id="champagne" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff3d6" /><stop offset=".5" stopColor="#e8c27a" /><stop offset="1" stopColor="#fde9b8" /></linearGradient></defs>
        <circle cx="60" cy="60" r={r} className="ring-track" />
        <circle cx="60" cy="60" r={r} className="ring-value" stroke="url(#champagne)" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 60 60)" />
      </svg>
      <span className="ring-num">{v}<small>%</small></span>
    </div>
  );
}
