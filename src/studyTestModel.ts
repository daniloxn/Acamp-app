import type { FlashcardContent } from './flashcardSchedule';

/** Contrato da prova e regras locais de tempo e pontuação de questões objetivas. */
export type TestSettings = {
  multipleChoice: number;
  open: number;
  minutes: number;
  difficulty: 'easy' | 'medium' | 'hard';
};

export type TestQuestion = { prompt: string; topic?: string } & (
  | { kind: 'multipleChoice'; options: string[]; correctIndex: number; explanation: string; wrongExplanations?: string[] }
  | { kind: 'open'; expectedAnswer: string }
);

export type OpenFeedback = {
  assessment: 'correct' | 'partial' | 'incorrect';
  strengths: string;
  gaps: string;
  example: string;
};

export type TestAnswer = string | number;
export type TestAttempt = {
  settings: TestSettings;
  questions: TestQuestion[];
  answers: Partial<Record<number, TestAnswer>>;
  deadline: number;
  submittedAt?: number;
  openFeedback?: Partial<Record<number, OpenFeedback>>;
  resolvedErrors?: number[];
};

export const testDifficulties: { value: TestSettings['difficulty']; label: string }[] = [
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Média' },
  { value: 'hard', label: 'Difícil' },
];

export function isTestFinished(attempt: TestAttempt, now: number): boolean {
  return attempt.submittedAt !== undefined || now >= attempt.deadline;
}

export function formatRemainingTime(deadline: number, now: number): string {
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1_000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function hasTestAnswer(answer: TestAnswer | undefined): boolean {
  return typeof answer === 'number' || Boolean(answer?.trim());
}

/** Letra exibida junto de cada alternativa na prova e na revisão. */
export const testOptionLetter = (index: number) => String.fromCharCode(65 + index);


/** Reutiliza a pergunta e a resposta já corrigidas, sem depender de uma nova geração. */
export function createTestErrorFlashcard(question: TestQuestion, answer: TestAnswer | undefined): FlashcardContent | null {
  if (question.kind !== 'multipleChoice' || typeof answer !== 'number'
      || answer === question.correctIndex || question.options[answer] === undefined) return null;
  const correctOption = question.options[question.correctIndex].trim();
  const explanation = question.explanation.trim();
  return {
    term: question.prompt.trim(),
    topic: question.topic,
    explanation: correctOption === explanation ? explanation : `${correctOption}\n\n${explanation}`,
  };
}
