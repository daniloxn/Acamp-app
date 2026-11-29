import { useLayoutEffect, useRef, useState } from 'react';

/** Acompanha o streaming enquanto o leitor permanecer perto do fim da conversa. */
export function useChatScroll(open: boolean, contentKey: string, messageCount: number) {
  const region = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const [awayFromEnd, setAwayFromEnd] = useState(false);

  function handleScroll() {
    const area = region.current;
    if (!area || !open) return;
    pinned.current = area.scrollHeight - area.scrollTop - area.clientHeight <= 64;
    setAwayFromEnd(!pinned.current);
  }

  function followEnd() {
    const area = region.current;
    if (area) area.scrollTo({ top: area.scrollHeight, behavior: 'instant' });
  }

  useLayoutEffect(() => {
    if (open && pinned.current) followEnd();
  }, [open, contentKey, messageCount]);

  function jumpToEnd() {
    pinned.current = true;
    setAwayFromEnd(false);
    followEnd();
  }

  return { region, awayFromEnd, handleScroll, jumpToEnd };
}
