import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowIcon, BackButton, CalendarIcon, Field, GlassButton, Sky, Sparkle, UserIcon } from '../components/ui';
import { PlaceField } from '../components/PlaceField';
import { BondArt } from '../bond/BondArt';
import { loadPawChoice, pawFor } from '../bond/paws';
import { TimeField } from '../components/TimeField';
import { parseBirthTime, todayIso, validateBirthDate } from '../lib/time';
import { useSession, type OwnerInput } from '../state/session';

const SAMPLE: OwnerInput = { name: 'Alex', date: '1990-07-20', time: '09:00', location: 'San Francisco, California, United States of America', place: { label: 'San Francisco, California, United States of America', city: 'San Francisco', region: 'California', country: 'United States of America', timeZone: 'America/Los_Angeles' } };

export default function Compatibility() {
  const nav = useNavigate();
  const { pet, owner, setOwner, view, booting, submitOwner } = useSession();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const [errors, setErrors] = useState<{ date?: string | null; time?: string | null }>({});
  if (booting) return <Sky><span className="sr-only">Loading</span></Sky>;
  if (!view?.chart) return <Navigate to={pet.date ? '/preparing' : '/'} replace />;
  const set = <K extends keyof OwnerInput>(k: K, v: OwnerInput[K]) => setOwner({ ...owner, [k]: v });
  const petName = pet.name.trim() || view.petName || 'your pet';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const date = validateBirthDate(owner.date);
    const t = parseBirthTime(owner.time);
    const time = t.ok ? null : t.error;
    setErrors({ date: date === 'Add a birth date to continue. An estimate is fine.' ? 'Add your birthday to reveal the bond.' : date, time });
    if (date) { document.getElementById('own-date')?.focus(); return; }
    if (time) { document.getElementById('own-time')?.focus(); return; }
    setBusy(true); setFailed('');
    try { await submitOwner(); nav('/bond/result'); }
    catch (err) { setBusy(false); setFailed(err instanceof Error && 'code' in err ? err.message : 'The compatibility reading could not be prepared. Please try again.'); }
  };

  return (
    <Sky>
      <form className="screen owner" onSubmit={submit} noValidate>
        <header className="topbar"><BackButton onClick={() => nav('/reading')} label="Back to analysis" /></header>
        <div className="titleblock"><h1 className="title">Compatibility<br />Reading <Sparkle className="t-spark" /></h1></div>
        <BondArt paw={loadPawChoice() ?? pawFor(view?.species ?? 'dog', view?.summary?.personalityMatch)} />
        <div className="card form">
          <p className="help">Your birth details help Hachi map the bond between you and {petName}.</p>
          <Field id="own-name" label="Your name" icon={<UserIcon />} placeholder="e.g. Alex" autoComplete="off" maxLength={40} value={owner.name} onChange={(e) => set('name', e.target.value)} />
          <Field id="own-date" label="Your birthday" type="date" min="1900-01-01" max={todayIso()} required icon={<CalendarIcon />} value={owner.date}
            onChange={(e) => { setErrors({ ...errors, date: null }); set('date', e.target.value); }} error={errors.date} />
          <TimeField id="own-time" label="Your birth time (optional)" value={owner.time} onChange={(v) => { setErrors({ ...errors, time: null }); set('time', v); }} />
          <PlaceField id="own-loc" label="Your birth location (optional)" placeholder="e.g. Chengdu, China" text={owner.location} place={owner.place}
            onChange={(text, place) => setOwner({ ...owner, location: text, place })} />
          <button type="button" className="textlink" onClick={() => { setErrors({}); setOwner(SAMPLE); }}>Try sample (Alex)</button>
        </div>
        {failed && <p className="note" role="alert">{failed}</p>}
        <div className="cta"><GlassButton type="submit" disabled={busy}>{busy ? 'Reading the charts...' : <>Reveal Our Bond <ArrowIcon /></>}</GlassButton></div>
      </form>
    </Sky>
  );
}
