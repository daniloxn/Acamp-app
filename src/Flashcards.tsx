import { reducedMotion } from './appearance';
import StudySkeleton from './StudySkeleton';
import { useEffect, useId, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Clock3, Frown, Layers2, LoaderCircle, Meh, Repeat2, Smile, Laugh, Sparkles } from 'lucide-react';
import type { StudyCliConfig } from './conversation';
import { flashcardRatings, getFlashcardQueue } from './flashcardSchedule';
import type { Flashcard, FlashcardContent, FlashcardDeck, FlashcardRating } from './flashcardSchedule';
import { agentRequest } from './localAgentOptions';
import { selectGuideSource, selectSubjectFlashcardDeck, selectSubjectFlashcards, type StudySubject } from './studySubjects';
import './flashcards.css';

type Props = {
  subject: StudySubject;
  config: StudyCliConfig;
  isTauri: boolean;
  onDeck: (deck: FlashcardDeck) => void;
  onRate: (cardId: number, rating: FlashcardRating, reviewTime: number) => void;
  onMaterials: () => void;
  onActivity: () => void;
};

const ROLL_FALLBACK_MS = 500;
const ratingIcons = [Frown, Meh, Smile, Laugh];
const reviewDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** Coordena a criação do baralho e a revisão dos cartões disponíveis na matéria. */
export default function Flashcards({ subject, config, isTauri, onDeck, onRate, onMaterials, onActivity }: Props) {
  const cardContentId = useId();
  const cardButton = useRef<HTMLButtonElement>(null);
  const source = selectGuideSource(subject.sources);
  const deck = selectSubjectFlashcardDeck(subject);
  const cards = selectSubjectFlashcards(subject);
  const [now, setNow] = useState(Date.now);
  const [revealedCardId, setRevealedCardId] = useState<number | null>(null);
  const [turnover, setTurnover] = useState<{ outgoing: Flashcard; incoming: Flashcard } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const { dueCards, nextDueAt } = getFlashcardQueue(cards, now);
  const currentCard = dueCards.find(card => card.id === revealedCardId) ?? dueCards[0];
  const revealed = !!currentCard && currentCard.id === revealedCardId;
  const frontCard = turnover?.incoming ?? currentCard;
  const backCard = turnover?.outgoing ?? currentCard;

  useEffect(() => {
    if (!turnover) return;
    // Conclui a virada mesmo quando a aba é ocultada durante a transição.
    const timeout = window.setTimeout(() => setTurnover(null), ROLL_FALLBACK_MS);
    return () => window.clearTimeout(timeout);
  }, [turnover]);

  useEffect(() => {
    if (nextDueAt === null) return;
    // Recalcula ao atingir a próxima revisão e ao voltar a uma janela que estava suspensa.
    const refreshClock = () => setNow(Date.now());
    const timeout = window.setTimeout(refreshClock, Math.max(0, nextDueAt - Date.now()));
    window.addEventListener('focus', refreshClock);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('focus', refreshClock);
    };
  }, [nextDueAt, now]);

  async function generateDeck() {
    if (!source || generating || !isTauri) return;
    setGenerating(true);
    setError('');
    try {
      const cards = await invoke<FlashcardContent[]>('generate_flashcards', {
        ...agentRequest(config),
        sources: [source],
        guide: subject.guide?.sourceId === source.id ? subject.guide.text : null,
      });
      setRevealedCardId(null);
      onDeck({ sourceId: source.id, cards: cards.map((card, id) => ({ ...card, id, dueAt: null })) });
    } catch (cause) {
      setError(String(cause));
    } finally {
      setGenerating(false);
      onActivity();
    }
  }

  function rateCurrentCard(rating: FlashcardRating) {
    if (!currentCard || !revealed || turnover) return;
    const reviewTime = Date.now();
    const [incoming] = getFlashcardQueue(cards.filter(card => card.id !== currentCard.id), reviewTime).dueCards;
    if (incoming) {
      cardButton.current?.focus({ preventScroll: true });
      if (!reducedMotion()) {
        setTurnover({ outgoing: currentCard, incoming });
      }
    }
    onRate(currentCard.id, rating, reviewTime);
    setNow(reviewTime);
    setRevealedCardId(null);
  }

  const generateButton = <button type="button" className="generate-button" disabled={generating || !isTauri} onClick={() => void generateDeck()}>
    {generating ? <LoaderCircle className="spin" size={17}/> : <Sparkles size={17}/>}
    {generating ? 'Gerando flashcards…' : 'Gerar flashcards'}
  </button>;

  return <div className="guide-page flashcards-page">
    <div className="guide-heading">
      <div><h1>Flashcards</h1><p>Revise os conceitos de {subject.name} no seu ritmo.</p></div>
      <div className="guide-heading-icon"><Layers2 size={26}/></div>
    </div>

    {!cards.length && generating ? <StudySkeleton kind="cards" label="Preparando o baralho…"/> : !cards.length ? <section className="flashcards-state">
      <Layers2 size={25} aria-hidden="true"/>
      <h2>{source ? 'Crie seu baralho' : 'Adicione um material de estudo'}</h2>
      <p>{source ? <>O ACAMP seleciona os termos mais importantes de <strong>{source.name}</strong> e explica cada um no verso.</>
        : 'Adicione um PDF, DOCX, PPTX, TXT ou MD ao assunto para criar os cartões.'}</p>
      {!source ? <button type="button" className="generate-button" onClick={onMaterials}>Abrir materiais do assunto</button>
        : generateButton}
      {source && !isTauri && <p>Abra o ACAMP no aplicativo desktop para gerar cartões.</p>}
      {error && <p className="guide-error" role="alert">{error}</p>}
    </section> : <>
      <div className="flashcards-count" aria-live="polite">
        <span><Layers2 size={16} aria-hidden="true"/> {cards.length} no baralho</span>
        <span>{dueCards.length} para revisar agora</span>
      </div>
      {frontCard && backCard ? <>
        {/* A frente recebe o próximo termo enquanto o verso ainda mostra a última explicação. */}
        <button ref={cardButton} type="button"
          className={`flashcard-face ${turnover ? 'is-advancing' : revealed ? 'is-revealed' : ''}`}
          aria-label={turnover ? 'Próximo cartão' : revealed ? 'Mostrar termo' : 'Mostrar explicação'}
          aria-disabled={!!turnover}
          aria-describedby={turnover ? undefined : cardContentId}
          onClick={() => {
            if (!turnover && currentCard) setRevealedCardId(revealed ? null : currentCard.id);
          }}>
          <span key={backCard.id} className="flashcard-rotor" onTransitionEnd={event => {
            if (turnover && event.target === event.currentTarget && event.propertyName === 'transform') {
              setTurnover(null);
            }
          }}>
            <span className="flashcard-side flashcard-front" aria-hidden={!!turnover || revealed}>
              <strong className={frontCard.id < 0 ? 'flashcard-review-prompt' : undefined} id={!turnover && !revealed ? cardContentId : undefined}>{frontCard.term}</strong>
              <span className="flashcard-flip" aria-hidden="true"><Repeat2 size={18}/></span>
            </span>
            <span className="flashcard-side flashcard-back" aria-hidden={!!turnover || !revealed}>
              <span className="flashcard-explanation" id={!turnover && revealed ? cardContentId : undefined}>{backCard.explanation}</span>
              <span className="flashcard-flip" aria-hidden="true"><Repeat2 size={18}/></span>
            </span>
          </span>
        </button>
      </> : <section className="flashcards-state" aria-live="polite">
        <Clock3 size={25} aria-hidden="true"/>
        <h2>Revisão em dia</h2>
        {nextDueAt !== null && <p>Próximo cartão em <time dateTime={new Date(nextDueAt).toISOString()}>{reviewDate.format(nextDueAt)}</time>.</p>}
      </section>}
      <fieldset className="flashcard-ratings" disabled={!revealed || !!turnover}>
        <legend>Quanto você lembrou?</legend>
        <div className="flashcard-rating-grid">
          {flashcardRatings.map((rating, index) => {
            const Icon = ratingIcons[index];
            return <button type="button" key={rating.tone} className={`flashcard-rating ${rating.tone}`} onClick={() => rateCurrentCard(rating)}>
              <Icon size={29} aria-hidden="true"/>
              <strong>{rating.label}</strong>
              <span>{rating.interval}</span>
            </button>;
          })}
        </div>
      </fieldset>
      {!deck && source && isTauri && <div className="flashcards-generate-more">{generateButton}</div>}
      {error && <p className="guide-error" role="alert">{error}</p>}
    </>}
  </div>;
}
