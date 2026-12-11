import { useEffect, useRef, useState } from 'react';
import { GlassButton, Sparkle, asset } from '../components/ui';
import './celestial-loader.css';

export const MIN_VIEW_MS = 2800; // shortest time the scene stays up
export const READY_HOLD_MS = 600; // orbs brighten, "Your reading is ready."
const ELEMENTS = [['wood-mu', '木', 'Wood'], ['fire-huo', '火', 'Fire'], ['earth-tu', '土', 'Earth'], ['metal-jin', '金', 'Metal'], ['water-shui', '水', 'Water']] as const;
const LINES = ['Reading the celestial calendar...', 'Tracing elemental patterns...', "Discovering your pet's personality..."];
/** Particles: [ring radius, seconds per lap, start offset in laps, dot radius]. */
const PARTICLES = [[145, 13, 0.05, 1.7], [145, 13, 0.38, 1.2], [145, 13, 0.71, 1.5], [158, 22, 0.2, 1.1], [158, 22, 0.62, 1.4], [112, 16, 0.12, 1.3], [112, 16, 0.55, 1.1], [112, 16, 0.86, 1.5]];
const STARS = [[14, 9, 0], [82, 6, 1.1], [90, 24, 2.3], [28, 22, 0.6], [60, 15, 1.8], [7, 40, 2.9], [94, 47, 0.3], [46, 5, 1.4]];

interface Props {
  /** State of the real calculation. The scene never completes on a timer alone. */
  status: 'pending' | 'ready' | 'error';
  onDone: () => void;
  onRetry: () => void;
  onEdit: () => void;
}
/**
 * "Preparing Your Reading". Image assets sit still inside wrappers; only the wrappers animate,
 * and only with transform and opacity. Every keyframe starts hidden and rests visible, so
 * prefers-reduced-motion shows the finished scene.
 */
export function CelestialLoader({ status, onDone, onRetry, onEdit }: Props) {
  const [line, setLine] = useState(0);
  const [minDone, setMinDone] = useState(false);
  useEffect(() => {
    const t = [setTimeout(() => setLine(1), 1400), setTimeout(() => setLine(2), 3200), setTimeout(() => setMinDone(true), MIN_VIEW_MS)];
    return () => t.forEach(clearTimeout);
  }, []);
  const failed = status === 'error';
  const done = status === 'ready' && minDone;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => doneRef.current(), READY_HOLD_MS);
    return () => clearTimeout(t);
  }, [done]);
  const message = done ? 'Your reading is ready.' : LINES[line];

  return (
    <div className={'sky ld' + (done ? ' is-done' : '') + (failed ? ' is-error' : '')}>
      <div className="ld-bg" aria-hidden="true">
        <div className="stars" />
        {STARS.map(([x, y, d], i) => <i className="st" key={i} style={{ left: x + '%', top: y + '%', animationDelay: -d + 's' }} />)}
        <div className="drift d1"><div className="cloud" /></div>
        <div className="drift d2"><div className="cloud" /></div>
        <div className="drift d3"><div className="cloud" /></div>
        <div className="land"><img src={asset('scenes/mountains.png')} alt="" /></div>
        <i className="petal p1" /><i className="petal p2" /><i className="petal p3" />
      </div>

      <section className="screen loading">
        <h1 className="title center ld-in">Preparing<br />Your Reading</h1>
        <div className="orbit">
          <div className="goldlight" aria-hidden="true" />
          <svg className="rings" viewBox="0 0 330 330" aria-hidden="true" focusable="false">
            <circle className="ring ring-faint" cx="165" cy="165" r="158" />
            <circle className="ring ring-main" cx="165" cy="165" r="145" pathLength={1} />
            <circle className="ring ring-inner" cx="165" cy="165" r="112" pathLength={1} />
            <g className="particles">
              {PARTICLES.map(([r, s, o, pr], i) => (
                <g className="pt" key={i} style={{ animationDuration: s + 's', animationDelay: -s * o + 's' }}><circle cx="165" cy={165 - r} r={pr} /></g>
              ))}
            </g>
          </svg>
          <div className="breath"><img className="sleeper" src={asset('scenes/sleeping.webp')} width={810} height={593} alt="Hachi asleep on a cloud" /></div>
          <div className="orbs">
            {ELEMENTS.map(([file, glyph, name], i) => (
              <div className="arm" key={file} style={{ ['--i' as string]: i }}>
                <div className="upright">
                  <div className="orb-glow" />
                  <div className="orb-lit"><img src={asset(`elements/orb-${file}.png`)} alt={`${glyph} ${name}`} /></div>
                </div>
              </div>
            ))}
          </div>
          <Sparkle className="tw-s" style={{ position: 'absolute', left: '10%', top: '6%', opacity: 0.8 }} />
        </div>

        {failed ? (
          <div className="card retry" role="alert">
            <h2 className="heading">The reading didn't finish</h2>
            <p>Something interrupted the chart calculation. Your pet's details are still here.</p>
            <div className="cta stack">
              <GlassButton onClick={onRetry}>Try again</GlassButton>
              <button type="button" className="textlink" onClick={onEdit}>Edit pet details</button>
            </div>
          </div>
        ) : (
          <div className="status" role="status" aria-live="polite">
            <p className="whisper" key={message}>{message}</p>
            <div className="dots" aria-hidden="true"><i /><i /><i /></div>
          </div>
        )}
      </section>
    </div>
  );
}
