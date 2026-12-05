import { cx } from './components/ui/classes';

type SkeletonKind = 'reading' | 'question' | 'cards';

const shape = 'animate-skeleton bg-surface-strong';
const lineByKind: Record<SkeletonKind, string> = {
  reading: 'h-3 rounded-[6px] [&:nth-child(4n)]:w-[76%] last:w-[60%]',
  question: 'h-10 rounded-[10px]',
  cards: 'h-3 rounded-[6px]',
};

/** Reserva o espaço aproximado da primeira atividade enquanto a área está vazia. */
export default function StudySkeleton({ kind, label }: { kind: SkeletonKind; label: string }) {
  return <section className="my-4 grid gap-3 text-14 text-ink-muted" role="status">
    <span>{label}</span>
    <div className={cx('grid gap-3 rounded-[16px] border border-surface-strong bg-surface p-6', kind === 'cards' && 'min-h-66.25 place-items-center')} aria-hidden="true">
      <div className={cx(shape, 'h-5.5 w-[52%] rounded-[6px]', kind === 'cards' ? 'm-0' : 'mb-2')}/>
      {kind !== 'cards' && Array.from({ length: kind === 'question' ? 4 : 5 }, (_, index) => <div className={cx(shape, lineByKind[kind])} key={index}/>)}
    </div>
  </section>;
}
