import { useCallback, useId, useState } from 'react';
import { GlassButton, asset } from '../components/ui';
import { Sheet } from '../components/Premium';
import { LAYERS, PAW, pawFile, pawsFor, type PawId } from './paws';

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
/** The compatibility scene as three stacked layers: celestial sky, pet paw from the left, human hand from the right. Names stay live text outside it. */
export function BondArt({ paw }: { paw: PawId }) {
  const [W, H] = LAYERS.canvas, h = LAYERS.hand.box, p = PAW[paw];
  const place = (b: number[]) => ({ left: pct(b[0], W), top: pct(b[1], H), width: pct(b[2] - b[0], W) });
  return (
    <div className="bondart" role="img" aria-label="A pet's paw and a human hand reaching toward each other under a golden star">
      <img className="bondart-bg" src={asset('scenes/bond/background.webp')} width={W} height={H} alt="" decoding="async" />
      <img className="bondart-layer" key={paw} style={place(p.box)} src={asset(pawFile(paw))} width={p.px[0]} height={p.px[1]} alt="" data-testid="bond-paw" data-paw={paw} decoding="async" />
      <img className="bondart-layer" style={place(h)} src={asset(`scenes/bond/${LAYERS.hand.file}`)} alt="" decoding="async" />
    </div>
  );
}
/** "Customize Paw": a quiet link that opens a frosted panel with the paws for this species. Optional, free, changes only the picture. */
export function PawPicker({ species, value, onChange }: { species: string; value: PawId; onChange: (id: PawId) => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const titleId = useId();
  const options = pawsFor(species);
  return (
    <div className="pawpick">
      <button type="button" className="textlink onsky pawpick-toggle" aria-haspopup="dialog" onClick={() => setOpen(true)}>Customize Paw</button>
      {open && (
        <Sheet onClose={close} labelledBy={titleId}>
          <h2 className="heading center" id={titleId}>Customize Paw</h2>
          <p className="help center">Choose the paw most like your pet. It only changes the picture.</p>
          <BondArt paw={value} />
          <div className="pawgrid" role="radiogroup" aria-labelledby={titleId}>
            {options.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={value === p.id} className="pawtile" onClick={() => onChange(p.id)}>
                <img src={asset(pawFile(p.id))} width={p.px[0]} height={p.px[1]} alt="" decoding="async" />
                <span>{options.length > 6 ? `${p.species === 'dog' ? 'Dog' : 'Cat'}: ${p.label}` : p.label}</span>
              </button>
            ))}
          </div>
          <div className="cta stack"><GlassButton onClick={close}>Done</GlassButton></div>
        </Sheet>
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
