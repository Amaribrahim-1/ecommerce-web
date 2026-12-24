import { Outlet, ScrollRestoration, useNavigation } from 'react-router';
import { Toaster } from '@/components/ui/sonner';
import { DemoBanner } from '@/mocks/demo-ui';

export function Root() {
  const isNavigating = useNavigation().state !== 'idle';
  return (
    <>
      {import.meta.env.DEV && <DemoBanner />}
      {isNavigating && (
        <div
          className="fixed inset-x-0 top-0 z-50 h-1 animate-pulse bg-saffron"
          role="progressbar"
          aria-label="Loading page"
        />
      )}
      <Outlet />
      <Toaster position="top-center" />
      <ScrollRestoration />
    </>
  );
}
