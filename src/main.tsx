import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import App from './App';
import { SessionProvider } from './state/session';
import './styles/tokens.css';
import './styles/app.css';

const Router = __PREVIEW__ ? MemoryRouter : BrowserRouter;
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <SessionProvider><App /></SessionProvider>
    </Router>
  </StrictMode>,
);
