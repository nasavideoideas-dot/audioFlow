import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * Minimal History API router.
 *
 * The public surface (`Link`, `useNavigate`, `useLocation`, `Routes`, `Route`) intentionally
 * mirrors react-router-dom, so this module can be replaced by a re-export of the real library
 * without touching any page component:
 *
 *   export { Link, useNavigate, useLocation, Routes, Route } from 'react-router-dom';
 *
 * Real paths (/about) are used rather than hash fragments (#/about) because search engines
 * treat a fragment as the same URL as the page it hangs off, which would defeat the point of
 * having separate pages.
 */

interface RouterContextValue {
  pathname: string;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function normalizePath(pathname: string): string {
  if (!pathname) return '/';
  // Treat '/about' and '/about/' as the same route.
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

export function BrowserRouter({ children }: { children: React.ReactNode }) {
  const [pathname, setPathname] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    // Back/forward buttons don't fire on pushState, only on popstate.
    const onPopState = () => setPathname(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const next = normalizePath(to);
    if (options?.replace) {
      window.history.replaceState({}, '', next);
    } else {
      window.history.pushState({}, '', next);
    }
    setPathname(next);
    window.scrollTo(0, 0);
  }, []);

  const value = useMemo(() => ({ pathname, navigate }), [pathname, navigate]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('Router hooks must be used inside <BrowserRouter>.');
  return ctx;
}

export function useNavigate() {
  return useRouter().navigate;
}

export function useLocation() {
  const { pathname } = useRouter();
  return { pathname };
}

export function Link({
  to,
  children,
  className,
  onClick,
  ...rest
}: {
  to: string;
  children: React.ReactNode;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'>) {
  const navigate = useNavigate();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    // Leave modified clicks (new tab, download, middle click) to the browser.
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    navigate(to);
  };

  // A real href keeps the link crawlable and lets "open in new tab" work.
  return (
    <a href={to} onClick={handleClick} className={className} {...rest}>
      {children}
    </a>
  );
}

export function Route({ path, element }: { path: string; element: React.ReactNode }) {
  // Rendering is handled by <Routes>; this component only carries configuration.
  void path;
  void element;
  return null;
}

export function Routes({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();

  const routes = React.Children.toArray(children).filter(
    (child): child is React.ReactElement<{ path: string; element: React.ReactNode }> =>
      React.isValidElement(child)
  );

  const match = routes.find((r) => normalizePath(r.props.path) === pathname);
  if (match) return <>{match.props.element}</>;

  // '*' acts as the catch-all, matching react-router's convention.
  const fallback = routes.find((r) => r.props.path === '*');
  return fallback ? <>{fallback.props.element}</> : null;
}
