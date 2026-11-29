import OpenAnswerFeedback from './OpenAnswerFeedback';
import type { StudyCliConfig } from './conversation';
import { BookOpenText, Check, CheckCircle2, Clock3, Layers2, RotateCcw, X } from 'lucide-react';
import { findGuideSection, type GuideSection } from './guideSections';
import { hasReviewFlashcard, type Flashcard, type FlashcardContent } from './flashcardSchedule';
import { createTestErrorFlashcard, hasTestAnswer, testOptionLetter, type OpenFeedback, type TestAnswer, type TestAttempt, type TestQuestion } from './studyTestModel';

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
    <ul className="smart-options test-review-options" aria-label="Alternativas corrigidas">
      {question.options.map((option, optionIndex) => {
        const isCorrect = optionIndex === question.correctIndex;
        const isSelected = optionIndex === selected;
        const state = isCorrect ? 'correct' : isSelected ? 'wrong' : 'muted';
        return <li key={optionIndex} className={`smart-option ${state}`}>
          <span className="smart-option-letter">{testOptionLetter(optionIndex)}</span>
          <span>{option}</span>
          {(isCorrect || isSelected) && <span className="test-option-status">
            {isCorrect ? <Check size={16} aria-hidden="true"/> : <X size={16} aria-hidden="true"/>}
            <span>{isCorrect ? isSelected ? 'Você acertou' : 'Correta' : 'Sua escolha'}</span>
          </span>}
        </li>;
      })}
    </ul>
    <div className={`smart-feedback ${correct ? 'success' : selected === undefined ? 'test-feedback-unanswered' : 'mistake'}`}>
      <strong>{feedbackTitle}</strong>
      {wrongExplanation && <p><b>Por que sua escolha está incorreta</b> {wrongExplanation}</p>}
      <p><b>Por que a resposta correta está certa</b> {question.explanation}</p>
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
    <section className="test-card test-summary">
      <span className="test-form-icon">{attempt.submittedAt === undefined ? <Clock3 size={22} aria-hidden="true"/>
        : <CheckCircle2 size={22} aria-hidden="true"/>}</span>
      <h2>{attempt.submittedAt === undefined ? 'Tempo esgotado' : 'Teste entregue'}</h2>
      {objectiveCount > 0 && <p><strong>{correct} de {objectiveCount}</strong> acertos nas questões de marcar.</p>}
      {attempt.settings.open > 0 && <p>Compare suas respostas abertas com as respostas esperadas.</p>}
      {canGenerate && <button type="button" className="test-button" onClick={onNewTest}><RotateCcw size={16} aria-hidden="true"/> Novo teste</button>}
    </section>
    <ol className="test-questions">
      {attempt.questions.map((question, index) => {
        const answer = attempt.answers[index];
        const reviewCard = createTestErrorFlashcard(question, answer);
        const guideSection = reviewCard && question.kind === 'multipleChoice'
          ? findGuideSection(guideSections, question) : undefined;
        const cardSaved = reviewCard !== null && hasReviewFlashcard(reviewCards, reviewCard);
        return <li key={index} className="test-card test-question test-result">
          <h3>{index + 1}. {question.prompt}</h3>
          {question.kind === 'multipleChoice' ? <ObjectiveReview question={question} answer={answer}/> : <>
            <p><b>Sua resposta</b> {hasTestAnswer(answer) ? answer : 'Em branco'}</p>
            <p><b>Resposta esperada</b> {question.expectedAnswer}</p>
            {typeof answer === 'string' && <OpenAnswerFeedback key={`${attempt.deadline}-${index}`} question={question} answer={answer}
              feedback={attempt.openFeedback?.[index]} config={config} isTauri={isTauri}
              onFeedback={feedback => onOpenFeedback(index, feedback)} onActivity={onActivity}/>}
          </>}
          {reviewCard && <div className="test-review-card-action">
            <button type="button" className="test-button test-button-secondary" aria-disabled={cardSaved}
              onClick={() => { if (!cardSaved) onAddReviewCard({ ...reviewCard, topic: reviewCard.topic || guideSection?.title }); }}>
              {cardSaved ? <Check size={17} aria-hidden="true"/> : <Layers2 size={17} aria-hidden="true"/>}
              <span aria-live="polite">{cardSaved ? 'Flashcard adicionado' : 'Criar flashcard deste erro'}</span>
            </button>
            {guideSection && <button type="button" className="test-button test-button-secondary"
              title={guideSection.title} onClick={() => onReviewGuide(guideSection)}>
              <BookOpenText size={17} aria-hidden="true"/> Rever no guia
            </button>}
          </div>}
        </li>;
      })}
    </ol>
  </>;
}
