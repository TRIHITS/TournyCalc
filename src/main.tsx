import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { getDeviceCapabilities } from './utils/platform.ts';
import './index.css';

const caps = getDeviceCapabilities();
if (typeof document !== 'undefined') {
  document.documentElement.dataset.deviceTier = caps.tier;
}

if (typeof window !== 'undefined' && caps.supportsServiceWorker) {
  navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      void reg.update().catch(() => undefined);
    })
    .catch(() => {
      // Ignore registration blocks in restricted preview or sandboxed iframes
    });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
