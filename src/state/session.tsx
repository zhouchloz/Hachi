import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { computeChart, type Chart } from '../engine/bazi';
import { api, ApiError, type ChartIn, type PillarKey, type ReadingView } from '../lib/api';
import { parseBirthTime } from '../lib/time';
import type { Place } from '../places/places';

export type SpeciesChoice = 'Dog' | 'Cat' | 'Other';
export interface PetInput { name: string; species: SpeciesChoice; date: string; time: string; location: string; place: Place | null }
export interface OwnerInput { name: string; date: string; time: string; location: string; place: Place | null }
export type CalcState = { status: 'idle' | 'pending' | 'ready' | 'error'; attempt: number };
export type UnlockState = 'idle' | 'confirming' | 'celebrating' | 'slow' | 'cancelled' | 'failed';

export const EMPTY_PET: PetInput = { name: '', species: 'Dog', date: '', time: '', location: '', place: null };
export const EMPTY_OWNER: OwnerInput = { name: '', date: '', time: '', location: '', place: null };
const KEY = 'hachi.inputs.v2';
export const CROSSFADE_MS = 500;
const CALC_TIMEOUT_MS = 15000;

/**
 * Birth dates, times and places stay on this device (React state, mirrored to sessionStorage so a
 * refresh or the trip to checkout and back does not lose them). The chart is calculated here, and only
 * the resulting pillars, the species and the display names are sent to the server.
 */
function load(): { pet: PetInput; owner: OwnerInput } {
  try { const raw = sessionStorage.getItem(KEY); if (raw) { const v = JSON.parse(raw); return { pet: { ...EMPTY_PET, ...v.pet }, owner: { ...EMPTY_OWNER, ...v.owner } }; } } catch { /* memory only */ }
  return { pet: EMPTY_PET, owner: EMPTY_OWNER };
}
export function toChartIn(c: Chart): ChartIn {
  const out = {} as ChartIn;
  for (const k of ['year', 'month', 'day', 'hour'] as PillarKey[]) {
    const p = c.pillars[k];
    out[k] = p.status === 'ok' ? { status: 'ok', ganzhi: p.pillar!.ganzhi } : p.status === 'uncertain' ? { status: 'uncertain', candidates: p.candidates!.map((x) => x.ganzhi) } : { status: 'unavailable' };
  }
  return out;
}
/** Owner's decision (2026-12-11): when no birth time is entered, the chart is calculated for 12:00 noon. The reading page says so. */
export const DEFAULT_BIRTH_TIME = '12:00';
export const timeWasAssumed = (time: string) => !time.trim();
export function chartFor(input: { date: string; time: string; place: Place | null }): Chart {
  const t = parseBirthTime(timeWasAssumed(input.time) ? DEFAULT_BIRTH_TIME : input.time);
  if (!t.ok) throw new Error(t.error);
  return computeChart({ date: input.date, time: t.value, timeZone: input.place?.timeZone ?? null });
}

interface Session {
  pet: PetInput; setPet: (p: PetInput) => void; owner: OwnerInput; setOwner: (o: OwnerInput) => void;
  selected: PillarKey; setSelected: (k: PillarKey) => void;
  view: ReadingView | null; petChart: Chart | null; booting: boolean;
  calc: CalcState; startReading: () => void; submitOwner: () => Promise<void>; reset: () => void;
  loaderExiting: boolean; finishLoader: () => void;
  unlock: UnlockState; setUnlock: (u: UnlockState) => void; beginCheckout: (returnPath: string) => Promise<void>; confirmPurchase: () => void;
  restore: (code: string) => Promise<void>;
  purchaseOpen: boolean; setPurchaseOpen: (b: boolean) => void;
}
const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(load, []);
  const [pet, setPet] = useState(initial.pet);
  const [owner, setOwner] = useState(initial.owner);
  const [selected, setSelected] = useState<PillarKey>('day');
  const [view, setView] = useState<ReadingView | null>(null);
  const [petChart, setPetChart] = useState<Chart | null>(null);
  const [booting, setBooting] = useState(api.hasSession());
  const [calc, setCalc] = useState<CalcState>({ status: 'idle', attempt: 0 });
  const [loaderExiting, setLoaderExiting] = useState(false);
  const [unlock, setUnlock] = useState<UnlockState>('idle');
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const run = useRef(0);
  const petRef = useRef(pet); petRef.current = pet;
  const ownerRef = useRef(owner); ownerRef.current = owner;

  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify({ pet, owner })); } catch { /* ignore */ } }, [pet, owner]);

  // A returning visitor: bring back the saved reading from the server (the chart, never the birth details).
  useEffect(() => {
    if (!api.hasSession()) return;
    let live = true;
    api.getReading().then((v) => { if (live && v.chart) { setView(v); setCalc((c) => (c.status === 'idle' ? { status: 'ready', attempt: c.attempt } : c)); } }).catch(() => {}).finally(() => live && setBooting(false));
    return () => { live = false; };
  }, []);

  const startReading = useCallback(() => {
    const id = ++run.current;
    setSelected('day');
    setCalc((c) => ({ status: 'pending', attempt: c.attempt + 1 }));
    const work = (async () => {
      const p = petRef.current;
      const chart = chartFor(p);
      const v = await api.saveReading({ species: p.species.toLowerCase(), petName: p.name.trim(), chart: toChartIn(chart) });
      return { chart, v };
    })();
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), CALC_TIMEOUT_MS));
    Promise.race([work, timeout]).then(
      ({ chart, v }) => { if (run.current === id) { setPetChart(chart); setView(v); setCalc((c) => ({ status: 'ready', attempt: c.attempt })); } },
      () => { if (run.current === id) setCalc((c) => ({ status: 'error', attempt: c.attempt })); },
    );
  }, []);
  const submitOwner = useCallback(async () => {
    const o = ownerRef.current;
    setView(await api.saveCompatibility({ ownerName: o.name.trim(), ownerChart: toChartIn(chartFor(o)) }));
  }, []);
  const finishLoader = useCallback(() => { setLoaderExiting(true); setTimeout(() => setLoaderExiting(false), CROSSFADE_MS + 20); }, []);
  const reset = useCallback(() => {
    run.current++; setPet(EMPTY_PET); setOwner(EMPTY_OWNER); setSelected('day'); setView(null); setPetChart(null); setCalc({ status: 'idle', attempt: 0 }); setUnlock('idle');
    api.forget();
    try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  }, []);

  const confirmRef = useRef<() => void>(() => {});
  const beginCheckout = useCallback(async (returnPath: string) => {
    const { url } = await api.checkout(returnPath);
    if (__PREVIEW__) { // artifact preview: there is no checkout page to visit, so the mock payment completes in place
      const { completeMockCheckout } = await import('../preview/inpage-server');
      await completeMockCheckout(url); setPurchaseOpen(false); confirmRef.current(); return;
    }
    window.location.assign(url);
  }, []);
  /** After returning from checkout: wait for the server to confirm the payment. The redirect alone unlocks nothing. */
  const confirmPurchase = useCallback(() => {
    setUnlock('confirming');
    const started = Date.now();
    const tick = async () => {
      try {
        const v = await api.getReading();
        if (v.premium) { setView(v); setUnlock('celebrating'); setTimeout(() => setUnlock((u) => (u === 'celebrating' ? 'idle' : u)), 3200); return; }
      } catch (e) { if (e instanceof ApiError && e.status === 401) { setUnlock('failed'); return; } }
      const waited = Date.now() - started;
      if (waited > 45000) { setUnlock('slow'); return; }
      setTimeout(tick, waited < 6000 ? 1000 : 2500);
    };
    void tick();
  }, []);
  confirmRef.current = confirmPurchase;
  const restore = useCallback(async (code: string) => {
    const v = await api.restore(code);
    setView(v); setPetChart(null); setSelected('day');
    setPet((p) => ({ ...p, name: v.petName || p.name, species: v.species === 'cat' ? 'Cat' : v.species === 'other' ? 'Other' : 'Dog' }));
    setOwner((o) => ({ ...o, name: v.ownerName || o.name }));
    setCalc((c) => ({ status: v.chart ? 'ready' : 'idle', attempt: c.attempt }));
  }, []);

  const value: Session = { pet, setPet, owner, setOwner, selected, setSelected, view, petChart, booting, calc, startReading, submitOwner, reset, loaderExiting, finishLoader, unlock, setUnlock, beginCheckout, confirmPurchase, restore, purchaseOpen, setPurchaseOpen };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession must be used inside SessionProvider');
  return s;
}
