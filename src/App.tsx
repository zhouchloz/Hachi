import { useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CelestialLoader } from './animation/CelestialLoader';
import Compatibility from './pages/Compatibility';
import CompatibilityResult from './pages/CompatibilityResult';
import PetDetails from './pages/PetDetails';
import Preparing from './pages/Preparing';
import Reading from './pages/Reading';
import Welcome from './pages/Welcome';
import { PurchaseModal } from './components/Premium';
import { useSession } from './state/session';

export default function App() {
  const location = useLocation();
  const nav = useNavigate();
  const frame = useRef<HTMLElement>(null);
  const { calc, startReading, finishLoader, loaderExiting } = useSession();
  const preparing = location.pathname === '/preparing';

  useEffect(() => { frame.current?.scrollTo(0, 0); frame.current?.focus({ preventScroll: true }); }, [location.pathname]);

  const loaderStatus = calc.status === 'ready' ? 'ready' : calc.status === 'error' ? 'error' : 'pending';
  return (
    <div className="stage">
      <div className="stars far" aria-hidden="true" />
      <main className={'frame' + (preparing ? ' frame--locked' : '')} ref={frame} tabIndex={-1}>
        <div className="view" key={location.pathname}>
          <Routes location={location}>
            <Route path="/" element={<Welcome />} />
            <Route path="/pet" element={<PetDetails />} />
            <Route path="/preparing" element={<Preparing />} />
            <Route path="/reading" element={<Reading />} />
            <Route path="/bond" element={<Compatibility />} />
            <Route path="/bond/result" element={<CompatibilityResult />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        {(preparing || loaderExiting) && (
          <div className={'layer' + (loaderExiting ? ' layer--exit' : '')} aria-hidden={loaderExiting || undefined}>
            <CelestialLoader key={calc.attempt} status={loaderStatus}
              onDone={() => { finishLoader(); nav('/reading', { replace: true }); }}
              onRetry={startReading} onEdit={() => nav('/pet')} />
          </div>
        )}
        <PurchaseModal />
      </main>
    </div>
  );
}
