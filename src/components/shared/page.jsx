import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

export function PageHeader({ title, children, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <title>{`${title} | Dukkan`}</title>
      <div className="space-y-1">
        <h1 className="font-heading text-3xl font-bold tracking-tight">{title}</h1>
        {children && <p className="max-w-prose text-muted-foreground">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only z-50 rounded-md bg-card px-4 py-2 font-medium text-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      Skip to content
    </a>
  );
}

// The main region. A single-page app does not move the focus when the page
// changes, so keyboard and screen reader users would stay on the old link.
export function Main({ className, children }) {
  const { pathname } = useLocation();
  const ref = useRef(null);
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    if (!ref.current.contains(document.activeElement)) ref.current.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <main id="main" ref={ref} tabIndex={-1} className={`outline-none ${className ?? ''}`}>
      {children}
    </main>
  );
}
