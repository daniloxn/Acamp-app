import { useId, type FormEvent, type ReactNode } from 'react';
import { Clock3, ClipboardList, LoaderCircle, Minus, Plus, Sparkles } from 'lucide-react';
import { testDifficulties, type TestSettings } from './studyTestModel';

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
  return <form className="test-card test-form" aria-labelledby={titleId} onSubmit={onGenerate}>
    <header className="test-form-heading">
      <span className="test-form-icon"><ClipboardList size={22} aria-hidden="true"/></span>
      <h2 id={titleId}>Configurar prova</h2>
    </header>
    <div className="test-settings">
      <TestNumberField label="Questões de marcar" value={settings.multipleChoice} min={0} max={20}
        disabled={generating} onChange={multipleChoice => onChange({ ...settings, multipleChoice })}/>
      <TestNumberField label="Questões abertas" value={settings.open} min={0} max={20}
        disabled={generating} onChange={open => onChange({ ...settings, open })}/>
      <TestNumberField label="Tempo de prova (minutos)" value={settings.minutes} min={1} max={180}
        disabled={generating} onChange={minutes => onChange({ ...settings, minutes })}/>
      <fieldset className="test-difficulty" disabled={generating}>
        <legend>Dificuldade</legend>
        <div className="test-difficulty-options">
          {testDifficulties.map(({ label, value }) => <label key={value}>
            <input type="radio" name={difficultyName} checked={value === settings.difficulty}
              onChange={() => onChange({ ...settings, difficulty: value })}/>
            <span>{label}</span>
          </label>)}
        </div>
      </fieldset>
    </div>
    <div className="test-form-footer">
      <div className="test-form-details">
        <strong>{total} {total === 1 ? 'questão' : 'questões'} <span>· Máximo de 20</span></strong>
        <p><Clock3 size={14} aria-hidden="true"/> O tempo começa quando a prova estiver pronta.</p>
      </div>
      <div className="test-actions">
        {onBack && <button type="button" className="test-button test-button-secondary" disabled={generating}
          onClick={onBack}>Voltar ao resultado</button>}
        <button type="submit" className="test-button" disabled={generating || !isTauri}>
          {generating ? <LoaderCircle className="spin" size={17} aria-hidden="true"/> : <Sparkles size={17} aria-hidden="true"/>}
          {generating ? 'Gerando teste…' : 'Gerar teste'}
        </button>
      </div>
    </div>
    {generating && <p className="test-note" role="status">Preparando as questões com o agente configurado.</p>}
    {!isTauri && <p className="test-note">Abra o aplicativo desktop para gerar um teste.</p>}
    {error && <p className="guide-error" role="alert">{error}</p>}
  </form>;
}

/** Combina digitação direta com passos de uma unidade, seguindo os limites do campo. */
function TestNumberField({ label, value, min, max, disabled, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled: boolean;
  onChange: (nextValue: number) => void;
}) {
  const inputId = useId();
  const changeBy = (step: number) => onChange(Number.isNaN(value) ? min : Math.min(max, Math.max(min, value + step)));
  return <div className="test-number-field">
    <label htmlFor={inputId}>{label}</label>
    <div className="test-number-control">
      <StepButton label={`Diminuir: ${label}`} disabled={disabled || Number.isNaN(value) || value <= min}
        onClick={() => changeBy(-1)}><Minus size={16} aria-hidden="true"/></StepButton>
      <input id={inputId} type="number" min={min} max={max} step={1} required disabled={disabled}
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
  return <button type="button" aria-label={label} disabled={disabled} onClick={onClick}>{children}</button>;
}
