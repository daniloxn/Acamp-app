import { reducedMotion } from './appearance';
import StudySkeleton from './StudySkeleton';
import PageHeading from './components/ui/PageHeading';
import { alertBox, generateButton, guidePage } from './components/ui/classes';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Clock3, Frown, Layers2, LoaderCircle, Meh, Repeat2, Smile, Laugh, Sparkles } from 'lucide-react';
import type { StudyCliConfig } from './conversation';
import { flashcardRatings, getFlashcardQueue } from './flashcardSchedule';
import type { Flashcard, FlashcardContent, FlashcardDeck, FlashcardRating } from './flashcardSchedule';
import { agentRequest } from './localAgentOptions';
import { selectSubjectGuideSource, selectSubjectFlashcardDeck, selectSubjectFlashcards, type StudySubject } from './studySubjects';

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
const ratingColorVars: Record<string, CSSProperties> = {
  red: { '--rating-bg': '#fff0ef', '--rating-fg': '#9f333a', '--rating-bd': '#f0c6c8' } as CSSProperties,
  orange: { '--rating-bg': '#fff3e4', '--rating-fg': '#8b501d', '--rating-bd': '#f1d6b5' } as CSSProperties,
  lime: { '--rating-bg': '#f2f6de', '--rating-fg': '#4c621e', '--rating-bd': '#d7e2b1' } as CSSProperties,
  green: { '--rating-bg': '#e8f6ed', '--rating-fg': '#255c3c', '--rating-bd': '#baddc5' } as CSSProperties,
};

/** Coordena a criação do baralho e a revisão dos cartões disponíveis na matéria. */
export default function Flashcards({ subject, config, isTauri, onDeck, onRate, onMaterials, onActivity }: Props) {
  const cardContentId = useId();
  const cardButton = useRef<HTMLButtonElement>(null);
  const source = selectSubjectGuideSource(subject);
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

  const generateDeckButton = <button type="button" className={generateButton} disabled={generating || !isTauri} onClick={() => void generateDeck()}>
    {generating ? <LoaderCircle className="spin" size={17}/> : <Sparkles size={17}/>}
    {generating ? 'Gerando flashcards…' : 'Gerar flashcards'}
  </button>;

  const sideBase = 'relative [grid-area:1/1] grid place-items-center min-w-0 min-h-[248px] p-[clamp(44px,7vw,60px)_clamp(24px,5vw,44px)] [overflow-wrap:anywhere] [backface-visibility:hidden] [-webkit-backface-visibility:hidden] border border-surface-strong rounded-2xl bg-surface shadow-[0_5px_15px_#20392b0d] transition-[border-color] duration-[160ms] ease group-hover:border-ink-muted';
  const stateCard = 'border border-surface-strong rounded-2xl bg-surface p-[clamp(24px,5vw,42px)] text-ink';

  return <div className={guidePage}>
    <PageHeading title="Flashcards" description={`Revise os conceitos de ${subject.name} no seu ritmo.`} icon={<Layers2 size={26}/>}/>

    {!cards.length && generating ? <StudySkeleton kind="cards" label="Preparando o baralho…"/> : !cards.length ? <section className={stateCard}>
      <Layers2 size={25} aria-hidden="true"/>
      <h2 className="mt-3.5 mb-2 text-ink font-extrabold text-[1.375rem] font-heading">{source ? 'Crie seu baralho' : 'Adicione um material de estudo'}</h2>
      <p className="mb-[18px] leading-relaxed last:mb-0">{source ? <>O ACAMP seleciona os termos mais importantes de <strong>{source.name}</strong> e explica cada um no verso.</>
        : 'Adicione um PDF, DOCX, PPTX, TXT ou MD ao assunto para criar os cartões.'}</p>
      {!source ? <button type="button" className={generateButton} onClick={onMaterials}>Abrir materiais do assunto</button>
        : generateDeckButton}
      {source && !isTauri && <p className="mb-[18px] leading-relaxed last:mb-0">Abra o ACAMP no aplicativo desktop para gerar cartões.</p>}
      {error && <p className={alertBox} role="alert">{error}</p>}
    </section> : <>
      <div className="flex justify-between flex-wrap items-center gap-y-2 gap-x-4 mb-3.5 text-[0.8125rem] text-ink-muted [&>span]:inline-flex [&>span]:items-center [&>span]:gap-[7px]" aria-live="polite">
        <span><Layers2 size={16} aria-hidden="true"/> {cards.length} no baralho</span>
        <span>{dueCards.length} para revisar agora</span>
      </div>
      {frontCard && backCard ? <>
        <button ref={cardButton} type="button"
          className={`group block w-full border-0 rounded-2xl p-0 bg-transparent text-ink [perspective:1100px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px] ${turnover ? 'cursor-default' : ''}`}
          aria-label={turnover ? 'Próximo cartão' : revealed ? 'Mostrar termo' : 'Mostrar explicação'}
          aria-disabled={!!turnover}
          aria-describedby={turnover ? undefined : cardContentId}
          onClick={() => {
            if (!turnover && currentCard) setRevealedCardId(revealed ? null : currentCard.id);
          }}>
          <span key={backCard.id} className="grid [transform-style:preserve-3d] transition-transform duration-[430ms] [transition-timing-function:cubic-bezier(.22,.65,.26,1)]"
            style={{ transform: turnover ? 'rotateY(360deg)' : revealed ? 'rotateY(180deg)' : undefined }}
            onTransitionEnd={event => {
              if (turnover && event.target === event.currentTarget && event.propertyName === 'transform') {
                setTurnover(null);
              }
            }}>
            <span className={sideBase} aria-hidden={!!turnover || revealed}>
              <strong className={`max-w-full font-extrabold leading-[1.2] font-heading ${frontCard.id < 0 ? 'max-w-[38ch] text-[clamp(1.1875rem,3.2vw,1.6875rem)] leading-[1.4]' : 'text-[clamp(1.4375rem,4vw,2.1875rem)]'}`} id={!turnover && !revealed ? cardContentId : undefined}>{frontCard.term}</strong>
              <span className="absolute end-3.5 bottom-3.5 grid place-items-center w-[33px] h-[33px] rounded-full bg-surface-muted text-ink" aria-hidden="true"><Repeat2 size={18}/></span>
            </span>
            <span className={`${sideBase} bg-surface-muted [transform:rotateY(180deg)]`} aria-hidden={!!turnover || !revealed}>
              <span className="max-w-[58ch] leading-[1.65] whitespace-pre-line" id={!turnover && revealed ? cardContentId : undefined}>{backCard.explanation}</span>
              <span className="absolute end-3.5 bottom-3.5 grid place-items-center w-[33px] h-[33px] rounded-full bg-surface-muted text-ink" aria-hidden="true"><Repeat2 size={18}/></span>
            </span>
          </span>
        </button>
      </> : <section className={stateCard} aria-live="polite">
        <Clock3 size={25} aria-hidden="true"/>
        <h2 className="mt-3.5 mb-2 text-ink font-extrabold text-[1.375rem] font-heading">Revisão em dia</h2>
        {nextDueAt !== null && <p className="mb-[18px] leading-relaxed last:mb-0">Próximo cartão em <time dateTime={new Date(nextDueAt).toISOString()}>{reviewDate.format(nextDueAt)}</time>.</p>}
      </section>}
      <fieldset className="mt-6 p-0 min-w-0 border-0" disabled={!revealed || !!turnover}>
        <legend className="p-0 mb-3 font-extrabold">Quanto você lembrou?</legend>
        <div className="grid grid-cols-4 max-sm:grid-cols-2 gap-[9px]">
          {flashcardRatings.map((rating, index) => {
            const Icon = ratingIcons[index];
            return <button type="button" key={rating.tone}
              className="grid justify-items-center content-center gap-[5px] px-[5px] py-3 bg-[var(--rating-bg)] text-[var(--rating-fg)] border border-[var(--rating-bd)] rounded-xl text-xs enabled:hover:border-[var(--rating-fg)] disabled:opacity-65 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px]"
              style={ratingColorVars[rating.tone]}
              onClick={() => rateCurrentCard(rating)}>
              <Icon size={29} aria-hidden="true"/>
              <strong>{rating.label}</strong>
              <span>{rating.interval}</span>
            </button>;
          })}
        </div>
      </fieldset>
      {!deck && source && isTauri && <div className="mt-5">{generateDeckButton}</div>}
      {error && <p className={alertBox} role="alert">{error}</p>}
    </>}
  </div>;
}
