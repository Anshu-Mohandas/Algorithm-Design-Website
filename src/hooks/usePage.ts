import { useLayoutEffect } from 'react';

/** Sets the tab title and the accent colour used by buttons, links and focus rings. */
export function usePage(title: string, accent = '#38c6f4'): void {
  useLayoutEffect(() => {
    document.title = title === '' ? 'TreeSpace 3D' : `${title} | TreeSpace 3D`;
    document.documentElement.style.setProperty('--accent', accent);
  }, [title, accent]);
}
