import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Activity, ChevronUp, RefreshCw } from 'lucide-react';
import { cx } from './components/ui/classes';

/** Consulta e exibe as cotas reportadas pelo CLI sem bloquear as outras telas. */
type QuotaBucket = { name: string; remainingPercent: number; resetTime?: string };
type CliUsage = { provider: string; available: boolean; message: string; groups: { name: string; buckets: QuotaBucket[] }[] };
type Props = { program: string; args: string; ready: boolean; refreshKey: number };

function resetLabel(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : `Renova ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date)}`;
}

export default function CliQuota({ program, args, ready, refreshKey }: Props) {
  const [usage, setUsage] = useState<CliUsage | null>(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setTick(value => value + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => { setUsage(null); setError(''); }, [program, args]);

  useEffect(() => {
    if (!ready) return;
    let current = true;
    invoke<CliUsage>('get_cli_usage', { program, args }).then(result => {
      if (current) { setUsage(result); setError(''); }
    }).catch(cause => { if (current) setError(String(cause)); });
    return () => { current = false; };
  }, [program, args, ready, refreshKey, tick]);

  const minimum = usage?.available ? Math.min(...usage.groups.flatMap(group => group.buckets.map(bucket => bucket.remainingPercent))) : null;
  const open = hovered || pinned;

  return <div className="relative" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false); }}>
    <button className="flex w-full items-center gap-2 rounded-[10px] border border-surface-strong bg-surface-muted px-2.75 py-2.25 text-left text-12 font-bold text-ink" type="button" aria-label="Ver limites da IA" aria-expanded={open} onClick={() => setPinned(value => !value)}>
      <Activity size={16}/><span className="flex-1">Limites da IA</span>
      {minimum !== null && Number.isFinite(minimum) && <strong className="text-11 text-accent" title="Menor percentual restante">{minimum}%</strong>}
      <ChevronUp size={14} className={open ? undefined : 'rotate-180'}/>
    </button>
    {open && <section className="absolute bottom-[calc(100%+8px)] left-0 z-5 max-h-[50vh] w-full overflow-auto rounded-[12px] border border-surface-strong bg-surface p-3.25 text-ink shadow-[0_12px_30px_#19382525]" aria-label="Detalhes dos limites da IA">
      <div className="flex items-center justify-between gap-2 text-13"><strong>Limites da IA</strong><button type="button" className="grid place-items-center border-0 bg-transparent p-0.75 text-ink-muted" aria-label="Atualizar limites" title="Atualizar limites" onClick={() => setTick(value => value + 1)}><RefreshCw size={14}/></button></div>
      {usage?.available && usage.groups.map(group => <div className="mt-3.25 border-t border-surface-strong pt-2.5" key={group.name}>
        <h3 className="mt-0 mb-2.25 text-12 font-bold">{group.name}</h3>
        {group.buckets.map(bucket => <div className="my-2.25" key={bucket.name}>
          <div className="flex justify-between gap-2 text-11 text-ink-muted"><span>{bucket.name.replace(' Limit Remaining', '')}</span><strong className="text-ink">{bucket.remainingPercent}%</strong></div>
          <div className="my-1.25 h-1.25 overflow-hidden rounded-[10px] bg-[var(--surface-strong,#c8d9c6)]">
            <span style={{ width: `${bucket.remainingPercent}%` }} className={cx('block h-full rounded-[10px]', bucket.remainingPercent < 20 ? 'bg-[var(--warning-surface,#d99a59)]' : 'bg-[var(--surface-strong,#4e9c68)]')}/>
          </div>
          <small className="text-10 text-ink-muted">{resetLabel(bucket.resetTime)}</small>
        </div>)}
      </div>)}
      {usage && !usage.available && <p className="my-3 text-12 leading-normal text-ink-muted">{usage.message}</p>}
      {error && <p className="my-3 text-12 leading-normal text-danger-ink" role="alert">{error}</p>}
      {(usage || error) && <small className="mt-2.5 block text-10 text-ink-muted">{usage?.available ? 'Dados do agy · atualização automática' : 'Sem estimativa de saldo da conta'}</small>}
    </section>}
  </div>;
}
