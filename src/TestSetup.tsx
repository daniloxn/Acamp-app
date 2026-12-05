import { useId, type FormEvent, type ReactNode } from 'react';
import { Clock3, ClipboardList, LoaderCircle, Minus, Plus, Sparkles } from 'lucide-react';
import { testDifficulties, type TestSettings } from './studyTestModel';
import { actionButton, actionButtonSecondary, alertBox, card, cardIcon, cardTitle, cx, testNote } from './components/ui/classes';

const fieldCaption = 'mt-0 mb-2 block p-0 text-13 font-extrabold text-ink';
const controlTrack = 'grid h-12 items-stretch gap-1 rounded-[12px] border border-surface-strong bg-surface p-1';

type Props = {
  settings: TestSettings;
  generating: boolean;
  isTauri: boolean;
  error: string;
  onChange: (settings: TestSettings) => void;
  onGenerate: (event: FormEvent<HTMLFormElement>) => void;
  onBack?: () => void;
};

/** Reúne os controles de composição da prova e mantém os três níveis de dificuldade à vista. */
export default function TestSetup({ settings, generating, isTauri, error, onChange, onGenerate, onBack }: Props) {
  const titleId = useId();
  const difficultyName = useId();
  const total = (settings.multipleChoice || 0) + (settings.open || 0);
  return <form className={cx(card, 'max-sm:p-4.25')} aria-labelledby={titleId} onSubmit={onGenerate}>
    <header className="mb-6.5 flex items-center gap-3.25 max-sm:mb-4">
      <span className={cardIcon}><ClipboardList size={22} aria-hidden="true"/></span>
      <h2 id={titleId} className={cardTitle}>Configurar prova</h2>
    </header>
    <div className="grid grid-cols-2 gap-5 max-sm:gap-3 max-[345px]:grid-cols-1">
      <TestNumberField label="Questões de marcar" value={settings.multipleChoice} min={0} max={20}
        disabled={generating} onChange={multipleChoice => onChange({ ...settings, multipleChoice })}/>
      <TestNumberField label="Questões abertas" value={settings.open} min={0} max={20}
        disabled={generating} onChange={open => onChange({ ...settings, open })}/>
      <TestNumberField className="max-sm:col-span-full" label="Tempo de prova (minutos)" value={settings.minutes} min={1} max={180}
        disabled={generating} onChange={minutes => onChange({ ...settings, minutes })}/>
      <fieldset className="m-0 min-w-0 border-0 p-0 max-sm:col-span-full" disabled={generating}>
        <legend className={fieldCaption}>Dificuldade</legend>
        <div className={cx(controlTrack, 'grid-cols-3')}>
          {testDifficulties.map(({ label, value }) => <label key={value} className="relative min-w-0">
            <input className="peer absolute h-px w-px opacity-0" type="radio" name={difficultyName} checked={value === settings.difficulty}
              onChange={() => onChange({ ...settings, difficulty: value })}/>
            <span className="grid h-full cursor-pointer place-items-center rounded-[8px] border border-transparent text-13 font-bold text-ink peer-enabled:hover:bg-surface-muted peer-checked:border-surface-strong peer-checked:bg-surface-muted peer-disabled:cursor-default peer-disabled:opacity-65 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink-muted">{label}</span>
          </label>)}
        </div>
      </fieldset>
    </div>
    <div className="mt-6.25 flex flex-wrap items-center justify-between gap-x-5 gap-y-4 border-t border-surface-strong pt-5 max-sm:mt-4 max-sm:gap-3 max-sm:pt-3.25">
      <div className="text-13">
        <strong>{total} {total === 1 ? 'questão' : 'questões'} <span className="font-semibold text-ink-muted">· Máximo de 20</span></strong>
        <p className="mt-1.5 mb-0 flex items-center gap-1.5 leading-[1.4] text-ink-muted"><Clock3 className="flex-none" size={14} aria-hidden="true"/> O tempo começa quando a prova estiver pronta.</p>
      </div>
      <div className="ms-auto flex flex-wrap gap-2 max-sm:w-full">
        {onBack && <button type="button" className={actionButtonSecondary} disabled={generating}
          onClick={onBack}>Voltar ao resultado</button>}
        <button type="submit" className={cx(actionButton, 'max-sm:min-w-37.5')} disabled={generating || !isTauri}>
          {generating ? <LoaderCircle className="spin" size={17} aria-hidden="true"/> : <Sparkles size={17} aria-hidden="true"/>}
          {generating ? 'Gerando teste…' : 'Gerar teste'}
        </button>
      </div>
    </div>
    {generating && <p className={testNote} role="status">Preparando as questões com o agente configurado.</p>}
    {!isTauri && <p className={testNote}>Abra o aplicativo desktop para gerar um teste.</p>}
    {error && <p className={alertBox} role="alert">{error}</p>}
  </form>;
}

/** Combina digitação direta com passos de uma unidade, seguindo os limites do campo. */
function TestNumberField({ label, value, min, max, disabled, onChange, className }: {
  className?: string;
  label: string;
  value: number;
  min: number;
  max: number;
  disabled: boolean;
  onChange: (nextValue: number) => void;
}) {
  const inputId = useId();
  const changeBy = (step: number) => onChange(Number.isNaN(value) ? min : Math.min(max, Math.max(min, value + step)));
  return <div className={className}>
    <label className={fieldCaption} htmlFor={inputId}>{label}</label>
    <div className={cx(controlTrack, 'grid-cols-[38px_minmax(0,1fr)_38px]')}>
      <StepButton label={`Diminuir: ${label}`} disabled={disabled || Number.isNaN(value) || value <= min}
        onClick={() => changeBy(-1)}><Minus size={16} aria-hidden="true"/></StepButton>
      <input className="w-full min-w-0 rounded-[6px] border-0 bg-transparent p-0 text-center text-16 font-extrabold tabular-nums text-ink [-moz-appearance:textfield] [appearance:textfield] [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-muted" id={inputId} type="number" min={min} max={max} step={1} required disabled={disabled}
        value={Number.isNaN(value) ? '' : value} onChange={event => onChange(event.target.valueAsNumber)}/>
      <StepButton label={`Aumentar: ${label}`} disabled={disabled || value >= max}
        onClick={() => changeBy(1)}><Plus size={16} aria-hidden="true"/></StepButton>
    </div>
  </div>;
}

function StepButton({ label, disabled, onClick, children }: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return <button type="button" className="grid place-items-center rounded-[8px] border border-surface-strong bg-surface p-0 text-ink enabled:hover:bg-surface-muted disabled:cursor-default disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-muted" aria-label={label} disabled={disabled} onClick={onClick}>{children}</button>;
}
