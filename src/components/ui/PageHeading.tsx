import type { ReactNode } from 'react';
import { cx } from './classes';

/** Título das telas de estudo, com descrição e ícone opcionais. */
export default function PageHeading({ title, description, icon, className, as: Tag = 'div' }: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  className?: string;
  as?: 'div' | 'header';
}) {
  return <Tag className={cx('flex items-center justify-between gap-6.25', className ?? 'mb-10.5 max-md:mb-7.5')}>
    <div>
      <h1 className="mt-0 mb-2.75 font-heading text-34/[1.2] font-extrabold tracking-[-.035em] text-ink max-md:text-27">{title}</h1>
      {description && <p className="m-0 text-15 leading-[1.55] text-ink-muted">{description}</p>}
    </div>
    {icon && <div className="grid h-13.25 w-13.25 flex-none place-items-center rounded-[15px] bg-surface-muted text-ink-muted max-md:hidden">{icon}</div>}
  </Tag>;
}
