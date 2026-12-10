import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { ApiError, PREVIEW } from '../lib/api';
import { useSession } from '../state/session';
import { GlassButton, asset } from './ui';

export const LockIcon = ({ className = '' }: { className?: string }) => (
  <svg className={'lock ' + className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path className="lock-shackle" d="M7.500 10.500V8a4.500 4.500 0 0 1 9 0v2.500" />
    <rect className="lock-body" x="5" y="10.500" width="14" height="10.500" rx="3.500" />
    <circle className="lock-hole" cx="12" cy="15.300" r="1.500" />
  </svg>
);

/** Bottom sheet on phones, centred dialog on wider screens. Focus is trapped and Escape closes it. */
export function Sheet({ title, onClose, children, labelledBy }: { title?: string; onClose: () => void; children: ReactNode; labelledBy: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const focusables = () => [...(ref.current?.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])') ?? [])].filter((e) => !e.hasAttribute('disabled'));
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      if (e.key !== 'Tab') return;
      const f = focusables(); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy} ref={ref}>
        <button type="button" className="sheet-close" aria-label="Close" onClick={onClose}><svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        {title && <h2 className="title sheet-title" id={labelledBy}>{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function PurchaseModal() {
  const { pet, view, purchaseOpen, setPurchaseOpen, beginCheckout } = useSession();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [restoring, setRestoring] = useState(false);
  if (!purchaseOpen) return null;
  if (restoring) return <RestoreModal onClose={() => { setRestoring(false); setPurchaseOpen(false); }} />;
  const name = pet.name.trim() || view?.petName || 'your pet';
  const go = async () => {
    setBusy(true); setError('');
    try { await beginCheckout(location.pathname.startsWith('/bond') ? '/bond/result' : '/reading'); }
    catch (e) { setBusy(false); setError(e instanceof ApiError && e.code === 'already_unlocked' ? 'This reading is already unlocked. Refresh the page to see it.' : 'Checkout could not be opened. Nothing was charged. Please try again.'); }
  };
  return (
    <Sheet onClose={() => setPurchaseOpen(false)} labelledBy="purchase-title">
      <div className="purchase">
        <img className="purchase-hachi" src={asset('scenes/sleeping.webp')} width={810} height={593} alt="" />
        <h2 className="archetype" id="purchase-title">Full Hachi Reading</h2>
        <p className="purchase-sub">Discover the whole story of {name}.</p>
        <ul className="benefits">
          <li>Complete personality reading.</li>
          <li>Full compatibility reading.</li>
          <li>Personalized relationship advice.</li>
          <li>Illustrated reports to save and share.</li>
        </ul>
        <p className="price" aria-label="Price: 2 dollars 88 cents, US dollars">$2.88</p>
        <p className="purchase-note">One payment. No subscription.</p>
        <p className="purchase-scope">Covers one pet and one owner and pet compatibility reading. Taxes, if any, are shown at checkout.</p>
        {PREVIEW && <p className="callout">Preview: no payment page exists here, so this button completes a test payment instantly. No money moves.</p>}
        {error && <p className="hint hint--error" role="alert">{error}</p>}
        <GlassButton className="btn--gold" onClick={go} disabled={busy}>{busy ? 'Opening checkout...' : 'Unlock Everything'}</GlassButton>
        <button type="button" className="textlink" onClick={() => setRestoring(true)}>Restore Purchase</button>
      </div>
    </Sheet>
  );
}

export function RestoreModal({ onClose, onRestored }: { onClose: () => void; onRestored?: () => void }) {
  const { restore } = useSession();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await restore(code); onRestored?.(); onClose(); }
    catch (err) { setBusy(false); setError(err instanceof ApiError ? err.message : 'Could not reach Hachi. Check your connection and try again.'); }
  };
  return (
    <Sheet title="Restore Purchase" onClose={onClose} labelledBy="restore-title">
      <form className="purchase" onSubmit={submit}>
        <p className="purchase-sub">Enter the recovery code you were given after buying your Full Hachi Reading.</p>
        <div className="fieldwrap" style={{ width: '100%' }}>
          <label className="label" htmlFor="recovery-code">Recovery code</label>
          <div className={'field' + (error ? ' field--error' : '')}>
            <input id="recovery-code" value={code} onChange={(e) => { setCode(e.target.value); setError(''); }} placeholder="HACHI-XXXX-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={error ? true : undefined} aria-describedby={error ? 'recovery-error' : undefined} />
          </div>
          {error && <p id="recovery-error" className="hint hint--error" role="alert">{error}</p>}
        </div>
        <GlassButton type="submit" disabled={busy || code.trim().length < 16}>{busy ? 'Checking...' : 'Restore my reading'}</GlassButton>
      </form>
    </Sheet>
  );
}

/** Purchase status line and the unlock moment. The 1.3 s shimmer is CSS; reduced motion shows the end state. */
export function UnlockStatus({ onRetry }: { onRetry: () => void }) {
  const { unlock, setUnlock } = useSession();
  if (unlock === 'idle') return null;
  const dismiss = <button type="button" className="textlink onsky" onClick={() => setUnlock('idle')}>Dismiss</button>;
  return (
    <div className={'unlock-status unlock-status--' + unlock} role="status" aria-live="polite">
      {unlock === 'confirming' && <p><span className="spinner-dot" aria-hidden="true" /> Confirming your payment...</p>}
      {unlock === 'celebrating' && <p className="unlocked-line">Your full reading is unlocked.</p>}
      {unlock === 'slow' && <><p>Your payment has not been confirmed yet. Some payment methods take a few minutes. Nothing is lost: check again shortly.</p><button type="button" className="textlink onsky" onClick={onRetry}>Check again</button></>}
      {unlock === 'cancelled' && <><p>Checkout was cancelled. Nothing was charged.</p>{dismiss}</>}
      {unlock === 'failed' && <><p>The payment did not go through. Nothing was charged. You can try again whenever you like.</p>{dismiss}</>}
    </div>
  );
}

export function RecoveryCard() {
  const { view } = useSession();
  const [copied, setCopied] = useState(false);
  if (!view?.premium || !view.recoveryCode) return null;
  const copy = async () => { try { await navigator.clipboard.writeText(view.recoveryCode!); setCopied(true); } catch { setCopied(false); } };
  return (
    <div className="card recovery">
      <h2 className="heading">Keep your reading</h2>
      <p className="help">This code restores your purchase on another device or after clearing this browser. Hachi has no account for you, so the code is the only key. Save it somewhere safe.</p>
      <p className="code" data-testid="recovery-code">{view.recoveryCode}</p>
      <button type="button" className="textlink" onClick={copy}>{copied ? 'Copied' : 'Copy code'}</button>
    </div>
  );
}

/** Reads ?checkout= after the return from checkout, starts confirmation, and cleans the address. */
export function useCheckoutReturn() {
  const { confirmPurchase, setUnlock } = useSession();
  const location = useLocation();
  const done = useRef(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const c = q.get('checkout');
    if (!c || done.current) return;
    done.current = true;
    if (c === 'success') confirmPurchase(); else setUnlock(q.get('reason') === 'failed' ? 'failed' : 'cancelled');
    window.history.replaceState(null, '', location.pathname);
  }, [location, confirmPurchase, setUnlock]);
}
