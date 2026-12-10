import { useEffect, useRef, useState } from 'react';
import { LockIcon, Sheet } from '../components/Premium';
import { GlassButton } from '../components/ui';
import { useSession } from '../state/session';
import { loadPawChoice, pawFor } from '../bond/paws';
import { canShareFile, drawCompatibilityCard, drawFullReading, drawPersonalityCard, fileSafe, saveBlob, toBlob } from './render';

type CardKind = 'personality' | 'compatibility';

/** Image-first sharing: preview, then save a PNG or hand it to the device's own share menu. Hachi never posts anything itself. */
export function ShareModal({ initial, onClose }: { initial: CardKind; onClose: () => void }) {
  const { view, pet, owner, setPurchaseOpen } = useSession();
  const [kind, setKind] = useState<CardKind>(initial);
  const [hidePet, setHidePet] = useState(false);
  const [hideOwner, setHideOwner] = useState(false);
  const [preview, setPreview] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const petName = pet.name.trim() || view?.petName || '';
  const ownerName = owner.name.trim() || view?.ownerName || '';
  const premium = !!view?.premium;
  const compat = view?.compatibility ?? null;
  const compatAvailable = premium && !!compat;
  const paw = loadPawChoice() ?? pawFor(view?.species ?? 'dog', view?.summary?.personalityMatch);

  useEffect(() => {
    if (!view?.summary || !view.chart) return;
    let live = true;
    setPreview('');
    const draw = kind === 'compatibility' && compatAvailable
      ? drawCompatibilityCard({ ownerName: hideOwner ? null : ownerName || null, petName: hidePet ? null : petName || null, title: compat!.archetypeTitle, description: compat!.tagline, percent: compat!.percent, paw })
      : drawPersonalityCard({ petName: hidePet ? null : petName || null, archetype: view.summary.archetypeTitle, chart: view.chart!, portraitPath: view.summary.portrait?.path ?? null });
    draw.then((c) => { if (live) { canvas.current = c; setPreview(c.toDataURL('image/jpeg', 0.8)); } }).catch(() => live && setStatus('The image could not be drawn. Please try again.'));
    return () => { live = false; };
  }, [kind, hidePet, hideOwner, view, petName, ownerName, compatAvailable, compat, paw]);

  const stem = `hachi-${fileSafe(hidePet ? kind : petName || kind)}`;
  const name = `${stem}-${kind}.png`;
  /** Hands the files to the device's share menu when it accepts them; otherwise saves them. */
  const deliver = async (files: File[], share: boolean, saved: string) => {
    if (share && canShareFile(files[0]) && navigator.canShare?.({ files })) {
      try { await navigator.share({ files, title: 'Hachi' }); setStatus('Shared from your device\u2019s share menu.'); return; }
      catch (e) { if ((e as Error)?.name === 'AbortError') return; }
    }
    files.forEach((f) => saveBlob(f, f.name)); setStatus(saved);
  };
  const card = async (share: boolean) => {
    if (!canvas.current) return;
    setBusy(true);
    try { await deliver([new File([await toBlob(canvas.current)], name, { type: 'image/png' })], share, 'Image saved to your downloads.'); }
    catch { setStatus('The image could not be saved.'); }
    setBusy(false);
  };
  const full = async (share: boolean) => {
    if (!premium) { onClose(); setPurchaseOpen(true); return; }
    setBusy(true); setStatus('Painting your full reading...');
    try {
      const parts = await drawFullReading(view!, hidePet ? 'Your pet' : petName || 'Your pet', hideOwner ? null : ownerName || null, paw);
      const files: File[] = [];
      for (const [i, c] of parts.entries()) files.push(new File([await toBlob(c)], parts.length > 1 ? `${stem}-full-reading-${i + 1}-of-${parts.length}.png` : `${stem}-full-reading.png`, { type: 'image/png' }));
      await deliver(files, share, parts.length > 1 ? `Full reading saved as ${parts.length} images, in order.` : 'Full reading saved as one image.');
    } catch { setStatus('The full reading could not be created. Please try again.'); }
    setBusy(false);
  };
  const pickKind = (k: CardKind) => { if (k === 'compatibility' && !premium) { onClose(); setPurchaseOpen(true); return; } setKind(k); };
  const hasNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <Sheet title="Share" onClose={onClose} labelledBy="share-title">
      <div className="share">
        <div className="seg" role="group" aria-label="Card">
          <button type="button" aria-pressed={kind === 'personality'} onClick={() => pickKind('personality')}>Personality</button>
          <button type="button" aria-pressed={kind === 'compatibility'} onClick={() => pickKind('compatibility')} disabled={premium && !compat}>Compatibility{!premium && <> <LockIcon /></>}</button>
        </div>
        <div className="share-preview share-preview--feed" aria-busy={!preview}>
          {preview ? <img src={preview} alt={`Preview of the ${kind} card`} data-testid="share-preview" /> : <span className="help">Painting your card...</span>}
        </div>
        <div className="toggles">
          <label><input type="checkbox" checked={hidePet} onChange={(e) => setHidePet(e.target.checked)} /> Hide pet name</label>
          {kind === 'compatibility' && <label><input type="checkbox" checked={hideOwner} onChange={(e) => setHideOwner(e.target.checked)} /> Hide my name</label>}
        </div>
        <div className="share-actions">
          <GlassButton onClick={() => card(false)} disabled={busy || !preview}>Save Image</GlassButton>
          {hasNativeShare && <GlassButton quiet onClick={() => card(true)} disabled={busy || !preview}>Share</GlassButton>}
          <GlassButton quiet onClick={() => full(false)} disabled={busy}>Save Full Reading{!premium && <> <LockIcon /></>}</GlassButton>
          {hasNativeShare && premium && <GlassButton quiet onClick={() => full(true)} disabled={busy}>Share Full Reading</GlassButton>}
        </div>
        <p className="help">Images are PNG, 1080 pixels wide. Hachi does not post for you, and images never include birth details.</p>
        {status && <p className="note note--ink" role="status">{status}</p>}
      </div>
    </Sheet>
  );
}
