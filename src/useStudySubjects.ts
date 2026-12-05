import { agentRequest } from './localAgentOptions';
import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { hasReviewFlashcard, scheduleFlashcard, type Flashcard, type FlashcardContent, type FlashcardRating } from './flashcardSchedule';
import { loadSubjects, saveSubjects, selectGuideSource, selectSubjectFlashcardDeck, type Message, type StudySubject, type SubjectSource } from './studySubjects';
import { readStudyFile } from './studyFile';
import { deleteMaterialOriginals, saveMaterialOriginal } from './materialOriginals';
import { deriveSubjectName } from './studySubjectName';
import type { StudyPdfFigure } from './studyPdfFigures';
import type { StudyCliConfig } from './conversation';

import { mergeTopicProgress, subjectGuideSections, summarizeTest } from './studyProgressModel';
import { isTestFinished, type OpenFeedback, type TestAttempt } from './studyTestModel';

import { topicKey, type TopicStudy } from './topicStudyModel';

const isTauriRuntime = '__TAURI_INTERNALS__' in window;

/** Gerencia matérias, materiais locais, persistência e lote inicial do Estudo Inteligente. */
export function useStudySubjects(cliConfig: StudyCliConfig, onAiActivity: () => void) {
  const [subjects, setSubjects] = useState<StudySubject[]>(loadSubjects);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjectNameDraft, setSubjectNameDraft] = useState('');
  const [subjectGoalDraft, setSubjectGoalDraft] = useState('');
  const [subjectLevelDraft, setSubjectLevelDraft] = useState<StudySubject['level']>('Iniciante');
  const [sourceDrafts, setSourceDrafts] = useState<SubjectSource[]>([]);
  const [materialLinkDraft, setMaterialLinkDraft] = useState('');
  const [materialError, setMaterialError] = useState('');
  const [isReadingFiles, setIsReadingFiles] = useState(false);
  const [isSavingSubject, setIsSavingSubject] = useState(false);
  const [isSubjectFormOpen, setIsSubjectFormOpen] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [subjectPendingDeletion, setSubjectPendingDeletion] = useState<StudySubject | null>(null);
  const [isDeletingSubject, setIsDeletingSubject] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const draftFigures = useRef(new Map<string, StudyPdfFigure[]>());
  const draftOriginals = useRef(new Map<string, File>());
  const newDraftSubjectId = useRef<string | null>(null);
  const savingSubject = useRef(false);
  const draftRevision = useRef(0);
  const [quizPreparation, setQuizPreparation] = useState<Record<string, 'preparing' | 'ready' | 'error'>>({});

  useEffect(() => {
    try {
      saveSubjects(subjects);
      setStorageError('');
    } catch {
      setStorageError('Não foi possível salvar os assuntos neste computador. Remova materiais grandes ou libere espaço antes de fechar o aplicativo.');
    }
  }, [subjects]);

  function updateSubject(subjectId: string, subjectChanges: Partial<StudySubject>) {
    setSubjects(currentSubjects => currentSubjects.map(studySubject => studySubject.id === subjectId
      ? { ...studySubject, ...subjectChanges, updatedAt: Date.now() }
      : studySubject));
  }

  /** Grava cartões de erros no assunto, com IDs negativos reservados aos cartões da prova. */
  function addTestReviewCard(subjectId: string, content: FlashcardContent) {
    setSubjects(currentSubjects => currentSubjects.map(subject => {
      if (subject.id !== subjectId) return subject;
      const cards = subject.testReviewCards ?? [];
      if (hasReviewFlashcard(cards, content)) return subject;
      const id = cards.reduce((lowest, card) => Math.min(lowest, card.id), 0) - 1;
      return { ...subject, testReviewCards: [...cards, { ...content, id, dueAt: null }], updatedAt: Date.now() };
    }));
  }

  /** Atualiza apenas a coleção a que o cartão pertence e preserva alterações simultâneas. */
  function rateSubjectFlashcard(subjectId: string, cardId: number, rating: FlashcardRating, now: number) {
    const reschedule = (card: Flashcard) =>
      card.id === cardId ? scheduleFlashcard(card, rating, now) : card;
    setSubjects(currentSubjects => currentSubjects.map(subject => {
      if (subject.id !== subjectId) return subject;
      if (cardId < 0) {
        return { ...subject, testReviewCards: subject.testReviewCards?.map(reschedule), updatedAt: now };
      }
      const deck = selectSubjectFlashcardDeck(subject);
      return deck ? { ...subject, flashcardDeck: { ...deck, cards: deck.cards.map(reschedule) }, updatedAt: now } : subject;
    }));
  }

  /** Consolida o resultado anterior ao substituir a prova e preserva devolutivas simultâneas. */
  function saveTestAttempt(subjectId: string, attempt: TestAttempt) {
    const now = Date.now();
    setSubjects(current => current.map(subject => {
      if (subject.id !== subjectId) return subject;
      const previous = subject.testAttempt;
      if (!previous) return { ...subject, testAttempt: attempt, updatedAt: now };
      if (previous.deadline === attempt.deadline) {
        return { ...subject, testAttempt: { ...previous, answers: attempt.answers, submittedAt: attempt.submittedAt }, updatedAt: now };
      }
      const topicHistory = isTestFinished(previous, now)
        ? mergeTopicProgress(subject.topicHistory ?? [], summarizeTest(previous, subjectGuideSections(subject)))
        : subject.topicHistory;
      return { ...subject, testAttempt: attempt, topicHistory, updatedAt: now };
    }));
  }

  function saveOpenFeedback(subjectId: string, deadline: number, index: number, feedback: OpenFeedback) {
    setSubjects(current => current.map(subject => {
      const attempt = subject.testAttempt;
      if (subject.id !== subjectId || attempt?.deadline !== deadline) return subject;
      return { ...subject, testAttempt: { ...attempt, openFeedback: { ...attempt.openFeedback, [index]: feedback } } };
    }));
  }

  /** Salva cada seção e suas tentativas sem alterar o histórico dos demais temas. */
  function saveTopicStudy(subjectId: string, study: TopicStudy) {
    const key = topicKey(study.topic);
    setSubjects(current => current.map(subject => {
      if (subject.id !== subjectId) return subject;
      const studies = subject.topicStudies ?? [];
      const exists = studies.some(saved => topicKey(saved.topic) === key);
      const topicStudies = exists ? studies.map(saved => topicKey(saved.topic) === key ? study : saved) : [...studies, study];
      return { ...subject, topicStudies, updatedAt: Date.now() };
    }));
  }

  function appendSubjectMessage(subjectId: string, message: Message) {
    setSubjects(currentSubjects => currentSubjects.map(studySubject => studySubject.id === subjectId
      ? { ...studySubject, messages: [...studySubject.messages, message], updatedAt: Date.now() }
      : studySubject));
  }

  function resetSubjectDraft() {
    draftRevision.current += 1;
    draftFigures.current.clear();
    draftOriginals.current.clear();
    newDraftSubjectId.current = null;
    setSubjectNameDraft('');
    setSubjectGoalDraft('');
    setSubjectLevelDraft('Iniciante');
    setSourceDrafts([]);
    setMaterialLinkDraft('');
    setMaterialError('');
    setEditingSubjectId(null);
    setIsSubjectFormOpen(false);
  }

  async function prepareFirstStudyBatch(studySubject: StudySubject) {
    if (!isTauriRuntime || !studySubject.sources.some(source => source.kind === 'file')) return;
    setQuizPreparation(previousStates => ({ ...previousStates, [studySubject.id]: 'preparing' }));
    try {
      await invoke('start_quiz_round', {
        subjectId: studySubject.id,
        subjectName: studySubject.name,
        guide: studySubject.guide?.text || null,
        sources: studySubject.sources,
        ...agentRequest(cliConfig),
        onlyFirst: true,
        afterBatchId: null,
      });
      setQuizPreparation(previousStates => ({ ...previousStates, [studySubject.id]: 'ready' }));
    } catch {
      setQuizPreparation(previousStates => ({ ...previousStates, [studySubject.id]: 'error' }));
    } finally {
      onAiActivity();
    }
  }

  async function saveSubjectDraft() {
    if (isReadingFiles || savingSubject.current) return;
    const editedSubject = subjects.find(subject => subject.id === editingSubjectId);
    if (editingSubjectId && !editedSubject) return;
    const mainSource = selectGuideSource(sourceDrafts);
    if (!editedSubject && !mainSource?.text.trim()) {
      setMaterialError('Anexe um arquivo com texto para criar o assunto.');
      return;
    }
    if (editedSubject && !subjectNameDraft.trim()) return;

    const revision = draftRevision.current;
    const subjectId = editedSubject?.id ?? (newDraftSubjectId.current ??= crypto.randomUUID());
    const figureSources = sourceDrafts.flatMap(source => {
      const figures = draftFigures.current.get(source.id);
      return figures?.length ? [{ sourceId: source.id, figures }] : [];
    });
    savingSubject.current = true;
    setIsSavingSubject(true);
    setMaterialError('');
    try {
      if (editedSubject) {
        for (const [sourceId, original] of draftOriginals.current) {
          if (sourceDrafts.some(source => source.id === sourceId)) await saveMaterialOriginal(subjectId, sourceId, original);
        }
        await saveAttachedFigures(subjectId, figureSources);
        if (revision !== draftRevision.current) return;
        await deleteMaterialOriginals(subjectId, editedSubject.sources.filter(source => !sourceDrafts.some(current => current.id === source.id)).map(source => source.id));
        const updatedDetails = {
          name: subjectNameDraft.trim(),
          goal: subjectGoalDraft.trim(),
          level: subjectLevelDraft,
          sources: sourceDrafts,
        };
        updateSubject(subjectId, updatedDetails);
        void prepareFirstStudyBatch({ ...editedSubject, ...updatedDetails });
        resetSubjectDraft();
        return { ...editedSubject, ...updatedDetails };
      }

      if (!mainSource) return;
      const name = await deriveSubjectName(mainSource, cliConfig, isTauriRuntime);
      if (revision !== draftRevision.current) return;
      for (const [sourceId, original] of draftOriginals.current) {
        if (sourceDrafts.some(source => source.id === sourceId)) await saveMaterialOriginal(subjectId, sourceId, original);
      }
      await saveAttachedFigures(subjectId, figureSources);
      if (revision !== draftRevision.current) return;
      const newStudySubject: StudySubject = {
        id: subjectId,
        name,
        goal: '',
        stage: 'Explorando o assunto',
        level: 'Iniciante',
        messages: [],
        sources: sourceDrafts,
        updatedAt: Date.now(),
      };
      setSubjects(currentSubjects => [newStudySubject, ...currentSubjects]);
      void prepareFirstStudyBatch(newStudySubject);
      resetSubjectDraft();
      return newStudySubject;
    } catch (error) {
      if (revision === draftRevision.current) setMaterialError(String(error));
    } finally {
      savingSubject.current = false;
      setIsSavingSubject(false);
    }
  }

  async function saveAttachedFigures(subjectId: string, sources: { sourceId: string; figures: StudyPdfFigure[] }[]) {
    if (!isTauriRuntime) return;
    for (const source of sources) await invoke('store_pdf_figures', { subjectId, source });
  }

  function editSubjectMaterials(studySubject: StudySubject) {
    setIsSubjectFormOpen(true);
    setEditingSubjectId(studySubject.id);
    setSubjectNameDraft(studySubject.name);
    setSubjectGoalDraft(studySubject.goal);
    setSubjectLevelDraft(studySubject.level);
    setSourceDrafts(studySubject.sources);
    setMaterialError('');
  }

  function addMaterialLink() {
    if (isReadingFiles || savingSubject.current) return;
    try {
      const validatedUrl = new URL(materialLinkDraft.trim());
      if (!['http:', 'https:'].includes(validatedUrl.protocol)) throw new Error();
      if (sourceDrafts.some(source => source.url === validatedUrl.href)) {
        setMaterialError('Este link já foi adicionado.');
        return;
      }
      setSourceDrafts(currentSources => [...currentSources, {
        id: crypto.randomUUID(), kind: 'link', name: validatedUrl.hostname + validatedUrl.pathname, url: validatedUrl.href, text: '',
      }]);
      setMaterialLinkDraft('');
      setMaterialError('');
    } catch {
      setMaterialError('Digite um link HTTP ou HTTPS válido.');
    }
  }

  async function addMaterialFiles(selectedFiles: FileList | null) {
    if (!selectedFiles?.length || savingSubject.current) return;
    const revision = draftRevision.current;
    setIsReadingFiles(true);
    setMaterialError('');
    try {
      const extractedSources: SubjectSource[] = [];
      for (const selectedFile of Array.from(selectedFiles)) {
        const extractedFile = await readStudyFile(selectedFile, isTauriRuntime);
        if (revision !== draftRevision.current) return;
        // Reanexar o mesmo PDF disponibiliza as figuras sob o identificador já usado pelas referências.
        const existingPdf = extractedFile.kind === 'PDF' && [...sourceDrafts, ...extractedSources].find(
          source => source.kind === 'file' && source.name === extractedFile.name && source.text === extractedFile.text,
        );
        const sourceId = existingPdf ? existingPdf.id : crypto.randomUUID();
        draftOriginals.current.set(sourceId, selectedFile);
        if (extractedFile.figures?.length) draftFigures.current.set(sourceId, extractedFile.figures);
        if (!existingPdf) extractedSources.push({ id: sourceId, kind: 'file', name: extractedFile.name, text: extractedFile.text });
      }
      setSourceDrafts(currentSources => [...currentSources, ...extractedSources]);
    } catch (error) {
      if (revision === draftRevision.current) setMaterialError(String(error));
    } finally {
      setIsReadingFiles(false);
    }
  }

  async function deleteSelectedSubject() {
    if (!subjectPendingDeletion || isDeletingSubject) return;
    const selectedSubject = subjectPendingDeletion;
    const guideSource = selectedSubject.sources.find(source => source.kind === 'file' && source.name.toLowerCase().endsWith('.pdf'))
      ?? selectedSubject.sources.find(source => source.kind === 'file');
    const guideIsShared = !!guideSource && subjects.some(studySubject => studySubject.id !== selectedSubject.id
      && studySubject.sources.some(source => source.kind === 'file' && source.name === guideSource.name && source.text === guideSource.text));
    setIsDeletingSubject(true);
    setDeleteError('');
    try {
      if (isTauriRuntime) await invoke('delete_subject_data', {
        subjectId: selectedSubject.id,
        guideFileName: guideSource?.name ?? null,
        guideContent: guideSource?.text ?? null,
        deleteGuideCache: !guideIsShared,
      });
      await deleteMaterialOriginals(selectedSubject.id, selectedSubject.sources.map(source => source.id));
      setSubjects(currentSubjects => currentSubjects.filter(studySubject => studySubject.id !== selectedSubject.id));
      if (editingSubjectId === selectedSubject.id) resetSubjectDraft();
      setQuizPreparation(previousStates => {
        const updatedStates = { ...previousStates };
        delete updatedStates[selectedSubject.id];
        return updatedStates;
      });
      setSubjectPendingDeletion(null);
    } catch (error) {
      setDeleteError(String(error));
    } finally {
      setIsDeletingSubject(false);
    }
  }

  return {
    subjects, setSubjects, updateSubject, appendSubjectMessage, addTestReviewCard, rateSubjectFlashcard, saveTestAttempt, saveOpenFeedback, saveTopicStudy,
    editingSubjectId, subjectNameDraft, setSubjectNameDraft, subjectGoalDraft, setSubjectGoalDraft,
    subjectLevelDraft, setSubjectLevelDraft, sourceDrafts, setSourceDrafts, materialLinkDraft, setMaterialLinkDraft,
    materialError, storageError, isReadingFiles, isSavingSubject, isSubjectFormOpen, setIsSubjectFormOpen, quizPreparation,
    subjectPendingDeletion, setSubjectPendingDeletion, isDeletingSubject, deleteError, setDeleteError,
    resetSubjectDraft, saveSubjectDraft, editSubjectMaterials, addMaterialLink, addMaterialFiles, deleteSelectedSubject,
  };
}
