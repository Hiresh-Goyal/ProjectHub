import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';

export interface Crumb {
  label: string;
  to?: string;
}

interface PageMeta {
  title: string;
  crumbs: Crumb[];
}

interface PageMetaContextValue {
  meta: PageMeta;
  setMeta: (meta: PageMeta) => void;
}

const PageMetaContext = createContext<PageMetaContextValue | null>(null);

const EMPTY: PageMeta = { title: '', crumbs: [] };

/** Holds the current page's title and breadcrumb trail so the top bar can render them. */
export function PageMetaProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<PageMeta>(EMPTY);
  const value = useMemo(() => ({ meta, setMeta }), [meta]);
  return <PageMetaContext.Provider value={value}>{children}</PageMetaContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePageMetaValue() {
  const ctx = useContext(PageMetaContext);
  if (!ctx) throw new Error('usePageMetaValue must be used inside PageMetaProvider');
  return ctx.meta;
}

/** Pages call this to set the top-bar title and breadcrumbs, and the browser tab title. */
// eslint-disable-next-line react-refresh/only-export-components
export function usePageMeta(title: string, crumbs: Crumb[] = []) {
  const ctx = useContext(PageMetaContext);
  const crumbKey = JSON.stringify(crumbs);
  useLayoutEffect(() => {
    ctx?.setMeta({ title, crumbs: JSON.parse(crumbKey) as Crumb[] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, crumbKey]);
  useDocumentTitle(title);
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · ProjectHub` : 'ProjectHub';
  }, [title]);
}
