type SkeletonKind = 'reading' | 'question' | 'cards';

/** Reserva o espaço aproximado da primeira atividade enquanto a área está vazia. */
export default function StudySkeleton({ kind, label }: { kind: SkeletonKind; label: string }) {
  return <section className={`study-skeleton skeleton-${kind}`} role="status">
    <span>{label}</span>
    <div className="skeleton-shapes" aria-hidden="true">
      <div className="skeleton-title"/>
      {kind !== 'cards' && Array.from({ length: kind === 'question' ? 4 : 5 }, (_, index) => <div className="skeleton-line" key={index}/>)}
    </div>
  </section>;
}
