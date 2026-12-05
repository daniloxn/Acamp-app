import { useLayoutEffect, useRef } from 'react';

/** Posiciona um único realce atrás da aba atual, sem mover os botões. */
export function useSidebarIndicator(destination: string, collapsed: boolean) {
  const sidebar = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const navigation = sidebar.current;
    if (!navigation) return;
    const activeTab = navigation.querySelector<HTMLElement>('[data-sidebar-row][aria-current="page"]');

    function syncIndicator() {
      if (!navigation) return;
      if (!activeTab?.offsetHeight) {
        delete navigation.dataset.indicatorVisible;
        return;
      }
      navigation.style.setProperty('--sidebar-indicator-top', `${activeTab.offsetTop}px`);
      navigation.style.setProperty('--sidebar-indicator-height', `${activeTab.offsetHeight}px`);
      navigation.dataset.indicatorVisible = 'true';
    }

    syncIndicator();
    const observer = new ResizeObserver(syncIndicator);
    observer.observe(navigation);
    navigation.querySelectorAll('[data-sidebar-row]').forEach(row => observer.observe(row));
    return () => observer.disconnect();
  }, [destination, collapsed]);

  return sidebar;
}
