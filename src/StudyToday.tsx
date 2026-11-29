import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, Clock3, Layers2 } from 'lucide-react';
import AgentSelect from './AgentSelect';
import { getFlashcardQueue } from './flashcardSchedule';
import { selectSubjectFlashcards, type StudySubject } from './studySubjects';
import StudySession, { type SessionActions } from './StudySession';
import { buildStudySession, type SessionItem } from './studySessionModel';
import './study-today.css';

const sessionDurations = [5, 10, 15].map(minutes => ({ value: String(minutes), label: `${minutes} min` }));

type Props = SessionActions & {
  subject: StudySubject;
  onOpenFlashcards: () => void;
};

/** Mostra a fila de revisão e a sessão rápida apenas para a matéria aberta. */
export default function StudyToday({ subject, onOpenFlashcards, onRate, onAnswer }: Props) {
  const [minutes, setMinutes] = useState(10);
  const [session, setSession] = useState<{ items: SessionItem[]; deadline: number } | null>(null);
  const [now, setNow] = useState(Date.now);
  const { dueCards, nextDueAt } = getFlashcardQueue(selectSubjectFlashcards(subject), now);
  const attempt = subject.testAttempt;
  const nextChangeAt = Math.min(nextDueAt ?? Infinity,
    attempt && attempt.submittedAt === undefined && attempt.deadline > now ? attempt.deadline : Infinity);
  const canStartSession = buildStudySession([subject], minutes, now).length > 0;

  useEffect(() => {
    const refreshClock = () => setNow(Date.now());
    const timeout = !Number.isFinite(nextChangeAt) ? undefined
      : window.setTimeout(refreshClock, Math.min(2_147_483_647, Math.max(1, nextChangeAt - Date.now())));
    window.addEventListener('focus', refreshClock);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('focus', refreshClock);
    };
  }, [nextChangeAt, now]);

  function startSession() {
    const startedAt = Date.now();
    const items = buildStudySession([subject], minutes, startedAt);
    if (items.length) setSession({ items, deadline: startedAt + minutes * 60_000 });
  }

  return <div className="guide-page study-today-page">
    <div className="guide-heading">
      <div><h1>Estudar hoje</h1><p>{subject.name}</p></div>
      <div className="guide-heading-icon"><CalendarDays size={25} aria-hidden="true"/></div>
    </div>
    {session ? <StudySession {...session} onClose={() => { setSession(null); setNow(Date.now()); }} onRate={onRate} onAnswer={onAnswer}/>
      : <section className="study-today-panel" aria-labelledby="study-today-session">
        <div className="study-session-start">
          <div>
            <div className="study-today-panel-heading"><Clock3 size={18} aria-hidden="true"/><h2 id="study-today-session">Sessão rápida</h2></div>
            <p>{canStartSession ? 'Revise os cartões e refaça questões que errou nesta matéria.' : 'Nenhum cartão ou questão para revisar agora.'}</p>
          </div>
          <div className="study-session-actions">
            <AgentSelect label="Duração" value={String(minutes)} options={sessionDurations}
              onChange={duration => setMinutes(Number(duration))}/>
            <button type="button" className="test-button" disabled={!canStartSession} onClick={startSession}>Começar sessão</button>
          </div>
        </div>
        {dueCards.length > 0 && <div className="study-today-queue">
          <span><Layers2 size={17} aria-hidden="true"/> {dueCards.length} {dueCards.length === 1 ? 'cartão disponível' : 'cartões disponíveis'}</span>
          <button type="button" className="study-today-review" onClick={onOpenFlashcards}>
            Revisar flashcards <ArrowRight size={15} aria-hidden="true"/>
          </button>
        </div>}
      </section>}
  </div>;
}
