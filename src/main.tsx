import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './party_v2.css';
import { App } from './App';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore SW registration errors on unsupported/non-HTTPS dev origins
    });
  });
}
