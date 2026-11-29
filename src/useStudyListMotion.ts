import { useEffect, useRef } from 'react';
import { reducedMotion } from './appearance';

/** Anima cada cartão visível uma vez, sem esconder o conteúdo antes da rolagem. */
export function useStudyListMotion(subjectCount: number) {
  const list = useRef<HTMLElement>(null);
  const entered = useRef(new WeakSet<Element>());
  useEffect(() => {
    const group = list.current;
    if (!group || reducedMotion() || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        entered.current.add(entry.target);
        entry.target.classList.add('subject-card-entered');
      }
    }, { threshold: .2 });
    for (const card of group.children) {
      if (!entered.current.has(card)) observer.observe(card);
    }
    return () => observer.disconnect();
  }, [subjectCount]);
  return list;
}
