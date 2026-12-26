import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { getDeviceCapabilities } from './utils/platform.ts';
import './index.css';

const caps = getDeviceCapabilities();
if (typeof document !== 'undefined') {
  document.documentElement.dataset.deviceTier = caps.tier;
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
