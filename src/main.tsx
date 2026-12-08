import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { CmsProvider } from './contexts/CmsContext.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    void navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        for (const registration of registrations) {
          void registration.unregister().catch(() => {});
        }
      })
      .catch(() => {});
  } catch {
    // Ignore in restricted iframe/browser contexts
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <CmsProvider>
        <App />
      </CmsProvider>
    </ErrorBoundary>
  </StrictMode>,
);
