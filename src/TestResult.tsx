import OpenAnswerFeedback from './OpenAnswerFeedback';
import type { StudyCliConfig } from './conversation';
import { BookOpenText, Check, CheckCircle2, Clock3, Layers2, RotateCcw, X } from 'lucide-react';
import { findGuideSection, type GuideSection } from './guideSections';
import { hasReviewFlashcard, type Flashcard, type FlashcardContent } from './flashcardSchedule';
import { createTestErrorFlashcard, hasTestAnswer, testOptionLetter, type OpenFeedback, type TestAnswer, type TestAttempt, type TestQuestion } from './studyTestModel';
import { actionButton, actionButtonSecondary, card, cardIcon, cardTitle, cx, feedbackClass, optionClass, optionLetterClass, optionList, reviewActions, testPrompt, testQuestion, testQuestions, type OptionState } from './components/ui/classes';

const answerText = 'mt-2 mb-0 whitespace-pre-wrap leading-[1.55]';

/** Compartilha os sinais visuais do Estudo inteligente nas alternativas corrigidas da prova. */
export function ObjectiveReview({ question, answer }: {
  question: Extract<TestQuestion, { kind: 'multipleChoice' }>;
  answer: TestAnswer | undefined;
}) {
  const selected = typeof answer === 'number' ? answer : undefined;
  const correct = selected === question.correctIndex;
  const wrongExplanation = selected !== undefined && !correct ? question.wrongExplanations?.[selected] : undefined;
  const feedbackTitle = correct ? 'Você acertou!' : selected === undefined ? 'Questão em branco' : 'Você errou esta questão';

  return <>
    <ul className={cx(optionList, 'mt-4 list-none p-0')} aria-label="Alternativas corrigidas">
      {question.options.map((option, optionIndex) => {
        const isCorrect = optionIndex === question.correctIndex;
        const isSelected = optionIndex === selected;
        const state: OptionState = isCorrect ? 'correct' : isSelected ? 'wrong' : 'muted';
        return <li key={optionIndex} className={cx(optionClass(state), 'min-w-0 max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:gap-x-2.5 max-sm:gap-y-1.75')}>
          <span className={optionLetterClass(state)}>{testOptionLetter(optionIndex)}</span>
          <span className="flex-1">{option}</span>
          {(isCorrect || isSelected) && <span className="inline-flex flex-none items-center gap-1.25 text-12 font-extrabold max-sm:col-start-2">
            {isCorrect ? <Check size={16} aria-hidden="true"/> : <X size={16} aria-hidden="true"/>}
            <span>{isCorrect ? isSelected ? 'Você acertou' : 'Correta' : 'Sua escolha'}</span>
          </span>}
        </li>;
      })}
    </ul>
    <div className={cx(feedbackClass(correct ? 'success' : selected === undefined ? 'unanswered' : 'mistake'), '[&_p+p]:mt-3')}>
      <strong>{feedbackTitle}</strong>
      {wrongExplanation && <p><b className="block">Por que sua escolha está incorreta</b> {wrongExplanation}</p>}
      <p><b className="block">Por que a resposta correta está certa</b> {question.explanation}</p>
    </div>
  </>;
}

/** Exibe a nota objetiva e a devolutiva por questão após a entrega ou o fim do prazo. */
export default function TestResult({ attempt, canGenerate, reviewCards, onAddReviewCard, guideSections, onReviewGuide, onNewTest, config, isTauri, onOpenFeedback, onActivity }: {
  attempt: TestAttempt;
  canGenerate: boolean;
  reviewCards: Flashcard[];
  onAddReviewCard: (content: FlashcardContent) => void;
  guideSections: GuideSection[];
  onReviewGuide: (section: GuideSection) => void;
  onNewTest: () => void;
  config: StudyCliConfig;
  isTauri: boolean;
  onOpenFeedback: (questionIndex: number, feedback: OpenFeedback) => void;
  onActivity: () => void;
}) {
  const objectiveCount = attempt.settings.multipleChoice;
  const correct = attempt.questions.filter((question, index) =>
    question.kind === 'multipleChoice' && attempt.answers[index] === question.correctIndex).length;

  return <>
    <section className={card}>
      <span className={cx(cardIcon, 'mb-3')}>{attempt.submittedAt === undefined ? <Clock3 size={22} aria-hidden="true"/>
        : <CheckCircle2 size={22} aria-hidden="true"/>}</span>
      <h2 className={cardTitle}>{attempt.submittedAt === undefined ? 'Tempo esgotado' : 'Teste entregue'}</h2>
      {objectiveCount > 0 && <p className="my-2.5 leading-normal"><strong>{correct} de {objectiveCount}</strong> acertos nas questões de marcar.</p>}
      {attempt.settings.open > 0 && <p className="my-2.5 leading-normal">Compare suas respostas abertas com as respostas esperadas.</p>}
      {canGenerate && <button type="button" className={cx(actionButton, 'mt-1.5')} onClick={onNewTest}><RotateCcw size={16} aria-hidden="true"/> Novo teste</button>}
    </section>
    <ol className={testQuestions}>
      {attempt.questions.map((question, index) => {
        const answer = attempt.answers[index];
        const reviewCard = createTestErrorFlashcard(question, answer);
        const guideSection = reviewCard && question.kind === 'multipleChoice'
          ? findGuideSection(guideSections, question) : undefined;
        const cardSaved = reviewCard !== null && hasReviewFlashcard(reviewCards, reviewCard);
        return <li key={index} className={testQuestion}>
          <h3 className={testPrompt}>{index + 1}. {question.prompt}</h3>
          {question.kind === 'multipleChoice' ? <ObjectiveReview question={question} answer={answer}/> : <>
            <p className={answerText}><b className="block text-ink">Sua resposta</b> {hasTestAnswer(answer) ? answer : 'Em branco'}</p>
            <p className={answerText}><b className="block text-ink">Resposta esperada</b> {question.expectedAnswer}</p>
            {typeof answer === 'string' && <OpenAnswerFeedback key={`${attempt.deadline}-${index}`} question={question} answer={answer}
              feedback={attempt.openFeedback?.[index]} config={config} isTauri={isTauri}
              onFeedback={feedback => onOpenFeedback(index, feedback)} onActivity={onActivity}/>}
          </>}
          {reviewCard && <div className={reviewActions}>
            <button type="button" className={actionButtonSecondary} aria-disabled={cardSaved}
              onClick={() => { if (!cardSaved) onAddReviewCard({ ...reviewCard, topic: reviewCard.topic || guideSection?.title }); }}>
              {cardSaved ? <Check size={17} aria-hidden="true"/> : <Layers2 size={17} aria-hidden="true"/>}
              <span aria-live="polite">{cardSaved ? 'Flashcard adicionado' : 'Criar flashcard deste erro'}</span>
            </button>
            {guideSection && <button type="button" className={actionButtonSecondary}
              title={guideSection.title} onClick={() => onReviewGuide(guideSection)}>
              <BookOpenText size={17} aria-hidden="true"/> Rever no guia
            </button>}
          </div>}
        </li>;
      })}
    </ol>
  </>;
}
