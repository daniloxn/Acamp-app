/** Guarda o último destino de estudo entre aberturas do aplicativo. */
export const studyTabTitles = { today: 'Estudar hoje', topics: 'Temas', guide: 'Guia de estudo', smart: 'Estudo inteligente', flashcards: 'Flashcards', test: 'Teste' };
export type StudyTab = keyof typeof studyTabTitles;
export type StudyDestination = { subjectId: string; tab: StudyTab };

const STUDY_DESTINATION_KEY = 'acamp-last-study-destination';

export function loadStudyDestination(): StudyDestination | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STUDY_DESTINATION_KEY) ?? 'null') as Partial<StudyDestination> | null;
    return saved && typeof saved.subjectId === 'string' && typeof saved.tab === 'string' && Object.hasOwn(studyTabTitles, saved.tab)
      ? { subjectId: saved.subjectId, tab: saved.tab }
      : null;
  } catch {
    return null;
  }
}

export function saveStudyDestination(destination: StudyDestination) {
  try { localStorage.setItem(STUDY_DESTINATION_KEY, JSON.stringify(destination)); }
  catch { /* O destino continua disponível na janela atual. */ }
}
