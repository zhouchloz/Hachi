import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowIcon, BackButton, Disclaimer, GlassButton, ShareButton, Sky } from '../components/ui';
import { PILLAR_META, PillarPanel, elClass } from '../components/PillarPanel';
import { LockIcon, RecoveryCard, UnlockStatus, useCheckoutReturn } from '../components/Premium';
import { ShareModal } from '../share/ShareModal';
import { pillarOfGanzhi } from '../engine/bazi';
import type { PillarKey } from '../lib/api';
import { useSession } from '../state/session';

const ORDER: PillarKey[] = ['year', 'month', 'day', 'hour'];

export default function Reading() {
  const nav = useNavigate();
  const { pet, view, petChart, booting, selected, setSelected, reset, unlock, confirmPurchase, setPurchaseOpen } = useSession();
  const [sharing, setSharing] = useState(false);
  useCheckoutReturn();
  if (booting) return <Sky><span className="sr-only">Loading your reading</span></Sky>;
  if (!view?.chart || !view.pillars || !view.summary) return <Navigate to={pet.date ? '/preparing' : '/'} replace />;
  const { chart, pillars, summary } = view;
  const name = pet.name.trim() || view.petName || 'Your pet';
  const speciesLabel = view.species === 'cat' ? 'Cat' : view.species === 'other' ? 'Other' : 'Dog';
  const portrait = summary.portrait;
  const pick = (k: PillarKey) => { setSelected(k); requestAnimationFrame(() => document.getElementById('pillar-panel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); };
  const sel = chart[selected];
  const local = petChart?.pillars[selected];
  const timeNote = !petChart ? null
    : !petChart.input.timeKnown ? 'No birth time given, so the Hour Pillar is left out.'
    : pet.place ? `Read as ${petChart.input.time} local time in ${pet.place.city} (${pet.place.timeZone.replace(/_/g, ' ')}), clock time.`
    : `Read as ${petChart.input.time} on the local clock. No birthplace was given, so no time zone is assumed.`;
  const celebrating = unlock === 'celebrating';

  return (
    <Sky>
      <section className={'screen analysis' + (celebrating ? ' is-unlocking' : '')}>
        <header className="topbar"><BackButton onClick={() => nav('/pet')} label="Back to pet details" /><ShareButton onClick={() => setSharing(true)} /></header>
        <div className={'peek' + (portrait?.path ? '' : ' peek--none')}>
          {portrait?.path && (
            <img className="portrait" key={portrait.path} src={import.meta.env.BASE_URL + portrait.path} width={240} height={192} decoding="async"
              alt={`${summary.personalityMatch} watercolor portrait, a personality archetype illustration`} />
          )}
          <div className="peek-card">
            <div className="petname">
              <h1 className="display">{name}</h1>
              <p className="sub">{speciesLabel}</p>
            </div>
            {!portrait?.path && (
              <p className="portrait-note" data-testid="portrait-missing">{summary.personalityMatch ? <>Personality match: <b>{summary.personalityMatch}</b>. Its portrait is not drawn yet.</> : 'No portrait for other species yet.'}</p>
            )}
            <h2 className="archetype-head" data-testid="archetype">{summary.archetypeTitle}</h2>
          </div>
        </div>

        <UnlockStatus onRetry={confirmPurchase} />

        <h2 className="heading onsky">Four Pillars <span className="cn" lang="zh">八字命盘</span></h2>
        <div className="pillars" role="group" aria-label="Four Pillars. Choose one to read it.">
          {ORDER.map((k) => {
            const r = chart[k];
            const label = PILLAR_META[k].label;
            const locked = pillars[k].locked;
            const state = r.status === 'ok' ? r.ganzhi : r.status === 'unavailable' ? 'unavailable' : 'one of two';
            const p = r.status === 'ok' ? pillarOfGanzhi(r.ganzhi!) : null;
            return (
              <button key={k} type="button" className={'pillar' + (r.status !== 'ok' ? ' pillar--off' : '')} aria-pressed={selected === k} aria-controls="pillar-panel" onClick={() => pick(k)}
                aria-label={`${label} Pillar, ${state}${locked ? ', locked' : ''}`}>
                {locked && <LockIcon className="lock--pillar" />}
                {celebrating && pillars[k].premiumOnly && r.status !== 'unavailable' && <span className="stars-burst" aria-hidden="true"><i /><i /><i /><i /></span>}
                <small>{label}</small>
                {p && <><b lang="zh" className={elClass(p.stemElement)}>{p.stem}</b><b lang="zh" className={elClass(p.branchElement)}>{p.branch}</b></>}
                {r.status === 'unavailable' && <><b aria-hidden="true">–</b><b aria-hidden="true">–</b></>}
                {r.status === 'uncertain' && <><b lang="zh" className="sm">{r.candidates![0]}</b><span className="or">or</span><b lang="zh" className="sm">{r.candidates![1]}</b></>}
              </button>
            );
          })}
        </div>

        <PillarPanel key={selected + String(view.premium)} pillar={selected} view={pillars[selected]} ganzhi={sel.status === 'ok' ? sel.ganzhi! : null} candidates={sel.status === 'uncertain' ? sel.candidates : undefined}
          uncertainNote={local?.status === 'uncertain' ? local.note : undefined} dayNote={selected === 'day' ? petChart?.pillars.day.note : undefined}
          onAddDetails={() => nav('/pet')} onUnlock={() => setPurchaseOpen(true)} />

        {timeNote && <p className="note">{timeNote}{petChart!.warnings.filter((w) => w.includes('boundary')).map((w) => <span key={w}><br />{w}</span>)}</p>}

        <div className="cta stack">
          <GlassButton onClick={() => nav(view.compatibility ? '/bond/result' : '/bond')}>Compatibility Reading <ArrowIcon /></GlassButton>
          {!view.premium && <GlassButton className="btn--gold" onClick={() => setPurchaseOpen(true)}><LockIcon /> Unlock Full Reading · {view.product.price}</GlassButton>}
          <button type="button" className="textlink onsky" onClick={() => { reset(); nav('/'); }}>Start a new reading</button>
        </div>
        <RecoveryCard />
        <Disclaimer />
        {sharing && <ShareModal initial="personality" onClose={() => setSharing(false)} />}
      </section>
    </Sky>
  );
}
