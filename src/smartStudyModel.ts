import type { OpenFeedback } from './studyTestModel';

/** Contrato da ponte Tauri. A questão pública contém apenas os dados necessários para responder. */
export type SmartStudyExercise =
  | { kind: 'single' | 'multiple'; options: string[] }
  | { kind: 'boolean' }
  | { kind: 'matching'; terms: string[]; descriptions: string[] }
  | { kind: 'ordering'; items: string[] }
  | { kind: 'open' };

export type SmartStudyResponse =
  | { kind: 'single'; value: number }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'multiple' | 'matching' | 'ordering'; value: number[] }
  | { kind: 'open'; value: string };

export type SmartStudyDiagram = {
  layout: 'flow' | 'comparison';
  nodes: { label: string; detail: string }[];
  description: string;
};

export type SmartStudySourceFigure = {
  sourceId: string;
  page: number;
  adaptationId: string | null;
  description: string;
};

export type SmartStudyQuestionData = {
  id: string;
  topic: string;
  prompt: string;
  reference: string;
  exercise: SmartStudyExercise;
  diagram: SmartStudyDiagram | null;
  figure?: SmartStudySourceFigure | null;
};

export type SmartStudyFeedback = {
  xp: number;
  submitted: SmartStudyResponse;
  solution: SmartStudyResponse;
  explanation: string;
  selectedExplanation: string | null;
  openReview: OpenFeedback | null;
};

export type SmartStudyView = {
  batchId: string | null;
  question: SmartStudyQuestionData | null;
  feedback: SmartStudyFeedback | null;
  level: number;
  xp: number;
  xpTarget: number;
  minimumQuestions: number;
  levelQuestion: number;
  levelAnswered: number;
  batchQuestion: number;
  batchSize: number;
  legacy: boolean;
  completed: boolean;
  prepareNext: boolean;
  nextReady: boolean;
  nextLevel: number | null;
};

export const smartStudyLevels = ['Básico', 'Intermediário', 'Avançado'];
