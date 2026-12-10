import { pillarOfGanzhi } from '../engine/bazi';
import type { EntryView, PillarKey, PillarView } from '../lib/api';
import { LockIcon } from './Premium';
import { GlassButton, Meter } from './ui';

export const PILLAR_META: Record<PillarKey, { label: string; cn: string }> = {
  year: { label: 'Year', cn: '年柱' }, month: { label: 'Month', cn: '月柱' }, day: { label: 'Day', cn: '日柱' }, hour: { label: 'Hour', cn: '时柱' },
};
export const elClass = (e: string) => 'el-' + e.toLowerCase();
export function Glyphs({ ganzhi }: { ganzhi: string }) {
  const p = pillarOfGanzhi(ganzhi);
  return <span className="pair" lang="zh"><b className={elClass(p.stemElement)}>{p.stem}</b><b className={elClass(p.branchElement)}>{p.branch}</b></span>;
}

/** One library entry, shown exactly as written. */
function EntryBody({ pillar, entry }: { pillar: PillarKey; entry: EntryView }) {
  if (pillar === 'day') {
    return (
      <>
        <p>{entry.interpretation}</p>
        <dl className="facts">
          <div><dt>Cat personality match</dt><dd>{entry.catMatch}</dd></div>
          <div><dt>Dog personality match</dt><dd>{entry.dogMatch}</dd></div>
        </dl>
        <div className="meters"><Meter label="Mischief" value={entry.mischief!} /><Meter label="Attachment" value={entry.attachment!} /></div>
      </>
    );
  }
  return <>{pillar === 'month' && <p className="lead">{entry.archetypeTitle}</p>}<p>{entry.text}</p></>;
}

interface Props { pillar: PillarKey; view: PillarView; ganzhi: string | null; candidates?: string[]; uncertainNote?: string; dayNote?: string; onAddDetails: () => void; onUnlock: () => void }
export function PillarPanel({ pillar, view, ganzhi, candidates, uncertainNote, dayNote, onAddDetails, onUnlock }: Props) {
  const meta = PILLAR_META[pillar];
  return (
    <div className={'card panel' + (view.locked ? ' panel--locked' : '')} id="pillar-panel" tabIndex={-1} aria-live="polite" aria-label={`${meta.label} Pillar reading`}>
      <p className="overline">{meta.cn} · {meta.label} Pillar</p>
      <h3 className="archetype small">{view.title}{ganzhi && <Glyphs ganzhi={ganzhi} />}</h3>

      {view.status === 'unavailable' ? (
        <>
          <p className="callout">Birth time was not provided, so the Hour Pillar cannot be calculated. Hachi never guesses a birth time, so there is no reading for this pillar.</p>
          <button type="button" className="textlink" onClick={onAddDetails}>Add a birth time</button>
        </>
      ) : view.locked ? (
        <div className="locked" data-testid="locked-panel">
          <p className="help">{view.reveals}</p>
          <div className="frost" aria-hidden="true"><LockIcon className="lock--lg" /><i /><i /><i /></div>
          <p className="sr-only">This reading is part of the Full Hachi Reading and is locked.</p>
          <GlassButton onClick={onUnlock}>Unlock Full Reading</GlassButton>
        </div>
      ) : view.status === 'uncertain' ? (
        <>
          <p className="callout">{uncertainNote ?? 'This pillar is one of two.'} Both possible readings are below.</p>
          {(view.candidates ?? []).map((c, i) => (
            <div className="candidate" key={c.ganzhi}>
              <h4>{i === 0 ? 'If born earlier' : 'If born later'}{candidates?.[i] && <Glyphs ganzhi={candidates[i]} />}</h4>
              <EntryBody pillar={pillar} entry={c} />
            </div>
          ))}
          <button type="button" className="textlink" onClick={onAddDetails}>Add birth time or place</button>
        </>
      ) : view.entry ? (
        <>
          <EntryBody pillar={pillar} entry={view.entry} />
          {dayNote && <p className="callout">{dayNote}</p>}
        </>
      ) : null}
    </div>
  );
}
