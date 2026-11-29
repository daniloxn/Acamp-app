import { readGuideSections } from './guideSections';
import type { TestQuestion } from './studyTestModel';

export type TopicQuestion = Extract<TestQuestion, { kind: 'multipleChoice' }>;
export type TopicLesson = { lesson: string; questions: TopicQuestion[] };
export type TopicStudy = TopicLesson & {
  topic: string;
  answers: Partial<Record<number, number>>;
  scores: number[];
  submitted: boolean;
};

export const topicKey = (topic: string) => topic.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();

/** Aproveita o trecho específico do guia, mesmo quando estiver longe do início do texto. */
export function topicGuideExcerpt(guide: string, topic: string): string {
  const sections = readGuideSections(guide);
  const index = sections.findIndex(section => topicKey(section.title) === topicKey(topic));
  if (index < 0) return guide;
  const lines = guide.split(/\r?\n/);
  const headingDepth = (line: number) => lines[line - 1]?.trimStart().match(/^#+/)?.[0].length ?? 0;
  const start = sections[index].line;
  const depth = headingDepth(start);
  const end = sections.slice(index + 1).find(section => headingDepth(section.line) <= depth);
  return lines.slice(start - 1, end && end.line - 1).join('\n');
}

export function topicScore(study: TopicStudy): number {
  const correct = study.questions.filter((question, index) => study.answers[index] === question.correctIndex).length;
  return Math.round(correct * 10 / study.questions.length);
}
