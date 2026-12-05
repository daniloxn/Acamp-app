import { findGuideSection, readGuideSections, type GuideSection } from './guideSections';
import { selectSubjectGuideSource, type StudySubject } from './studySubjects';
import { type TestAttempt, type TestQuestion } from './studyTestModel';

export type TopicProgress = {
  name: string;
  correct: number;
  needsReview: number;
  cardsReviewed: number;
  cardsDifficult: number;
};

const unclassified = 'Tema não identificado';
const topicKey = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Usa a taxonomia da prova ou o subtítulo disponível para perguntas antigas. */
export function questionTopic(question: TestQuestion, sections: GuideSection[]): string {
  return question.topic?.trim() || (question.kind === 'multipleChoice' ? findGuideSection(sections, question)?.title : undefined) || unclassified;
}

export function subjectGuideSections(subject: StudySubject): GuideSection[] {
  const guide = subject.guide;
  return guide && guide.sourceId === selectSubjectGuideSource(subject)?.id ? readGuideSections(guide.text) : [];
}

export function emptyTopic(name: string): TopicProgress {
  return { name, correct: 0, needsReview: 0, cardsReviewed: 0, cardsDifficult: 0 };
}

export function mergeTopicProgress(...groups: TopicProgress[][]): TopicProgress[] {
  const topics = new Map<string, TopicProgress>();
  for (const entry of groups.flat()) {
    const key = topicKey(entry.name);
    const combined = topics.get(key) ?? emptyTopic(entry.name);
    combined.correct += entry.correct;
    combined.needsReview += entry.needsReview;
    combined.cardsReviewed += entry.cardsReviewed;
    combined.cardsDifficult += entry.cardsDifficult;
    topics.set(key, combined);
  }
  return [...topics.values()];
}

/** Conta somente respostas corrigidas de provas concluídas. */
export function summarizeTest(attempt: TestAttempt, sections: GuideSection[]): TopicProgress[] {
  const entries = attempt.questions.map((question, index) => {
    const entry = emptyTopic(questionTopic(question, sections));
    const answer = attempt.answers[index];
    if (question.kind === 'multipleChoice' && typeof answer === 'number') {
      if (answer === question.correctIndex) entry.correct = 1;
      else entry.needsReview = 1;
    }
    const assessment = attempt.openFeedback?.[index]?.assessment;
    if (question.kind === 'open' && assessment) {
      if (assessment === 'correct') entry.correct = 1;
      else entry.needsReview = 1;
    }
    return entry;
  });
  return mergeTopicProgress(entries);
}
