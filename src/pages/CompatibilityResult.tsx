import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BackButton, Disclaimer, GlassButton, ShareButton, Sky } from '../components/ui';
import { ShareModal } from '../share/ShareModal';
import { fillName } from '../share/text';
import { BondArt, PercentRing } from '../bond/BondArt';
import { pawFor } from '../bond/paws';
import { useSession } from '../state/session';

const SECTIONS = [['howPetSeesYou', 'How {pet} Sees You'], ['whereYouMayClash', 'Where You May Clash'], ['relationshipAdvice', 'Relationship Advice']] as const;

export default function CompatibilityResult() {
  const nav = useNavigate();
  const { pet, owner, view, booting, reset } = useSession();
  const [sharing, setSharing] = useState(false);
  if (booting) return <Sky><span className="sr-only">Loading</span></Sky>;
  if (!view?.chart) return <Navigate to={pet.date ? '/preparing' : '/'} replace />;
  if (!view.compatibility) return <Navigate to="/bond" replace />;
  const c = view.compatibility;
  const paw = pawFor(view.species, view.summary?.personalityMatch); // chosen automatically from the species and breed match
  const petName = pet.name.trim() || view.petName || 'Your pet';
  const ownerName = owner.name.trim() || view.ownerName || 'You';
  const fill = (t: string) => fillName(t, petName, c.placeholderToken);

  return (
    <Sky>
      <section className={'screen bond'}>
        <header className="topbar"><BackButton onClick={() => nav('/reading')} label="Back to analysis" /><ShareButton onClick={() => setSharing(true)} label="Share Results" /></header>
        <div className="titleblock">
          <p className="overline onsky">Compatibility reading</p>
          <h1 className="title">{ownerName} <span className="amp">&amp;</span> {petName}</h1>
        </div>
        <BondArt paw={paw} />
        {c.percent != null && <PercentRing value={c.percent} />}
        <div className="card harmony">
          <p className="overline">Your relationship archetype</p>
          <h2 className="archetype center" data-testid="bond-title">{c.archetypeTitle}</h2>
          <p className="center tagline" data-testid="bond-tagline">{c.tagline}</p>
        </div>
        {SECTIONS.map(([key, heading]) => (
          <div className="card reveal" key={key} data-testid={`bond-${key}`}>
            <h2 className="heading">{fill(heading)}</h2>
            <p>{fill(c.sections[key])}</p>
          </div>
        ))}
        <div className="cta stack">
          <GlassButton quiet onClick={() => nav('/reading')}>Back to {petName === 'Your pet' ? 'the' : `${petName}'s`} analysis</GlassButton>
          <button type="button" className="textlink onsky" onClick={() => nav('/bond')}>Edit my details</button>
          <button type="button" className="textlink onsky" onClick={() => { reset(); nav('/'); }}>Back to home</button>
        </div>
        <Disclaimer />
        {sharing && <ShareModal initial="compatibility" onClose={() => setSharing(false)} />}
      </section>
    </Sky>
  );
}
