import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Sky } from '../components/ui';
import { useSession } from '../state/session';

/** Route shell for the loading step. The animated scene itself is the overlay rendered by App. */
export default function Preparing() {
  const { pet, calc, view, booting, startReading } = useSession();
  // Reached directly (refresh, deep link) with saved input: start the calculation.
  useEffect(() => { if (!booting && pet.date && calc.status === 'idle') startReading(); }, [booting, pet.date, calc.status, startReading]);
  if (booting) return <Sky><span className="sr-only">Loading</span></Sky>;
  if (!pet.date) return <Navigate to={view?.chart ? '/reading' : '/pet'} replace />;
  return <Sky><span className="sr-only">Preparing your reading</span></Sky>;
}
