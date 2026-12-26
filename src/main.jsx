import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { queryClient } from '@/lib/query-client';
import { getSession, initSession, onSessionChange } from '@/lib/session';
import './index.css';

let demoMode = null;
if (import.meta.env.DEV) {
  const [{ startDemoApi }, { setDemoMode }] = await Promise.all([
    import('@/mocks/start'),
    import('@/mocks/demo-mode'),
  ]);
  demoMode = await startDemoApi(import.meta.env.VITE_DEMO);
  setDemoMode(demoMode);
}

initSession({ demo: demoMode === 'all' });
// Before React hears about the change, so no private data outlives the session.
onSessionChange(() => {
  if (!getSession()) queryClient.removeQueries({ queryKey: ['user'] });
});

// Imported after the session is ready: creating the router starts the first page.
const { router } = await import('@/app/router');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
