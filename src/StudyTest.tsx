import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowRight, Clock3, FileText } from 'lucide-react';
import TestSetup from './TestSetup';
import TestResult from './TestResult';
import { readGuideSections, type GuideSection } from './guideSections';
import type { FlashcardContent } from './flashcardSchedule';
import type { StudyCliConfig } from './conversation';
import { agentRequest } from './localAgentOptions';
import { formatRemainingTime, hasTestAnswer, isTestFinished, testOptionLetter } from './studyTestModel';
import type { OpenFeedback, TestAnswer, TestAttempt, TestQuestion, TestSettings } from './studyTestModel';
import { selectSubjectGuideSource, type StudySubject } from './studySubjects';
import { actionButton, card, cardTitle, cx, smartHeadingText, smartHeadingTitle, testFieldset, testOption, testOptionInput, testOptionMark, testPrompt, testQuestion, testQuestions, testTextarea } from './components/ui/classes';

type Props = {
  subject: StudySubject;
  config: StudyCliConfig;
  isTauri: boolean;
  onAttempt: (attempt: TestAttempt) => void;
  onAddReviewCard: (content: FlashcardContent) => void;
  onOpenFeedback: (deadline: number, questionIndex: number, feedback: OpenFeedback) => void;
  onReviewGuide: (section: GuideSection) => void;
  onMaterials: () => void;
  onActivity: () => void;
};

const defaultSettings: TestSettings = { multipleChoice: 5, open: 2, minutes: 20, difficulty: 'medium' };
// Resguarda a chamada se o aluno sair do assunto e voltar antes da resposta.
const generatingSubjects = new Set<string>();

/** Controla a configuração e a aplicação de uma prova por assunto. */
export default function StudyTest({ subject, config, isTauri, onAttempt, onAddReviewCard, onOpenFeedback, onReviewGuide, onMaterials, onActivity }: Props) {
  const attempt = subject.testAttempt;
  const [settings, setSettings] = useState(attempt?.settings ?? defaultSettings);
  const [configuring, setConfiguring] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const finished = attempt ? isTestFinished(attempt, now) : false;
  const remainingDeadline = attempt && !finished ? attempt.deadline : undefined;
  const guide = subject.guide?.sourceId === selectSubjectGuideSource(subject)?.id ? subject.guide?.text : undefined;
  const guideSections = useMemo(() => guide ? readGuideSections(guide) : [], [guide]);
  const hasFile = subject.sources.some(source => source.kind === 'file' && source.text.trim());

  useEffect(() => {
    if (remainingDeadline === undefined) return;
    // O prazo é absoluto, de modo que voltar à aba ou reabrir o app não reinicia a prova.
    const refreshClock = () => setNow(Date.now());
    const interval = window.setInterval(refreshClock, 250);
    window.addEventListener('focus', refreshClock);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshClock);
    };
  }, [remainingDeadline]);

  async function generateTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isTauri || !hasFile || generating) return;
    const total = settings.multipleChoice + settings.open;
    if (total < 1 || total > 20) {
      setError('Escolha de 1 a 20 questões no total.');
      return;
    }

    if (generatingSubjects.has(subject.id)) {
      setError('Já existe um teste sendo preparado para este assunto.');
      return;
    }
    generatingSubjects.add(subject.id);
    setError('');
    setGenerating(true);
    try {
      const questions = await invoke<TestQuestion[]>('generate_study_test', {
        ...agentRequest(config), settings, sources: subject.sources, guide: guide ?? null,
      });
      const startedAt = Date.now();
      onAttempt({ settings, questions, answers: {}, deadline: startedAt + settings.minutes * 60_000 });
      setNow(startedAt);
      setConfiguring(false);
    } catch (cause) {
      setError(String(cause));
    } finally {
      generatingSubjects.delete(subject.id);
      setGenerating(false);
      onActivity();
    }
  }

  function updateAnswer(questionIndex: number, answer: TestAnswer) {
    const answeredAt = Date.now();
    if (!attempt || isTestFinished(attempt, answeredAt)) {
      setNow(answeredAt);
      return;
    }
    onAttempt({ ...attempt, answers: { ...attempt.answers, [questionIndex]: answer } });
  }

  function submitTest() {
    if (!attempt) return;
    const submittedAt = Date.now();
    if (!isTestFinished(attempt, submittedAt)) onAttempt({ ...attempt, submittedAt });
    setNow(submittedAt);
  }

  return <div className="min-h-0 flex-1 overflow-auto px-[max(20px,calc((100%-800px)/2))] pt-[clamp(24px,4.5vw,54px)] pb-22.5 text-ink max-sm:pt-5">
    <div className="mb-6 max-sm:mb-4"><h1 className={cx(smartHeadingTitle, 'mt-0')}>Teste</h1><p className={smartHeadingText}>Monte uma prova com o conteúdo de {subject.name}.</p></div>
    {attempt && !configuring ? finished ? <TestResult attempt={attempt} canGenerate={hasFile} reviewCards={subject.testReviewCards ?? []}
      config={config} isTauri={isTauri} onActivity={onActivity}
      onOpenFeedback={(index, feedback) => onOpenFeedback(attempt.deadline, index, feedback)}
      onAddReviewCard={onAddReviewCard} guideSections={guideSections} onReviewGuide={onReviewGuide}
      onNewTest={() => { setError(''); setConfiguring(true); }}/>
      : <TestPaper attempt={attempt} now={now} onAnswer={updateAnswer} onSubmit={submitTest}/>
      : !hasFile ? <section className={card}>
        <FileText aria-hidden="true" className="mb-3 text-ink"/><h2 className={cardTitle}>Adicione um arquivo para começar</h2>
        <p className="my-2.5 leading-normal">O teste usa o texto dos materiais do assunto.</p>
        <button className={cx(actionButton, 'mt-1.5')} onClick={onMaterials}>Abrir materiais</button>
      </section> : <TestSetup settings={settings} generating={generating} isTauri={isTauri} error={error}
        onChange={setSettings} onGenerate={generateTest}
        onBack={attempt ? () => { setError(''); setConfiguring(false); } : undefined}/>}
  </div>;
}

/** Mostra os enunciados e permite revisar as escolhas até a entrega ou o prazo. */
function TestPaper({ attempt, now, onAnswer, onSubmit }: {
  attempt: TestAttempt;
  now: number;
  onAnswer: (questionIndex: number, answer: TestAnswer) => void;
  onSubmit: () => void;
}) {
  const answered = attempt.questions.filter((_, index) => hasTestAnswer(attempt.answers[index])).length;
  return <>
    <div className="sticky top-0 z-1 flex items-center justify-between gap-3 rounded-[14px] border border-surface-strong bg-surface-muted px-4 py-3 text-13">
      <div className="grid flex-1 gap-1.25">
        <strong>{answered} de {attempt.questions.length} respondidas</strong>
        <progress className="h-1.5 w-[min(100%,165px)] accent-[#326b47]" aria-label="Questões respondidas" value={answered} max={attempt.questions.length}/>
      </div>
      <span className="inline-flex items-center gap-1.75 rounded-[8px] bg-surface-muted px-2.5 py-1.75 font-extrabold tabular-nums" role="timer" aria-label="Tempo restante">
        <Clock3 size={17} aria-hidden="true"/> {formatRemainingTime(attempt.deadline, now)}
      </span>
    </div>
    <ol className={testQuestions}>
      {attempt.questions.map((question, index) => <li key={index} className={testQuestion}>
        <fieldset className={testFieldset}>
          <legend className={testPrompt}>{index + 1}. {question.prompt}</legend>
          {question.kind === 'multipleChoice' ? question.options.map((option, optionIndex) =>
            <label key={optionIndex} className={testOption}>
              <input className={testOptionInput} type="radio" name={`test-question-${index}`} checked={attempt.answers[index] === optionIndex}
                onChange={() => onAnswer(index, optionIndex)}/>
              <span className={testOptionMark}>{testOptionLetter(optionIndex)}.</span><span>{option}</span>
            </label>) : <textarea className={testTextarea} aria-label={`Resposta da questão ${index + 1}`} rows={4} maxLength={6_000}
            placeholder="Escreva sua resposta" value={String(attempt.answers[index] ?? '')}
            onChange={event => onAnswer(index, event.target.value)}/>}
        </fieldset>
      </li>)}
    </ol>
    <div className="flex justify-end max-sm:justify-start"><button type="button" className={actionButton} onClick={onSubmit}>
      Entregar teste <ArrowRight size={17} aria-hidden="true"/>
    </button></div>
  </>;
}
