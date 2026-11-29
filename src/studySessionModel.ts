import { getFlashcardQueue, type Flashcard } from './flashcardSchedule';
import { questionTopic, subjectGuideSections } from './studyProgressModel';
import { selectSubjectFlashcards, type StudySubject } from './studySubjects';
import { isTestFinished, type TestQuestion } from './studyTestModel';

type SessionSubject = { subjectId: string; subjectName: string };
export type SessionQuestion = SessionSubject & {
  kind: 'question';
  question: Extract<TestQuestion, { kind: 'multipleChoice' }>;
  topic: string;
  deadline: number;
  index: number;
};
export type SessionItem = SessionQuestion | (SessionSubject & { kind: 'card'; card: Flashcard });

/** Prioriza cartões vencidos e intercala questões erradas dos testes concluídos. */
export function buildStudySession(subjects: StudySubject[], minutes: number, now: number): SessionItem[] {
  const cards: Extract<SessionItem, { kind: 'card' }>[] = subjects.flatMap(subject =>
    getFlashcardQueue(selectSubjectFlashcards(subject), now).dueCards.map(card => ({
      kind: 'card', subjectId: subject.id, subjectName: subject.name, card,
    })));
  cards.sort((left, right) => (left.card.dueAt ?? Infinity) - (right.card.dueAt ?? Infinity));
  const questions: SessionQuestion[] = subjects.flatMap(subject => {
    const attempt = subject.testAttempt;
    if (!attempt || !isTestFinished(attempt, now)) return [];
    const sections = subjectGuideSections(subject);
    return attempt.questions.flatMap((question, index) => {
      const selected = attempt.answers[index];
      if (question.kind !== 'multipleChoice' || typeof selected !== 'number' || selected === question.correctIndex
          || attempt.resolvedErrors?.includes(index)) return [];
      return [{ kind: 'question' as const, subjectId: subject.id, subjectName: subject.name,
        topic: questionTopic(question, sections), question, index, deadline: attempt.deadline }];
    });
  });
  const shortQuestions = questions.slice(0, Math.max(1, Math.floor(minutes / 3)));
  const items: SessionItem[] = [];
  for (const card of cards.slice(0, minutes)) {
    items.push(card);
    const nextQuestion = items.length % 3 === 2 ? shortQuestions.shift() : undefined;
    if (nextQuestion) items.push(nextQuestion);
  }
  return [...items, ...shortQuestions];
}
