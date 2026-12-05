import type { TopicStudy } from './topicStudyModel';
import type { TopicProgress } from './studyProgressModel';
import type { TestAttempt } from './studyTestModel';
import type { Flashcard, FlashcardDeck } from './flashcardSchedule';

/** Tipos compartilhados pelo histórico da conversa e pelos materiais da matéria. */
export type Message = {
  role: 'user' | 'assistant'; text: string; error?: boolean; command?: boolean;
  activity?: { seconds: number; steps: string[] };
};
export type SubjectSource = { id: string; kind: 'file' | 'link'; name: string; text: string; url?: string };
export type StudySubject = {
  id: string;
  name: string;
  goal: string;
  stage: string;
  level: 'Iniciante' | 'Intermediário' | 'Avançado';
  messages: Message[];
  conversationSummary?: string;
  sources: SubjectSource[];
  guideSourceId?: string;
  guide?: { sourceId: string; text: string; version?: number };
  guideAttemptedSourceId?: string;
  flashcardDeck?: FlashcardDeck;
  testReviewCards?: Flashcard[];
  testAttempt?: TestAttempt;
  topicHistory?: TopicProgress[];
  topicStudies?: TopicStudy[];
  updatedAt: number;
};

/** Escolhe o arquivo usado pelo guia, dando prioridade ao primeiro PDF. */
export function selectGuideSource(sources: SubjectSource[]): SubjectSource | undefined {
  const files = sources.filter(source => source.kind === 'file');
  return files.find(source => source.name.toLowerCase().endsWith('.pdf')) ?? files[0];
}

/** Respeita o arquivo que o aluno escolheu como base do guia. */
export function selectSubjectGuideSource(subject: StudySubject): SubjectSource | undefined {
  return subject.sources.find(source => source.kind === 'file' && source.id === subject.guideSourceId)
    ?? selectGuideSource(subject.sources);
}

/** Seleciona o baralho que corresponde ao material atual da matéria. */
export function selectSubjectFlashcardDeck(subject: StudySubject): FlashcardDeck | undefined {
  const source = selectSubjectGuideSource(subject);
  return subject.flashcardDeck?.sourceId === source?.id ? subject.flashcardDeck : undefined;
}

/** Reúne os cartões salvos da prova e os do baralho referente ao arquivo atual. */
export function selectSubjectFlashcards(subject: StudySubject): Flashcard[] {
  return [...(subject.testReviewCards ?? []), ...(selectSubjectFlashcardDeck(subject)?.cards ?? [])];
}

const SUBJECT_STORAGE_KEY = 'acamp-study-subjects-v1';

/** Recupera matérias válidas do armazenamento local e ignora entradas antigas inválidas. */
export function loadSubjects(): StudySubject[] {
  try {
    const storedValue: unknown = JSON.parse(localStorage.getItem(SUBJECT_STORAGE_KEY) || '[]');
    if (!Array.isArray(storedValue)) return [];
    return storedValue.filter((candidate): candidate is StudySubject =>
      candidate && typeof candidate.id === 'string' && typeof candidate.name === 'string' &&
      typeof candidate.stage === 'string' && typeof candidate.goal === 'string' &&
      ['Iniciante', 'Intermediário', 'Avançado'].includes(candidate.level) && Array.isArray(candidate.messages)
    ).map(studySubject => ({ ...studySubject, sources: Array.isArray(studySubject.sources) ? studySubject.sources : [] }));
  } catch { return []; }
}

/** Persiste o estado inteiro das matérias depois de cada atualização. */
export function saveSubjects(subjects: StudySubject[]) {
  localStorage.setItem(SUBJECT_STORAGE_KEY, JSON.stringify(subjects));
}
