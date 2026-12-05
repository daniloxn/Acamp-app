import * as React from 'react';
import { ArrowUp, Check, ChevronRight, Sparkles, Square } from 'lucide-react';
import './thinking-prompt-input.css';

export type ThinkingStatus = 'idle' | 'thinking' | 'answering' | 'done';
export type ThinkingStep = { id: string; text: string; status?: 'active' | 'complete' };
export type ThinkingSubmitOptions = { think: boolean };
export type ThinkingPromptInputProps = {
  status?: ThinkingStatus;
  prompt?: string;
  steps?: ThinkingStep[];
  answer?: string;
  elapsedSeconds?: number;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  think?: boolean;
  defaultThink?: boolean;
  onThinkChange?: (think: boolean) => void;
  onSubmit?: (value: string, options: ThinkingSubmitOptions) => void;
  onStop?: () => void;
  placeholder?: string;
  followUpPlaceholder?: string;
  answerNote?: string;
  disabled?: boolean;
  className?: string;
  /** Usa só o andamento dentro da bolha existente do chat, sem duplicar conversa e compositor. */
  activityOnly?: boolean;
};

const EMPTY_STEPS: ThinkingStep[] = [];
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Expõe apenas etapas observáveis do CLI; não representa raciocínio interno do modelo. */
function ThinkingTimeline({ status, steps, elapsedSeconds }: {
  status: ThinkingStatus;
  steps: ThinkingStep[];
  elapsedSeconds: number;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const regionId = React.useId();
  const open = status === 'thinking' || expanded;
  const seconds = Number.isFinite(elapsedSeconds) ? Math.max(0, Math.round(elapsedSeconds)) : 0;

  React.useEffect(() => {
    if (status === 'thinking' || status === 'idle') setExpanded(false);
  }, [status]);

  if (status === 'idle' || (steps.length === 0 && status !== 'thinking')) return null;

  return <div className="thinking-timeline">
    <button type="button" className={`thinking-timeline__toggle ${status === 'thinking' ? 'is-thinking' : ''}`}
      aria-expanded={open} aria-controls={regionId} disabled={status === 'thinking'}
      onClick={() => setExpanded(!expanded)}>
      <Sparkles size={14} aria-hidden="true"/>
      {status === 'thinking'
        ? <span className="thinking-timeline__shimmer">Preparando a resposta</span>
        : <span>Atividade do agente · {seconds}s</span>}
      {status === 'thinking'
        ? <span className="thinking-timeline__seconds">{seconds}s</span>
        : <ChevronRight size={14} className={open ? 'rotate-90' : ''} aria-hidden="true"/>}
    </button>
    <div id={regionId} hidden={!open} className="thinking-timeline__details">
      <ol>
        {steps.map(step => <li key={step.id} className="thinking-timeline__step">
          <span className="thinking-timeline__marker" aria-hidden="true">
            {step.status === 'complete' ? <Check size={12}/> : <span/>}
          </span>
          <span>{step.text}</span>
        </li>)}
      </ol>
    </div>
  </div>;
}

/** Componente controlado de pergunta, andamento e resposta; integra o chat pelo modo activityOnly. */
export function ThinkingPromptInput({
  status = 'idle', prompt = '', steps = EMPTY_STEPS, answer = '', elapsedSeconds = 0,
  value, defaultValue = '', onValueChange, think, defaultThink = true, onThinkChange,
  onSubmit, onStop, placeholder = 'Pergunte qualquer coisa',
  followUpPlaceholder = 'Faça outra pergunta', answerNote, disabled = false,
  className = '', activityOnly = false,
}: ThinkingPromptInputProps) {
  const [draft, setDraft] = React.useState(defaultValue);
  const [localThink, setLocalThink] = React.useState(defaultThink);
  const [reduced, setReduced] = React.useState(true);
  const transcriptRef = React.useRef<HTMLDivElement>(null);
  const questionRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const inputRectRef = React.useRef<DOMRect | null>(null);
  const previousTurnRef = React.useRef({ status, prompt });
  const inputValue = value ?? draft;
  const thinkingEnabled = think ?? localThink;
  const busy = status === 'thinking' || status === 'answering';
  const paragraphs = answer.split('\n').filter(Boolean);
  const lastBoundary = [...answer.matchAll(/[.!?。！？](?=\s|$)|\n/g)].at(-1);
  const completeAnswer = status === 'done' ? answer : answer.slice(0, lastBoundary ? lastBoundary.index! + 1 : 0).trim();

  React.useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches || document.documentElement.dataset.motion === 'reduce');
    const appearanceObserver = new MutationObserver(update);
    update();
    media.addEventListener('change', update);
    appearanceObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    return () => { media.removeEventListener('change', update); appearanceObserver.disconnect(); };
  }, []);

  // Mede o campo controlado para fazer a pergunta sair do compositor sem duplicar a mensagem.
  React.useLayoutEffect(() => {
    if (activityOnly) return;
    const input = textareaRef.current;
    if (!input) return;
    input.style.height = 'auto';
    const height = Math.max(64, Math.min(input.scrollHeight, 120));
    input.style.height = `${height}px`;
    const rectangle = input.getBoundingClientRect();
    inputRectRef.current = new DOMRect(rectangle.left + 4, rectangle.top + 4, rectangle.width - 8, height - 8);
  }, [inputValue, activityOnly]);

  React.useLayoutEffect(() => {
    if (activityOnly) return;
    const previous = previousTurnRef.current;
    previousTurnRef.current = { status, prompt };
    const newTurn = status !== 'idle' && (previous.status === 'idle' || previous.prompt !== prompt);
    const origin = inputRectRef.current;
    const question = questionRef.current;
    if (!newTurn || !origin || !question || reduced || !question.animate) return;
    const destination = question.getBoundingClientRect();
    if (!destination.width || !destination.height) return;
    question.animate([
      { transform: `translate(${origin.left - destination.left}px, ${origin.top - destination.top}px) scale(${origin.width / destination.width}, ${origin.height / destination.height})` },
      { transform: 'translate(0, 0) scale(1)' },
    ], { duration: 560, easing: EASE });
  }, [status, prompt, reduced, activityOnly]);

  React.useEffect(() => {
    if (activityOnly) return;
    const panel = transcriptRef.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [status, steps, answer, activityOnly]);

  function changeValue(nextValue: string) {
    if (value === undefined) setDraft(nextValue);
    onValueChange?.(nextValue);
  }

  function submit() {
    const message = inputValue.trim();
    if (!message || busy || disabled || !onSubmit) return;
    onSubmit(message, { think: thinkingEnabled });
    changeValue('');
  }

  if (activityOnly) {
    return <ThinkingTimeline status={status} steps={steps} elapsedSeconds={elapsedSeconds}/>;
  }

  return <div data-slot="thinking-prompt-input" data-state={status}
    className={`thinking-prompt-input flex h-full min-h-0 w-full max-w-120 flex-col text-ink ${className}`}>
    {status !== 'idle' && <div ref={transcriptRef} role="region" aria-label="Conversa" tabIndex={0}
      className="mb-4 min-h-0 flex-1 overflow-y-auto rounded-lg outline-none focus-visible:outline-3 focus-visible:outline-focus">
      <div ref={questionRef} className="ml-auto w-fit max-w-[94%] origin-top-left rounded-2xl rounded-br-sm bg-surface-muted px-3.5 py-2.5 text-13 leading-5 text-ink">
        <p className="m-0 break-words">{prompt}</p>
      </div>
      <ThinkingTimeline status={status} steps={steps} elapsedSeconds={elapsedSeconds}/>
      {(status === 'answering' || status === 'done') && <div role="region" aria-label="Resposta" className="mt-4 break-words text-14 leading-6 text-ink">
        {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}{status === 'answering' && index === paragraphs.length - 1 && <span className="thinking-prompt-input__cursor" aria-hidden="true"/>}</p>)}
        {status === 'answering' && paragraphs.length === 0 && <span className="thinking-prompt-input__cursor" aria-hidden="true"/>}
        {answerNote && status === 'done' && <p className="text-11 text-ink-muted">{answerNote}</p>}
      </div>}
    </div>}
    <form className="mt-auto shrink-0 rounded-3xl border border-surface-strong bg-surface p-4 shadow-card"
      onSubmit={event => { event.preventDefault(); submit(); }}>
      <textarea ref={textareaRef} aria-label="Sua pergunta" value={inputValue} disabled={disabled} rows={2}
        placeholder={status === 'idle' ? placeholder : followUpPlaceholder}
        onChange={event => changeValue(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
        className="block h-16 min-h-16 max-h-30 w-full resize-none rounded-lg bg-transparent p-1 text-17 leading-7 text-ink outline-none placeholder:text-ink-muted focus-visible:outline-3 focus-visible:outline-focus disabled:opacity-50"/>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" aria-pressed={thinkingEnabled} disabled={disabled || busy}
          onClick={() => { if (think === undefined) setLocalThink(!thinkingEnabled); onThinkChange?.(!thinkingEnabled); }}
          className="inline-flex h-8 items-center gap-2 rounded-full border border-surface-strong bg-surface-muted px-3 text-12 font-medium text-ink focus-visible:outline-3 focus-visible:outline-focus disabled:opacity-50">
          <Sparkles size={14}/> Pensar {thinkingEnabled && <Check size={12}/>}
        </button>
        <button type={busy ? 'button' : 'submit'} aria-label={busy ? 'Parar resposta' : 'Enviar pergunta'}
          disabled={disabled || (busy ? !onStop : !inputValue.trim() || !onSubmit)}
          onClick={busy ? event => { event.preventDefault(); onStop?.(); } : undefined}
          className="grid h-9 w-9 place-items-center rounded-xl border-0 bg-accent text-white focus-visible:outline-3 focus-visible:outline-focus disabled:opacity-30">
          {busy ? <Square size={13} fill="currentColor"/> : <ArrowUp size={16}/>}
        </button>
      </div>
    </form>
    <span className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
      {status === 'thinking' ? `Preparando resposta. ${steps.at(-1)?.text ?? ''}` : completeAnswer}
    </span>
  </div>;
}

export default ThinkingPromptInput;
