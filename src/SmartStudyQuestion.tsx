import { useRef, useState } from 'react';
import { ArrowDown, Check, Circle, Diamond, Hexagon, Square, Triangle, X } from 'lucide-react';
import SmartStudyOrderInput from './SmartStudyOrderInput';
import type { SmartStudyDiagram, SmartStudyExercise, SmartStudyFeedback, SmartStudyResponse } from './smartStudyModel';
import { cx, diagramCaption, diagramFigure, nextButton, optionClass, optionLabel, optionLetterClass, optionList, optionNote, type OptionState } from './components/ui/classes';

const reviewList = 'm-0 grid list-none gap-2 p-0';
const reviewItem = (correct: boolean) => cx('grid gap-1 rounded-[10px] px-3.5 py-3 text-14 leading-normal [overflow-wrap:anywhere]',
  correct ? 'bg-success-surface text-success-ink' : 'bg-danger-surface text-danger-ink');

type AnswerProps = {
  feedback: SmartStudyFeedback | null;
  submitting: boolean;
  onAnswer: (response: SmartStudyResponse) => void;
};

const formatLabels: Record<SmartStudyExercise['kind'], string> = {
  single: 'Uma alternativa',
  multiple: 'Selecione todas as corretas',
  boolean: 'Verdadeiro ou falso',
  matching: 'Relacione os pares',
  ordering: 'Coloque em ordem',
  open: 'Resposta aberta',
};

/** Mostra um esquema produzido a partir de dados do agente, com elementos nativos e texto equivalente. */
export function SmartStudyFigure({ diagram }: { diagram: SmartStudyDiagram }) {
  const flow = diagram.layout === 'flow';
  return <figure className={diagramFigure}>
    <ul className={cx('m-0 grid list-none gap-2.5 p-0', !flow && 'grid-cols-[repeat(auto-fit,minmax(min(100%,134px),1fr))] max-[480px]:grid-cols-1')}>
      {diagram.nodes.map((node, index) => <li key={index} className="min-w-0 text-center">
        {flow && index > 0 && <ArrowDown size={16} aria-hidden="true" className="mx-auto mb-2 block text-ink-muted"/>}
        <div className={cx('grid content-center gap-1 rounded-[8px] border border-surface-strong bg-surface p-2.5 [overflow-wrap:anywhere]', flow ? 'mx-auto h-auto max-w-90' : 'h-full')}>
          <strong>{node.label}</strong>{node.detail && <span className="text-13 leading-normal">{node.detail}</span>}
        </div>
      </li>)}
    </ul>
    <figcaption className={diagramCaption}>{diagram.description}</figcaption>
  </figure>;
}

/** Alterna o controle conforme a questão. O estado de edição vive enquanto a mesma questão está aberta. */
export function SmartStudyAnswer({ exercise, ...props }: AnswerProps & { exercise: SmartStudyExercise }) {
  return <div className="min-w-0">
    <p className="mt-0 mb-3 text-13 font-[750] text-ink-muted" id="smart-answer-format">{formatLabels[exercise.kind]}</p>
    <AnswerControl exercise={exercise} {...props}/>
  </div>;
}

function AnswerControl({ exercise, ...props }: AnswerProps & { exercise: SmartStudyExercise }) {
  switch (exercise.kind) {
    case 'single':
    case 'multiple':
      return <ChoiceAnswer {...props} kind={exercise.kind} options={exercise.options}/>;
    case 'boolean':
      return <ChoiceAnswer {...props} kind="boolean" options={['Verdadeiro', 'Falso']}/>;
    case 'matching':
      return <MatchingAnswer {...props} terms={exercise.terms} descriptions={exercise.descriptions}/>;
    case 'ordering':
      return <OrderingAnswer {...props} items={exercise.items}/>;
    case 'open':
      return <OpenAnswer {...props}/>;
  }
}

function selectionIndices(response: SmartStudyResponse | undefined): number[] {
  if (response?.kind === 'multiple') return response.value;
  if (response?.kind === 'single') return [response.value];
  if (response?.kind === 'boolean') return [response.value ? 0 : 1];
  return [];
}

function ChoiceAnswer({ kind, options, feedback, submitting, onAnswer }: AnswerProps & {
  kind: 'single' | 'multiple' | 'boolean';
  options: string[];
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const submitted = selectionIndices(feedback?.submitted);
  const correct = selectionIndices(feedback?.solution);

  function choose(index: number) {
    if (kind === 'multiple') {
      setSelected(current => current.includes(index) ? current.filter(choice => choice !== index) : [...current, index]);
    } else if (kind === 'boolean') {
      onAnswer({ kind, value: index === 0 });
    } else {
      onAnswer({ kind, value: index });
    }
  }

  return <>
    <div className={optionList} role="group" aria-labelledby="smart-answer-format">
      {options.map((option, index) => {
        const picked = (feedback ? submitted : selected).includes(index);
        const isCorrect = correct.includes(index);
        const state: OptionState = feedback
          ? isCorrect ? 'correct' : picked ? 'wrong' : 'muted'
          : picked ? 'picked' : 'neutral';
        return <button key={index} type="button" className={optionClass(state)}
          disabled={!!feedback || submitting} aria-pressed={kind === 'multiple' ? picked : undefined}
          onClick={() => choose(index)}>
          {kind !== 'boolean' && <span className={optionLetterClass(state)} aria-hidden="true">{String.fromCharCode(65 + index)}</span>}
          <span className={optionLabel}>{option}
            {feedback && isCorrect && <small className={optionNote}>{picked ? 'Sua escolha · Correta' : 'Resposta correta'}</small>}
            {feedback && picked && !isCorrect && <small className={optionNote}>Sua escolha · Incorreta</small>}
          </span>
          {!feedback && picked && <SelectionCheck/>}
          {feedback && isCorrect && <Check size={17} aria-hidden="true"/>}
          {feedback && picked && !isCorrect && <X size={17} aria-hidden="true"/>}
        </button>;
      })}
    </div>
    {kind === 'multiple' && !feedback && <ConfirmAnswer disabled={!selected.length || submitting}
      onClick={() => onAnswer({ kind, value: selected })}/>}
  </>;
}

function SelectionCheck() {
  return <span className="grid h-7 w-7 flex-[0_0_28px] place-items-center rounded-full bg-selection-ink text-selection-fill" aria-hidden="true"><Check size={15} strokeWidth={3}/></span>;
}

const pairSymbols = [Circle, Diamond, Triangle, Square, Hexagon];

/** O mesmo símbolo acompanha o termo e a descrição escolhida, inclusive ao trocar a associação. */
function PairMark({ index, picked = false }: { index: number; picked?: boolean }) {
  const Symbol = pairSymbols[index % pairSymbols.length];
  return <span className={cx('grid h-7 w-7 flex-[0_0_28px] place-items-center rounded-[8px] text-selection-ink', picked ? 'bg-current/16' : 'bg-selection-fill')} aria-hidden="true"><Symbol size={14} strokeWidth={2.75}/></span>;
}

function MatchingAnswer({ terms, descriptions, feedback, submitting, onAnswer }: AnswerProps & {
  terms: string[];
  descriptions: string[];
}) {
  const [termIndex, setTermIndex] = useState<number | null>(null);
  const [pairs, setPairs] = useState<(number | null)[]>(() => terms.map(() => null));

  const termButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const descriptionButtons = useRef<(HTMLButtonElement | null)[]>([]);

  function selectTerm(index: number) {
    setTermIndex(index);
    const accessibleDescription = pairs[index] ?? descriptions.findIndex((_, choice) => !pairs.includes(choice));
    descriptionButtons.current[accessibleDescription]?.focus();
  }

  function pair(descriptionIndex: number) {
    if (termIndex === null) return;
    const nextPairs = pairs.map((description, index) => {
      if (index === termIndex) return descriptionIndex;
      return description === descriptionIndex ? null : description;
    });
    setPairs(nextPairs);
    setTermIndex(null);
    const nextTerm = nextPairs.indexOf(null);
    if (nextTerm >= 0) termButtons.current[nextTerm]?.focus();
  }

  if (feedback?.submitted.kind === 'matching' && feedback.solution.kind === 'matching') {
    const submitted = feedback.submitted.value;
    const solution = feedback.solution.value;
    return <ul className={reviewList}>
      {terms.map((term, index) => <li key={index} className={reviewItem(submitted[index] === solution[index])}>
        <strong>{term}</strong>
        <span>{submitted[index] === solution[index] ? 'Correto' : 'Sua associação'} · {descriptions[submitted[index]]}</span>
        {submitted[index] !== solution[index] && <span>Associação correta · {descriptions[solution[index]]}</span>}
      </li>)}
    </ul>;
  }

  return <>
    <div className="mt-0 mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
      <p className="m-0 text-13 leading-normal text-ink-muted" aria-live="polite">{termIndex === null ? 'Escolha um termo e depois a descrição correspondente.' : `Escolha a descrição de ${terms[termIndex]}.`}</p>
      <span className="text-13 font-bold text-ink-muted">{pairs.filter(description => description !== null).length} de {terms.length} pares</span>
    </div>
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 max-[480px]:grid-cols-1">
      <div className="grid content-start gap-2" role="group" aria-label="Termos">
        {terms.map((term, index) => {
          const chosenDescription = pairs[index];
          const picked = termIndex === index;
          return <button type="button" key={index}
            className={optionClass(picked ? 'picked' : chosenDescription !== null ? 'linked' : 'neutral')}
            ref={button => { termButtons.current[index] = button; }} disabled={submitting}
            aria-pressed={picked} onClick={() => selectTerm(index)}>
            {chosenDescription !== null && <PairMark index={index} picked={picked}/>}
            <span className={optionLabel}>{term}
              {chosenDescription !== null && <span className="visually-hidden">. Associado a {descriptions[chosenDescription]}</span>}
            </span>
            {picked && <SelectionCheck/>}
          </button>;
        })}
      </div>
      <div className="grid content-start gap-2" role="group" aria-label="Descrições">
        {descriptions.map((description, index) => {
          const assignedTerm = pairs.indexOf(index);
          return <button type="button" key={index} className={optionClass(assignedTerm >= 0 ? 'linked' : 'neutral')}
            aria-disabled={termIndex === null || submitting}
            ref={button => { descriptionButtons.current[index] = button; }} onClick={() => { if (!submitting) pair(index); }}>
            {assignedTerm >= 0 && <PairMark index={assignedTerm}/>}
            <span className={optionLabel}>{description}
              {assignedTerm >= 0 && <span className="visually-hidden">. Associada a {terms[assignedTerm]}</span>}
            </span>
          </button>;
        })}
      </div>
    </div>
    <ConfirmAnswer disabled={pairs.includes(null) || submitting}
      onClick={() => onAnswer({ kind: 'matching', value: pairs.filter(index => index !== null) })}/>
  </>;
}

function OrderingAnswer({ items, feedback, submitting, onAnswer }: AnswerProps & { items: string[] }) {
  const [order, setOrder] = useState(() => items.map((_, index) => index));

  if (feedback?.submitted.kind === 'ordering' && feedback.solution.kind === 'ordering') {
    const submitted = feedback.submitted.value;
    return <ol className={reviewList} aria-label="Ordem correta">
      {feedback.solution.value.map((item, position) => <li key={item} className={reviewItem(item === submitted[position])}>
        <strong>{position + 1}. {items[item]}</strong>
        <span>{item === submitted[position] ? 'Posição correta' : `Na sua posição ${position + 1} · ${items[submitted[position]]}`}</span>
      </li>)}
    </ol>;
  }

  return <>
    <SmartStudyOrderInput items={items} order={order} disabled={submitting} onChange={setOrder}/>
    <ConfirmAnswer disabled={submitting} onClick={() => onAnswer({ kind: 'ordering', value: order })}/>
  </>;
}

function OpenAnswer({ feedback, submitting, onAnswer }: AnswerProps) {
  const [text, setText] = useState('');
  if (feedback?.submitted.kind === 'open') {
    return <div className="rounded-[12px] bg-surface-muted px-4 py-3.25 text-ink [overflow-wrap:anywhere]"><strong>Sua resposta</strong><p className="mt-1.25 mb-0 whitespace-pre-wrap">{feedback.submitted.value}</p></div>;
  }
  const maxCharacters = 6000;
  return <div aria-busy={submitting}>
    <textarea className="block min-h-37 w-full resize-y rounded-[12px] border border-ink-muted bg-canvas px-4 py-3.75 leading-[1.65] text-ink placeholder:text-ink-muted placeholder:opacity-100 focus:border-focus focus:outline-2 focus:outline-offset-2 focus:outline-focus" aria-labelledby="smart-answer-format" rows={6} maxLength={maxCharacters}
      placeholder="Digite sua resposta aqui…" disabled={submitting} value={text}
      onChange={event => setText(event.target.value)}/>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
      <span className="text-12 tabular-nums text-ink-muted">{text.length.toLocaleString('pt-BR')} / {maxCharacters.toLocaleString('pt-BR')} caracteres</span>
      <ConfirmAnswer className="m-0 ml-auto" disabled={submitting || !text.trim()} label={submitting ? 'Corrigindo…' : 'Enviar resposta'}
        onClick={() => onAnswer({ kind: 'open', value: text.trim() })}/>
    </div>
  </div>;
}

function ConfirmAnswer({ disabled, label = 'Confirmar resposta', className = 'mt-5 ml-auto', onClick }: {
  disabled: boolean;
  label?: string;
  className?: string;
  onClick: () => void;
}) {
  return <button type="button" className={cx(nextButton, className)} disabled={disabled} onClick={onClick}>{label}</button>;
}
