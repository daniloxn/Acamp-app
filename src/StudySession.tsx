import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock3, Frown, Meh, Smile, Laugh } from 'lucide-react';
import { flashcardRatings, type FlashcardRating } from './flashcardSchedule';
import type { SessionItem, SessionQuestion } from './studySessionModel';
import { formatRemainingTime, testOptionLetter } from './studyTestModel';
import { ObjectiveReview } from './TestResult';

export type SessionActions = {
  onRate: (subjectId: string, cardId: number, rating: FlashcardRating, now: number) => void;
  onAnswer: (question: SessionQuestion, correct: boolean) => void;
};

const icons = [Frown, Meh, Smile, Laugh];

/** Conduz a sessão na tela inicial e salva cada atividade conforme é concluída. */
export default function StudySession({ items, deadline, onClose, onRate, onAnswer }: SessionActions & {
  items: SessionItem[];
  deadline: number;
  onClose: () => void;
}) {
  const [now, setNow] = useState(Date.now);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [selected, setSelected] = useState<number>();
  const [completed, setCompleted] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const item = items[index];
  const expired = now >= deadline;
  const finished = expired || !item;

  useEffect(() => {
    if (finished) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [finished]);

  useEffect(() => { heading.current?.focus(); }, [index, finished]);

  function advance() {
    setSelected(undefined);
    setRevealed(false);
    setIndex(index + 1);
  }

  function rate(rating: FlashcardRating) {
    if (item?.kind !== 'card' || !revealed || Date.now() >= deadline) return;
    onRate(item.subjectId, item.card.id, rating, Date.now());
    setCompleted(completed + 1);
    advance();
  }

  function answer(option: number) {
    if (item?.kind !== 'question' || selected !== undefined || Date.now() >= deadline) return;
    setSelected(option);
    onAnswer(item, option === item.question.correctIndex);
    setCompleted(completed + 1);
  }

  return <section className="study-session study-today-panel" aria-labelledby="study-session-title">
    <div className="study-session-header">
      <h3 ref={heading} tabIndex={-1} id="study-session-title">{finished ? (expired ? 'Tempo da sessão encerrado' : 'Sessão concluída') : 'Sessão rápida'}</h3>
      {!finished && <span className="test-timer" role="timer" aria-label="Tempo restante da sessão"><Clock3 size={16} aria-hidden="true"/>{formatRemainingTime(deadline, now)}</span>}
    </div>
    {finished ? <p>{completed} de {items.length} {items.length === 1 ? 'atividade concluída' : 'atividades concluídas'}.</p> : <>
      <p className="study-session-meta">{index + 1} de {items.length} · {item.subjectName} · {item.kind === 'card' ? 'Flashcard' : item.topic}</p>
      {item.kind === 'card' ? <>
        <h4>{item.card.term}</h4>
        {revealed ? <>
          <p className="flashcard-explanation">{item.card.explanation}</p>
          <fieldset className="flashcard-ratings">
            <legend>Quanto você lembrou?</legend>
            <div className="flashcard-rating-grid">{flashcardRatings.map((rating, ratingIndex) => {
              const Icon = icons[ratingIndex];
              return <button type="button" key={rating.tone} className={`flashcard-rating ${rating.tone}`} onClick={() => rate(rating)}>
                <Icon size={23} aria-hidden="true"/><strong>{rating.label}</strong><span>{rating.interval}</span>
              </button>;
            })}</div>
          </fieldset>
        </> : <button type="button" className="test-button" onClick={() => setRevealed(true)}>Mostrar explicação</button>}
      </> : <>
        <h4>{item.question.prompt}</h4>
        {selected === undefined ? <div className="smart-options">
          {item.question.options.map((option, optionIndex) => <button type="button" key={optionIndex} className="smart-option" onClick={() => answer(optionIndex)}>
            <span className="smart-option-letter">{testOptionLetter(optionIndex)}</span><span>{option}</span>
          </button>)}
        </div> : <>
          <ObjectiveReview question={item.question} answer={selected}/>
          <button type="button" className="test-button study-session-next" onClick={advance}>
            {index + 1 === items.length ? 'Concluir sessão' : 'Próxima atividade'} <ArrowRight size={16} aria-hidden="true"/>
          </button>
        </>}
      </>}
    </>}
    <button type="button" className="study-today-review study-session-close" onClick={onClose}>{finished ? 'Voltar para Estudar hoje' : 'Encerrar sessão'}</button>
  </section>;
}
