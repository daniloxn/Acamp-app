import StudySkeleton from './StudySkeleton';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowLeft, BookOpenCheck, LoaderCircle, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { StudyCliConfig } from './conversation';
import { readGuideSections } from './guideSections';
import { agentRequest } from './localAgentOptions';
import { selectGuideSource, type StudySubject } from './studySubjects';
import { topicGuideExcerpt, topicKey, topicScore, type TopicLesson, type TopicStudy as SavedTopic } from './topicStudyModel';
import { ObjectiveReview } from './TestResult';
import { testOptionLetter } from './studyTestModel';
import './topic-study.css';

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
  const source = selectGuideSource(subject.sources);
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

  return <div className="guide-page topic-study-page" ref={page}>
    {selected ? <TopicLessonView study={selected} onSave={onSave} onBack={() => {
      setSelectedKey(undefined);
      page.current?.scrollTo({ top: 0 });
    }}/> : <>
      <header className="guide-heading">
        <div><h1>Temas</h1><p>{subject.name}</p></div>
        <div className="guide-heading-icon"><BookOpenCheck size={25} aria-hidden="true"/></div>
      </header>
      {studies.length > 0 && <section className="topic-study-list" aria-label="Seções de estudo">
        {studies.map(study => <button type="button" key={topicKey(study.topic)} className="topic-study-row" onClick={() => openStudy(study.topic)}>
          <strong>{study.topic}</strong>
          <span>{study.scores.length > 0 ? `Última nota ${study.scores.at(-1)}/10` : 'Em estudo'}</span>
        </button>)}
      </section>}
      {hasFile ? <form className="test-card topic-study-setup" onSubmit={prepareTopic}>
        <label>Tema
          <input value={topic} maxLength={100} required disabled={generating}
            placeholder="Ex.: Área do triângulo" onChange={event => setTopic(event.target.value)}/>
        </label>
        {suggestions.length > 0 && <div className="topic-study-suggestions" aria-label="Temas do guia">
          {suggestions.map(title => <button type="button" key={title} disabled={generating}
            className="study-today-review" onClick={() => setTopic(title)}>{title}</button>)}
        </div>}
        <button type="submit" className="test-button" disabled={!topic.trim() || generating || !isTauri}>
          {generating ? <LoaderCircle size={17} className="spin" aria-hidden="true"/> : <Sparkles size={17} aria-hidden="true"/>}
          {generating ? 'Preparando seção…' : 'Preparar estudo'}
        </button>
        {!isTauri && <p className="test-note">Abra o aplicativo desktop para gerar uma seção.</p>}
        {error && <p className="guide-error" role="alert">{error}</p>}
        {generating && <StudySkeleton kind="reading" label="Preparando o conteúdo e as perguntas…"/>}
      </form> : <section className="test-card topic-study-setup">
        <p>Adicione um material com texto para preparar um tema.</p>
        <button type="button" className="test-button" onClick={onMaterials}>Abrir materiais</button>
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
    <button type="button" className="study-today-review topic-study-back" onClick={onBack}>
      <ArrowLeft size={16} aria-hidden="true"/> Voltar aos temas
    </button>
    <header className="guide-heading"><h1>{study.topic}</h1></header>
    <article className="test-card guide-markdown topic-study-lesson"><ReactMarkdown>{study.lesson}</ReactMarkdown></article>
    <section className="topic-study-check">
      <h2>Verifique o que entendeu</h2>
      {study.submitted && latestScore !== undefined && <div
        ref={resultRef}
        tabIndex={-1} className="test-card topic-study-score" data-review={latestScore < 8} aria-live="polite">
        <h3>Nota {latestScore}/10</h3>
        <p>{latestScore >= 8 ? 'Boa compreensão nesta revisão.' : 'Vale revisar a seção e tentar de novo.'}</p>
        {study.scores.length > 1 && <p className="test-note">
          Notas anteriores: {study.scores.slice(0, -1).map(score => `${score}/10`).join(' · ')}
        </p>}
        <button type="button" className="test-button test-button-secondary"
          onClick={() => onSave({ ...study, answers: {}, submitted: false })}>Refazer perguntas</button>
      </div>}
      <ol className="test-questions">{study.questions.map((question, index) => <li className="test-card test-question" key={index}>
        {study.submitted ? <>
          <h3>{index + 1}. {question.prompt}</h3>
          <ObjectiveReview question={question} answer={study.answers[index]}/>
        </> : <fieldset>
          <legend>{index + 1}. {question.prompt}</legend>
          {question.options.map((option, optionIndex) => <label className="test-option" key={optionIndex}>
            <input type="radio" name={`${radioGroup}-${index}`} checked={study.answers[index] === optionIndex}
              onChange={() => onSave({ ...study, answers: { ...study.answers, [index]: optionIndex } })}/>
            <span className="test-option-letter">{testOptionLetter(optionIndex)}.</span><span>{option}</span>
          </label>)}
        </fieldset>}
      </li>)}</ol>
      {!study.submitted && <div className="topic-study-submit">
        <span>{answeredCount} de {study.questions.length} respondidas</span>
        <button type="button" className="test-button" disabled={answeredCount !== study.questions.length} onClick={submit}>Ver minha nota</button>
      </div>}
    </section>
  </>;
}
