import StudySkeleton from './StudySkeleton';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowLeft, BookOpenCheck, LoaderCircle, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { StudyCliConfig } from './conversation';
import { readGuideSections } from './guideSections';
import { agentRequest } from './localAgentOptions';
import { selectSubjectGuideSource, type StudySubject } from './studySubjects';
import { topicGuideExcerpt, topicKey, topicScore, type TopicLesson, type TopicStudy as SavedTopic } from './topicStudyModel';
import { ObjectiveReview } from './TestResult';
import { testOptionLetter } from './studyTestModel';
import PageHeading from './components/ui/PageHeading';
import { actionButton, actionButtonSecondary, alertBox, card, cardBox, cx, guidePage, testFieldset, testNote, testOption, testOptionInput, testOptionMark, testPrompt, testQuestion, testQuestions } from './components/ui/classes';

type Props = {
  subject: StudySubject;
  config: StudyCliConfig;
  isTauri: boolean;
  onSave: (topic: SavedTopic) => void;
  onMaterials: () => void;
  onActivity: () => void;
};

const pendingSubjects = new Set<string>();

/** Organiza as seções do assunto e abre cada avaliação a partir do conteúdo salvo. */
export default function TopicStudy({ subject, config, isTauri, onSave, onMaterials, onActivity }: Props) {
  const [topic, setTopic] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const page = useRef<HTMLDivElement>(null);
  const studies = subject.topicStudies ?? [];
  const selected = studies.find(study => topicKey(study.topic) === selectedKey);
  const source = selectSubjectGuideSource(subject);
  const guide = subject.guide?.sourceId === source?.id ? subject.guide?.text : undefined;
  const suggestions = [...new Set(readGuideSections(guide ?? '').map(section => section.title))]
    .filter(title => title.length <= 100 && !/^(introdução|visão geral|revisão|perguntas|roteiro|complementos|exercícios)(\b|$)/i.test(title)).slice(0, 8);
  const hasFile = subject.sources.some(material => material.kind === 'file' && material.text.trim());

  function openStudy(studyTopic: string) {
    setSelectedKey(topicKey(studyTopic));
    page.current?.scrollTo({ top: 0 });
  }

  async function prepareTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestedTopic = topic.trim();
    if (!requestedTopic) {
      setError('Digite o nome de um tema.');
      return;
    }
    if (studies.some(study => topicKey(study.topic) === topicKey(requestedTopic))) {
      setError('');
      openStudy(requestedTopic);
      return;
    }
    if (!hasFile || !isTauri || generating) return;
    if (pendingSubjects.has(subject.id)) {
      setError('Já existe uma seção sendo preparada para esta matéria.');
      return;
    }
    pendingSubjects.add(subject.id);
    setError('');
    setGenerating(true);
    try {
      const generated = await invoke<TopicLesson>('generate_topic_lesson', {
        ...agentRequest(config), topic: requestedTopic, sources: subject.sources,
        guide: guide ? topicGuideExcerpt(guide, requestedTopic) : null,
      });
      onSave({ ...generated, topic: requestedTopic, answers: {}, scores: [], submitted: false });
      openStudy(requestedTopic);
    } catch (cause) {
      setError(String(cause));
    } finally {
      pendingSubjects.delete(subject.id);
      setGenerating(false);
      onActivity();
    }
  }

  return <div className={guidePage} ref={page}>
    {selected ? <TopicLessonView study={selected} onSave={onSave} onBack={() => {
      setSelectedKey(undefined);
      page.current?.scrollTo({ top: 0 });
    }}/> : <>
      <PageHeading as="header" className="mb-6" title="Temas" description={subject.name} icon={<BookOpenCheck size={25} aria-hidden="true"/>}/>
      {studies.length > 0 && <section className="grid gap-[9px] mb-[18px]" aria-label="Seções de estudo">
        {studies.map(study => <button type="button" key={topicKey(study.topic)}
          className="flex justify-between items-center gap-3 min-h-[52px] px-[15px] py-2.5 border border-surface-strong rounded-xl bg-surface text-ink text-left hover:border-ink-muted hover:bg-surface"
          onClick={() => openStudy(study.topic)}>
          <strong>{study.topic}</strong>
          <span className="text-ink-muted text-[0.8125rem] shrink-0">{study.scores.length > 0 ? `Última nota ${study.scores.at(-1)}/10` : 'Em estudo'}</span>
        </button>)}
      </section>}
      {hasFile ? <form className={cx(card, 'grid justify-items-start gap-3.5')} onSubmit={prepareTopic}>
        <label className="grid w-full gap-2 text-sm font-extrabold">Tema
          <input className="w-full px-3 py-2.5 border border-surface-strong rounded-md text-ink bg-surface"
            value={topic} maxLength={100} required disabled={generating}
            placeholder="Ex.: Área do triângulo" onChange={event => setTopic(event.target.value)}/>
        </label>
        {suggestions.length > 0 && <div className="flex flex-wrap gap-[7px]" aria-label="Temas do guia">
          {suggestions.map(title => <button type="button" key={title} disabled={generating}
            className="inline-flex justify-center items-center gap-[7px] min-h-[38px] px-[11px] py-2 border-0 rounded-[9px] bg-surface-muted text-ink text-[0.8125rem] font-extrabold hover:bg-surface-muted/80 focus-visible:outline-2 focus-visible:outline-ink-muted focus-visible:outline-offset-2 break-words text-left max-w-full"
            onClick={() => setTopic(title)}>{title}</button>)}
        </div>}
        <button type="submit" className={actionButton} disabled={!topic.trim() || generating || !isTauri}>
          {generating ? <LoaderCircle size={17} className="spin" aria-hidden="true"/> : <Sparkles size={17} aria-hidden="true"/>}
          {generating ? 'Preparando seção…' : 'Preparar estudo'}
        </button>
        {!isTauri && <p className={testNote}>Abra o aplicativo desktop para gerar uma seção.</p>}
        {error && <p className={alertBox} role="alert">{error}</p>}
        {generating && <StudySkeleton kind="reading" label="Preparando o conteúdo e as perguntas…"/>}
      </form> : <section className={cx(card, 'grid justify-items-start gap-3.5')}>
        <p>Adicione um material com texto para preparar um tema.</p>
        <button type="button" className={actionButton} onClick={onMaterials}>Abrir materiais</button>
      </section>}
    </>}
  </div>;
}

/** Mantém o texto disponível durante a prática e revela a correção só após a entrega. */
function TopicLessonView({ study, onSave, onBack }: {
  study: SavedTopic;
  onSave: (study: SavedTopic) => void;
  onBack: () => void;
}) {
  const resultRef = useRef<HTMLDivElement>(null);
  const requestedResult = useRef(false);
  const radioGroup = useId();
  const answeredCount = study.questions.filter((_, index) => study.answers[index] !== undefined).length;
  const latestScore = study.scores.at(-1);

  useEffect(() => {
    if (!study.submitted || !requestedResult.current) return;
    requestedResult.current = false;
    resultRef.current?.focus({ preventScroll: true });
    resultRef.current?.scrollIntoView({ block: 'start' });
  }, [study.submitted]);

  function submit() {
    if (study.submitted || answeredCount !== study.questions.length) return;
    requestedResult.current = true;
    onSave({ ...study, submitted: true, scores: [...study.scores, topicScore(study)] });
  }

  return <>
    <button type="button" className="inline-flex justify-center items-center gap-[7px] min-h-[38px] px-[11px] py-2 border-0 rounded-[9px] bg-surface-muted text-ink text-[0.8125rem] font-extrabold hover:bg-surface-muted/80 focus-visible:outline-2 focus-visible:outline-ink-muted focus-visible:outline-offset-2 mb-[17px]" onClick={onBack}>
      <ArrowLeft size={16} aria-hidden="true"/> Voltar aos temas
    </button>
    <PageHeading as="header" title={study.topic}/>
    <article className={cx(card, 'guide-markdown max-w-none [&>:first-child]:mt-0 [&>:last-child]:mb-0')}><ReactMarkdown>{study.lesson}</ReactMarkdown></article>
    <section className="mt-[27px]">
      <h2 className="text-ink font-extrabold text-[1.375rem] font-heading">Verifique o que entendeu</h2>
      {study.submitted && latestScore !== undefined && <div
        ref={resultRef}
        tabIndex={-1} className={cx(cardBox, latestScore < 8 ? 'bg-[var(--warning-surface,#fff5eb)]' : 'bg-surface-muted', '[&>h3]:m-0 [&>p]:mt-2 [&>p]:mb-3')} aria-live="polite">
        <h3 className="text-ink font-extrabold text-[1.375rem] font-heading">Nota {latestScore}/10</h3>
        <p>{latestScore >= 8 ? 'Boa compreensão nesta revisão.' : 'Vale revisar a seção e tentar de novo.'}</p>
        {study.scores.length > 1 && <p className={testNote}>
          Notas anteriores: {study.scores.slice(0, -1).map(score => `${score}/10`).join(' · ')}
        </p>}
        <button type="button" className={actionButtonSecondary}
          onClick={() => onSave({ ...study, answers: {}, submitted: false })}>Refazer perguntas</button>
      </div>}
      <ol className={testQuestions}>{study.questions.map((question, index) => <li className={testQuestion} key={index}>
        {study.submitted ? <>
          <h3 className={testPrompt}>{index + 1}. {question.prompt}</h3>
          <ObjectiveReview question={question} answer={study.answers[index]}/>
        </> : <fieldset className={testFieldset}>
          <legend className={testPrompt}>{index + 1}. {question.prompt}</legend>
          {question.options.map((option, optionIndex) => <label className={testOption} key={optionIndex}>
            <input className={testOptionInput} type="radio" name={`${radioGroup}-${index}`} checked={study.answers[index] === optionIndex}
              onChange={() => onSave({ ...study, answers: { ...study.answers, [index]: optionIndex } })}/>
            <span className={testOptionMark}>{testOptionLetter(optionIndex)}.</span><span>{option}</span>
          </label>)}
        </fieldset>}
      </li>)}</ol>
      {!study.submitted && <div className="flex justify-between items-center flex-wrap gap-3 text-sm">
        <span>{answeredCount} de {study.questions.length} respondidas</span>
        <button type="button" className={actionButton} disabled={answeredCount !== study.questions.length} onClick={submit}>Ver minha nota</button>
      </div>}
    </section>
  </>;
}
