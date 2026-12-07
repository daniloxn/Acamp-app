import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowRight, Check, CircleHelp, FileText, LoaderCircle, Sparkles } from 'lucide-react';
import { agentRequest } from './localAgentOptions';
import type { StudyCliConfig } from './conversation';
import type { StudySubject } from './studySubjects';
import StudySkeleton from './StudySkeleton';
import SmartStudySourceImage from './SmartStudySourceImage';
import { SmartStudyAnswer, SmartStudyFigure } from './SmartStudyQuestion';
import { smartStudyLevels, type SmartStudyFeedback, type SmartStudyResponse, type SmartStudyView } from './smartStudyModel';
import { alertBox, cx, feedbackClass, nextButton, primaryButton, smartHeadingTitle, smartPage, smartPanel } from './components/ui/classes';
import { mascotReaction } from './mascotReactions';
import type { Appearance } from './appearance';
import TtsButton from './TtsButton';

const emptyAction = cx(primaryButton, 'mt-2.5 inline-flex items-center gap-2.25 rounded-[10px] px-4 py-3 text-13 font-extrabold disabled:cursor-wait disabled:opacity-60');

type Props = {
  subject: StudySubject;
  config: StudyCliConfig;
  isTauri: boolean;
  initialPreparation?: 'preparing' | 'ready' | 'error';
  onMaterials: () => void;
  onActivity: () => void;
};

const levelName = (level: number) => smartStudyLevels[level - 1];

/** Coordena a sessão persistida pelo Rust e inicia o lote seguinte com a última correção visível. */
export default function SmartStudy({ subject, config, isTauri, initialPreparation, onMaterials, onActivity }: Props) {
  const [view, setView] = useState<SmartStudyView | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const generationInProgress = useRef(false);
  const automaticBatch = useRef<string | null>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const feedbackHeading = useRef<HTMLDivElement>(null);
  const hasFile = subject.sources.some(source => source.kind === 'file');
  const questionId = view?.question?.id;
  const hasFeedback = Boolean(view?.feedback);

  useLayoutEffect(() => {
    if (hasFeedback) feedbackHeading.current?.focus();
    else questionHeading.current?.focus();
  }, [questionId, hasFeedback]);

  useEffect(() => {
    if (!isTauri) { setLoading(false); return; }
    let active = true;
    setLoading(true);
    invoke<SmartStudyView>('load_quiz_state', { subjectId: subject.id })
      .then(result => { if (active) setView(result); })
      .catch(cause => { if (active) setError(String(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isTauri, subject.id, initialPreparation, loadAttempt]);

  const prepareBatch = useCallback(async (afterBatchId: string | null) => {
    if (generationInProgress.current) return;
    generationInProgress.current = true;
    setGenerating(true);
    setError('');
    try {
      const result = await invoke<SmartStudyView>('start_quiz_round', {
        subjectId: subject.id,
        subjectName: subject.name,
        guide: subject.guide?.text || null,
        sources: subject.sources,
        ...agentRequest(config),
        onlyFirst: false,
        afterBatchId,
      });
      setView(result);
    } catch (cause) {
      setError(String(cause));
    } finally {
      generationInProgress.current = false;
      setGenerating(false);
      onActivity();
    }
  }, [subject, config, onActivity]);

  const prefetchNext = useCallback((current: SmartStudyView | null) => {
    if (isTauri && hasFile && current?.prepareNext && current.batchId && automaticBatch.current !== current.batchId) {
      automaticBatch.current = current.batchId;
      void prepareBatch(current.batchId);
    }
  }, [hasFile, isTauri, prepareBatch]);

  useEffect(() => { prefetchNext(view); }, [view, prefetchNext]);

  async function answer(response: SmartStudyResponse) {
    if (!view?.batchId || !view.question || view.feedback || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const result = await invoke<SmartStudyView>('answer_quiz_question', {
        subjectId: subject.id, batchId: view.batchId, questionId: view.question.id, response, ...agentRequest(config),
      });
      setView(result);
      prefetchNext(result);
    } catch (cause) {
      setError(String(cause));
    } finally {
      setSubmitting(false);
      if (response.kind === 'open') onActivity();
    }
  }

  async function nextQuestion() {
    if (!view?.batchId || !view.question || !view.feedback || submitting || view.prepareNext) return;
    setSubmitting(true);
    setError('');
    try {
      const result = await invoke<SmartStudyView>('advance_quiz_question', {
        subjectId: subject.id, batchId: view.batchId, questionId: view.question.id,
      });
      setView(result);
      if (view.legacy && !result.question && hasFile) void prepareBatch(null);
    } catch (cause) {
      setError(String(cause));
    } finally {
      setSubmitting(false);
    }
  }

  const showSkeleton = !view?.question && (loading || generating || initialPreparation === 'preparing');
  const question = view?.question;

  return <div className={cx(smartPage, 'animate-tab-enter')} data-scroll-page>
    <div className="mb-7.5"><h1 className={cx(smartHeadingTitle, 'mt-2.25')}>Estudo inteligente</h1></div>
    {showSkeleton ? <StudySkeleton kind="question" label={generating || initialPreparation === 'preparing' ? 'Preparando as questões…' : 'Abrindo o estudo…'}/>
      : view?.completed ? <section className={cx(smartPanel, 'p-8')}>
        <div className="mb-5.5 grid h-12.5 w-12.5 place-items-center rounded-[14px] bg-success-surface text-ink-muted"><Check size={26} aria-hidden="true"/></div>
        <h2 className="my-2 font-heading text-30 font-extrabold tracking-[-.025em] text-ink">Você concluiu os três níveis</h2>
        <p className="max-w-147.5 text-14 leading-[1.65] text-ink-muted">No nível Avançado, você respondeu {view.levelAnswered} questões e conquistou {view.xp} XP.</p>
      </section>
        : view && question ? <section className={cx(smartPanel, 'p-7.5')} aria-labelledby="smart-question-heading">
          <StudyProgress view={view}/>
          <div className="inline-flex items-center gap-1.75 rounded-[30px] bg-surface-muted px-2.5 py-1.75 text-11 font-extrabold text-ink-muted"><CircleHelp size={15} aria-hidden="true"/>{question.topic}</div>
          <h2 id="smart-question-heading" ref={questionHeading} tabIndex={-1} className="mt-5 mb-5.75 font-heading text-22/[1.45] font-extrabold tracking-[-.02em] text-ink focus:outline-none max-md:text-19">{question.prompt}</h2>
          {view.batchId && question.figure && <SmartStudySourceImage key={`figure-${question.id}`}
            subjectId={subject.id} batchId={view.batchId} questionId={question.id} figure={question.figure}/>}
          {!view.feedback && question.diagram && <SmartStudyFigure diagram={question.diagram}/>}
          <SmartStudyAnswer key={`answer-${question.id}`} exercise={question.exercise} feedback={view.feedback} submitting={submitting} onAnswer={answer}/>
          {question.reference && <p className="mt-4 mb-0 text-11 text-ink-muted">Referência indicada · {question.reference}</p>}
          {view.feedback && <div ref={feedbackHeading} tabIndex={-1} className="focus:outline-none [&>figure]:mt-3">
            <FeedbackPanel feedback={view.feedback} legacy={view.legacy} mascot={config.mascot as Appearance['mascot']}/>
            {question.diagram && <SmartStudyFigure diagram={question.diagram}/>}
          </div>}
          {view.feedback && (view.prepareNext
            ? <div className="mt-4" aria-live="polite">
              {generating ? <p className="flex items-center gap-2.5 text-13 text-ink-muted"><LoaderCircle className="spin" size={17} aria-hidden="true"/>Preparando o próximo lote…</p>
                : <button type="button" className={cx(nextButton, 'mt-5 ml-auto')} onClick={hasFile ? () => void prepareBatch(view.batchId) : onMaterials}>
                  {hasFile ? 'Tentar gerar o próximo lote' : 'Abrir materiais'}</button>}
            </div>
            : <button type="button" className={cx(nextButton, 'mt-5 ml-auto')} onClick={nextQuestion} disabled={submitting}>
              {nextLabel(view)} <ArrowRight size={17} aria-hidden="true"/>
            </button>)}
        </section>
          : <section className={cx(smartPanel, 'p-8')}>
            <FileText size={27} aria-hidden="true" className="h-12 w-12 rounded-[13px] bg-surface-muted p-2.5 text-ink-muted"/>
            <h2 className="mt-4.75 mb-2.25 font-heading text-23 font-extrabold tracking-[-.025em] text-ink">{!hasFile ? 'Adicione um arquivo para começar' : error && !view ? 'Não foi possível abrir o estudo' : isTauri ? 'Comece pelo nível Básico' : 'Abra o aplicativo ACAMP'}</h2>
            {hasFile ? isTauri && <button type="button" className={emptyAction} onClick={() => {
              if (view) void prepareBatch(null);
              else { setError(''); setLoadAttempt(attempt => attempt + 1); }
            }}><Sparkles size={17} aria-hidden="true"/>{view ? 'Preparar questões' : 'Tentar novamente'}</button>
              : <button type="button" className={emptyAction} onClick={onMaterials}>Abrir materiais</button>}
          </section>}
    {error && <div className={cx(alertBox, 'max-w-195')} role="alert">{error}</div>}
  </div>;
}

function nextLabel(view: SmartStudyView): string {
  if (view.nextLevel) return `Avançar para o nível ${levelName(view.nextLevel)}`;
  if (view.batchQuestion < view.batchSize || view.nextReady) return 'Próxima questão';
  return view.legacy ? 'Concluir rodada anterior' : 'Concluir nível Avançado';
}

function StudyProgress({ view }: { view: SmartStudyView }) {
  const now = view.legacy ? view.batchQuestion : Math.min(view.xp, view.xpTarget);
  const max = view.legacy ? view.batchSize : view.xpTarget;
  return <>
    <div className="flex justify-between gap-3.75 text-12 font-extrabold text-ink-muted">
      <span>{view.legacy ? 'Rodada anterior' : levelName(view.level)} · Questão {view.levelQuestion}</span>
      {!view.legacy && <span>{now} de {max} XP</span>}
    </div>
    <div className="mt-3 mb-7.5 h-1.25 overflow-hidden rounded-[10px] bg-surface-muted" role="progressbar" aria-label={view.legacy ? 'Progresso da rodada anterior' : `XP do nível ${levelName(view.level)}`}
      aria-valuemin={0} aria-valuenow={now} aria-valuemax={max}>
      <span className="block h-full rounded-[10px] bg-focus" style={{ width: `${100 * now / max}%` }}/>
    </div>
    {!view.legacy && view.levelAnswered < view.minimumQuestions && <p className="-mt-4.25 mb-5.25 text-12 leading-normal text-ink-muted">
      Para avançar, alcance {max} XP e responda a pelo menos {view.minimumQuestions} questões.
    </p>}
  </>;
}

function FeedbackPanel({ feedback, legacy, mascot = 'neutro' }: { feedback: SmartStudyFeedback; legacy: boolean; mascot?: Appearance['mascot'] }) {
  const status = mascot === 'neutro' ? (feedback.xp === 10 ? 'Você acertou' : feedback.xp === 5 ? 'Parcialmente correta' : 'Ainda não foi dessa vez') : mascotReaction(mascot, feedback.xp);
  const openReview = feedback.openReview;
  const ttsText = `${status}. ${feedback.selectedExplanation ?? ''} ${feedback.explanation}`.trim();
  return <div className={feedbackClass(feedback.xp === 10 ? 'success' : 'mistake')}>
    <div className="flex items-center justify-between gap-2">
      <strong>{status}{!legacy && ` · +${feedback.xp} XP`}</strong>
      <TtsButton text={ttsText} label="Ouvir"/>
    </div>
    {feedback.selectedExplanation && <p><b>Sobre sua resposta</b> {feedback.selectedExplanation}</p>}
    {openReview && <>
      <p><b>O que você explicou bem</b> {openReview.strengths}</p>
      <p><b>O que faltou</b> {openReview.gaps}</p>
      <p><b>Exemplo de resposta</b> {openReview.example}</p>
    </>}
    {feedback.solution.kind === 'open' && <p><b>Resposta de referência</b> {feedback.solution.value}</p>}
    <p>{feedback.explanation}</p>
  </div>;
}
