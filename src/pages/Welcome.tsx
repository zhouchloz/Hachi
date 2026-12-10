import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RestoreModal } from '../components/Premium';
import { ArrowIcon, GlassButton, Sky, Sparkle, asset } from '../components/ui';

export default function Welcome() {
  const nav = useNavigate();
  const [restoring, setRestoring] = useState(false);
  return (
    <Sky mountains>
      <section className="screen welcome">
        <div className="hero">
          <img src={asset('scenes/hero-card.webp')} width={978} height={1302} fetchPriority="high" alt="Hachi, a Shiba Inu, looking up at a glowing full moon among cherry blossoms and stars, with the handwritten Hachi logo" />
        </div>
        <div className="welcome-copy">
          <h1 className="display">Your pet has secrets.</h1>
          <p className="lede">Discover your pet's personality, hidden quirks, and connection with you through Chinese astrology.</p>
          <div className="rule" aria-hidden="true"><span /><Sparkle /><span /></div>
        </div>
        <div className="cta stack">
          <GlassButton onClick={() => nav('/pet')}>Start Reading <ArrowIcon /></GlassButton>
          <nav className="footlinks" aria-label="Footer">
            <button type="button" className="textlink onsky" onClick={() => setRestoring(true)}>Restore Purchase</button>
            <a className="textlink onsky" href={import.meta.env.BASE_URL + 'legal.html'}>Privacy and terms</a>
          </nav>
        </div>
        {restoring && <RestoreModal onClose={() => setRestoring(false)} onRestored={() => nav('/reading')} />}
      </section>
    </Sky>
  );
}
