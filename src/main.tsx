import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import App from './App';
import { SessionProvider } from './state/session';
import './styles/tokens.css';
import './styles/app.css';

const Router = __PREVIEW__ ? MemoryRouter : BrowserRouter;

// Vercel Web Analytics: anonymous page-view counts, shown in the Vercel dashboard. The script is served by Vercel from this
// site's own address, so it is only requested on the deployed site (not the prototype, not local development).
if (!__PREVIEW__ && import.meta.env.PROD && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  const s = document.createElement('script'); s.defer = true; s.src = '/_vercel/insights/script.js'; document.head.appendChild(s);
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <SessionProvider><App /></SessionProvider>
    </Router>
  </StrictMode>,
);
