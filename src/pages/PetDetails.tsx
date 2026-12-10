import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowIcon, BackButton, CalendarIcon, Field, GlassButton, Segmented, Sky, Sparkle } from '../components/ui';
import { PlaceField } from '../components/PlaceField';
import { TimeField } from '../components/TimeField';
import { parseBirthTime, todayIso, validateBirthDate } from '../lib/time';
import { useSession, type PetInput } from '../state/session';

const SAMPLE: PetInput = { name: 'Luna', species: 'Dog', date: '2022-03-15', time: '14:00', location: 'Chengdu, Sichuan, China', place: { label: 'Chengdu, Sichuan, China', city: 'Chengdu', region: 'Sichuan', country: 'China', timeZone: 'Asia/Chongqing' } };

export default function PetDetails() {
  const nav = useNavigate();
  const { pet, setPet, startReading } = useSession();
  const [errors, setErrors] = useState<{ date?: string | null; time?: string | null }>({});
  const set = <K extends keyof PetInput>(k: K, v: PetInput[K]) => setPet({ ...pet, [k]: v });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const date = validateBirthDate(pet.date);
    const t = parseBirthTime(pet.time);
    const time = t.ok ? null : t.error;
    setErrors({ date, time });
    if (date) { document.getElementById('pet-date')?.focus(); return; }
    if (time) { document.getElementById('pet-time')?.focus(); return; }
    startReading();
    nav('/preparing');
  };

  return (
    <Sky>
      <form className="screen" onSubmit={submit} noValidate>
        <header className="topbar"><BackButton onClick={() => nav('/')} label="Back to welcome" /></header>
        <div className="titleblock">
          <h1 className="title">Your Pet <Sparkle className="t-spark" /></h1>
          <p className="sub">Tell us about your little companion.</p>
        </div>
        <div className="card form">
          <Field id="pet-name" label="Pet name" placeholder="e.g. Luna" value={pet.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" maxLength={40} />
          <Segmented label="Species" options={['Dog', 'Cat', 'Other'] as const} value={pet.species} onChange={(v) => set('species', v)} />
          <hr className="divider" />
          <div>
            <h2 className="heading">Birth details</h2>
            <p className="help">Date is required; time and place can be estimated.</p>
          </div>
          <Field id="pet-date" label="Pet birthday" hideLabel type="date" min="1900-01-01" max={todayIso()} required icon={<CalendarIcon />} value={pet.date}
            onChange={(e) => { setErrors({ ...errors, date: null }); set('date', e.target.value); }} error={errors.date} />
          <TimeField id="pet-time" label="Pet birth time (optional)" hideLabel value={pet.time} onChange={(v) => { setErrors({ ...errors, time: null }); set('time', v); }}
            hint="Leave blank if you don't know it. The Hour Pillar will be left out." />
          <PlaceField id="pet-loc" label="Birth location (optional)" hideLabel placeholder="e.g. Chengdu, China (optional)" text={pet.location} place={pet.place}
            onChange={(text, place) => setPet({ ...pet, location: text, place })} />
          <button type="button" className="textlink" onClick={() => { setErrors({}); setPet(SAMPLE); }}>Try sample pet (Luna)</button>
        </div>
        <div className="cta"><GlassButton type="submit">Continue <ArrowIcon /></GlassButton></div>
      </form>
    </Sky>
  );
}
