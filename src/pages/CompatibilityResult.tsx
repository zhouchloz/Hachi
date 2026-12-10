import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BackButton, Disclaimer, GlassButton, ShareButton, Sky } from '../components/ui';
import { LockIcon, RecoveryCard, UnlockStatus, useCheckoutReturn } from '../components/Premium';
import { ShareModal } from '../share/ShareModal';
import { fillName } from '../share/text';
import { BondArt, PawPicker, PercentRing } from '../bond/BondArt';
import { loadPawChoice, pawFor, savePawChoice, type PawId } from '../bond/paws';
import { useSession } from '../state/session';

const SECTIONS = [['howPetSeesYou', 'How {pet} Sees You'], ['whereYouMayClash', 'Where You May Clash'], ['relationshipAdvice', 'Relationship Advice']] as const;

export default function CompatibilityResult() {
  const nav = useNavigate();
  const { pet, owner, view, booting, reset, confirmPurchase, setPurchaseOpen, unlock } = useSession();
  const [sharing, setSharing] = useState(false);
  const [choice, setChoice] = useState<PawId | null>(loadPawChoice);
  useCheckoutReturn();
  if (booting) return <Sky><span className="sr-only">Loading</span></Sky>;
  if (!view?.chart) return <Navigate to={pet.date ? '/preparing' : '/'} replace />;
  if (!view.compatibility) return <Navigate to="/bond" replace />;
  const c = view.compatibility;
  const suggested = pawFor(view.species, view.summary?.personalityMatch), paw = choice ?? suggested;
  const petName = pet.name.trim() || view.petName || 'Your pet';
  const ownerName = owner.name.trim() || view.ownerName || 'You';
  const fill = (t: string) => fillName(t, petName, c.placeholderToken);

  return (
    <Sky>
      <section className={'screen bond' + (unlock === 'celebrating' ? ' is-unlocking' : '')}>
        <header className="topbar"><BackButton onClick={() => nav('/reading')} label="Back to analysis" /><ShareButton onClick={() => setSharing(true)} label="Share Results" /></header>
        <div className="titleblock">
          <p className="overline onsky">Compatibility reading</p>
          <h1 className="title">{ownerName} <span className="amp">&amp;</span> {petName}</h1>
        </div>
        <BondArt paw={paw} />
        <PawPicker species={view.species} value={paw} onChange={(id) => { savePawChoice(id === suggested ? null : id); setChoice(id === suggested ? null : id); }} />
        {c.percent != null && <><PercentRing value={c.percent} /><p className="ring-caption">A symbolic Hachi index, not a measurement.</p></>}
        <div className="card harmony">
          <p className="overline">Your relationship archetype</p>
          <h2 className="archetype center" data-testid="bond-title">{c.archetypeTitle}</h2>
          <p className="center tagline" data-testid="bond-tagline">{c.tagline}</p>
        </div>
        <UnlockStatus onRetry={confirmPurchase} />
        {SECTIONS.map(([key, heading]) => (
          <div className={'card' + (c.locked ? ' panel--locked' : ' reveal')} key={key} data-testid={`bond-${key}`}>
            <h2 className="heading">{c.locked && <LockIcon />} {fill(heading)}</h2>
            {c.sections ? <p>{fill(c.sections[key])}</p> : <div className="frost frost--small" aria-hidden="true"><i /><i /><i /></div>}
            {c.locked && <p className="sr-only">Locked. Part of the Full Hachi Reading.</p>}
          </div>
        ))}
        <div className="cta stack">
          {c.locked && <GlassButton className="btn--gold" onClick={() => setPurchaseOpen(true)}><LockIcon /> Unlock Full Reading · {view.product.price}</GlassButton>}
          <GlassButton quiet onClick={() => nav('/reading')}>Back to {petName === 'Your pet' ? 'the' : `${petName}'s`} analysis</GlassButton>
          <button type="button" className="textlink onsky" onClick={() => nav('/bond')}>Edit my details</button>
          <button type="button" className="textlink onsky" onClick={() => { reset(); nav('/'); }}>Back to home</button>
        </div>
        <RecoveryCard />
        <Disclaimer />
        {sharing && <ShareModal initial={view.premium ? 'compatibility' : 'personality'} onClose={() => setSharing(false)} />}
      </section>
    </Sky>
  );
}
