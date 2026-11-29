/** Modelo persistido e regra de agendamento da revisão espaçada. */
export type FlashcardContent = { term: string; explanation: string; topic?: string };
export type Flashcard = FlashcardContent & { id: number; dueAt: number | null; lastRating?: FlashcardRating['tone'] };
export type FlashcardDeck = { sourceId: string; cards: Flashcard[] };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const flashcardRatings = [
  { label: 'Não lembrei', interval: '1 min', delay: MINUTE, tone: 'red' },
  { label: 'Lembrei pouco', interval: '10 min', delay: 10 * MINUTE, tone: 'orange' },
  { label: 'Lembrei bem', interval: '1 dia', delay: DAY, tone: 'lime' },
  { label: 'Lembrei fácil', interval: '4 dias', delay: 4 * DAY, tone: 'green' },
] as const;

export type FlashcardRating = typeof flashcardRatings[number];

export function scheduleFlashcard(card: Flashcard, rating: FlashcardRating, now: number): Flashcard {
  return { ...card, lastRating: rating.tone, dueAt: now + rating.delay };
}

/** Identifica cartões da correção sem depender da posição da questão na prova. */
export function hasReviewFlashcard(cards: Flashcard[], content: FlashcardContent): boolean {
  const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();
  const term = normalize(content.term);
  const explanation = normalize(content.explanation);
  return cards.some(card => normalize(card.term) === term && normalize(card.explanation) === explanation);
}

/** Revisões vencidas têm prioridade. Cartões inéditos entram em seguida, na ordem do baralho. */
export function getFlashcardQueue(cards: Flashcard[], now: number) {
  const dueCards = cards
    .filter(card => card.dueAt === null || card.dueAt <= now)
    .sort((first, second) => (first.dueAt ?? Infinity) - (second.dueAt ?? Infinity));
  const nextDueAt = cards.reduce<number | null>((earliest, card) => {
    if (card.dueAt === null || card.dueAt <= now) return earliest;
    return earliest === null ? card.dueAt : Math.min(earliest, card.dueAt);
  }, null);
  return { dueCards, nextDueAt };
}
