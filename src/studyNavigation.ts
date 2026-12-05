/** Guarda o último destino de estudo entre aberturas do aplicativo. */
export const studyTabTitles = { topics: 'Temas', guide: 'Guia de estudo', smart: 'Estudo inteligente', flashcards: 'Flashcards', test: 'Teste', materials: 'Materiais' };
export type StudyTab = keyof typeof studyTabTitles;
export type StudyDestination = { subjectId: string; tab: StudyTab };

const STUDY_DESTINATION_KEY = 'acamp-last-study-destination';

export function loadStudyDestination(): StudyDestination | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STUDY_DESTINATION_KEY) ?? 'null') as { subjectId?: unknown; tab?: unknown } | null;
    if (!saved || typeof saved.subjectId !== 'string' || typeof saved.tab !== 'string') return null;
    // A retomada da aba removida abre o guia do mesmo assunto.
    const tab = saved.tab === 'today' ? 'guide' : saved.tab;
    return Object.hasOwn(studyTabTitles, tab) ? { subjectId: saved.subjectId, tab: tab as StudyTab } : null;
  } catch {
    return null;
  }
}

export function saveStudyDestination(destination: StudyDestination) {
  try { localStorage.setItem(STUDY_DESTINATION_KEY, JSON.stringify(destination)); }
  catch { /* O destino continua disponível na janela atual. */ }
}
