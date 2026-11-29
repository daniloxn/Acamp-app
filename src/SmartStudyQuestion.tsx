import { useRef, useState } from 'react';
import { ArrowDown, Check, Circle, Diamond, Hexagon, Square, Triangle, X } from 'lucide-react';
import SmartStudyOrderInput from './SmartStudyOrderInput';
import type { SmartStudyDiagram, SmartStudyExercise, SmartStudyFeedback, SmartStudyResponse } from './smartStudyModel';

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
  return <figure className="smart-diagram">
    <ul className={flow ? 'smart-diagram-flow' : 'smart-diagram-comparison'}>
      {diagram.nodes.map((node, index) => <li key={index}>
        {flow && index > 0 && <ArrowDown size={16} aria-hidden="true"/>}
        <div><strong>{node.label}</strong>{node.detail && <span>{node.detail}</span>}</div>
      </li>)}
    </ul>
    <figcaption>{diagram.description}</figcaption>
  </figure>;
}

/** Alterna o controle conforme a questão. O estado de edição vive enquanto a mesma questão está aberta. */
export function SmartStudyAnswer({ exercise, ...props }: AnswerProps & { exercise: SmartStudyExercise }) {
  return <div className="smart-answer">
    <p className="smart-format" id="smart-answer-format">{formatLabels[exercise.kind]}</p>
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
    <div className="smart-options" role="group" aria-labelledby="smart-answer-format">
      {options.map((option, index) => {
        const picked = (feedback ? submitted : selected).includes(index);
        const isCorrect = correct.includes(index);
        const state = feedback
          ? isCorrect ? 'correct' : picked ? 'wrong' : 'muted'
          : picked ? 'is-picked' : '';
        return <button key={index} type="button" className={`smart-option ${state}`}
          disabled={!!feedback || submitting} aria-pressed={kind === 'multiple' ? picked : undefined}
          onClick={() => choose(index)}>
          {kind !== 'boolean' && <span className="smart-option-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span>}
          <span className="smart-option-label">{option}
            {feedback && isCorrect && <small>{picked ? 'Sua escolha · Correta' : 'Resposta correta'}</small>}
            {feedback && picked && !isCorrect && <small>Sua escolha · Incorreta</small>}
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
  return <span className="smart-selection-check" aria-hidden="true"><Check size={15} strokeWidth={3}/></span>;
}

const pairSymbols = [Circle, Diamond, Triangle, Square, Hexagon];

/** O mesmo símbolo acompanha o termo e a descrição escolhida, inclusive ao trocar a associação. */
function PairMark({ index }: { index: number }) {
  const Symbol = pairSymbols[index % pairSymbols.length];
  return <span className="smart-pair-mark" aria-hidden="true"><Symbol size={14} strokeWidth={2.75}/></span>;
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
    return <ul className="smart-review-list">
      {terms.map((term, index) => <li key={index} className={submitted[index] === solution[index] ? 'correct' : 'wrong'}>
        <strong>{term}</strong>
        <span>{submitted[index] === solution[index] ? 'Correto' : 'Sua associação'} · {descriptions[submitted[index]]}</span>
        {submitted[index] !== solution[index] && <span>Associação correta · {descriptions[solution[index]]}</span>}
      </li>)}
    </ul>;
  }

  return <>
    <div className="smart-pair-status">
      <p className="smart-control-hint" aria-live="polite">{termIndex === null ? 'Escolha um termo e depois a descrição correspondente.' : `Escolha a descrição de ${terms[termIndex]}.`}</p>
      <span>{pairs.filter(description => description !== null).length} de {terms.length} pares</span>
    </div>
    <div className="smart-pairing">
      <div role="group" aria-label="Termos">
        {terms.map((term, index) => {
          const chosenDescription = pairs[index];
          const picked = termIndex === index;
          return <button type="button" key={index}
            className={`smart-option ${picked ? 'is-picked' : chosenDescription !== null ? 'is-linked' : ''}`}
            ref={button => { termButtons.current[index] = button; }} disabled={submitting}
            aria-pressed={picked} onClick={() => selectTerm(index)}>
            {chosenDescription !== null && <PairMark index={index}/>}
            <span className="smart-option-label">{term}
              {chosenDescription !== null && <span className="visually-hidden">. Associado a {descriptions[chosenDescription]}</span>}
            </span>
            {picked && <SelectionCheck/>}
          </button>;
        })}
      </div>
      <div role="group" aria-label="Descrições">
        {descriptions.map((description, index) => {
          const assignedTerm = pairs.indexOf(index);
          return <button type="button" key={index} className={`smart-option ${assignedTerm >= 0 ? 'is-linked' : ''}`}
            aria-disabled={termIndex === null || submitting}
            ref={button => { descriptionButtons.current[index] = button; }} onClick={() => { if (!submitting) pair(index); }}>
            {assignedTerm >= 0 && <PairMark index={assignedTerm}/>}
            <span className="smart-option-label">{description}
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
    return <ol className="smart-review-list smart-ordered-list" aria-label="Ordem correta">
      {feedback.solution.value.map((item, position) => <li key={item} className={item === submitted[position] ? 'correct' : 'wrong'}>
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
    return <div className="smart-open-review"><strong>Sua resposta</strong><p>{feedback.submitted.value}</p></div>;
  }
  const maxCharacters = 6000;
  return <div className="smart-open-editor" aria-busy={submitting}>
    <textarea className="smart-open-input" aria-labelledby="smart-answer-format" rows={6} maxLength={maxCharacters}
      placeholder="Digite sua resposta aqui…" disabled={submitting} value={text}
      onChange={event => setText(event.target.value)}/>
    <div className="smart-open-actions">
      <span>{text.length.toLocaleString('pt-BR')} / {maxCharacters.toLocaleString('pt-BR')} caracteres</span>
      <ConfirmAnswer disabled={submitting || !text.trim()} label={submitting ? 'Corrigindo…' : 'Enviar resposta'}
        onClick={() => onAnswer({ kind: 'open', value: text.trim() })}/>
    </div>
  </div>;
}

function ConfirmAnswer({ disabled, label = 'Confirmar resposta', onClick }: {
  disabled: boolean;
  label?: string;
  onClick: () => void;
}) {
  return <button type="button" className="smart-next" disabled={disabled} onClick={onClick}>{label}</button>;
}
