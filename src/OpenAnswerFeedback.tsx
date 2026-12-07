import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { agentRequest } from './localAgentOptions';
import type { StudyCliConfig } from './conversation';
import type { OpenFeedback, TestQuestion } from './studyTestModel';
import { actionButtonSecondary, alertBox, cx, feedbackClass, reviewActions } from './components/ui/classes';
import TtsButton from './TtsButton';

const feedbackLabels = { correct: 'Resposta completa', partial: 'Resposta parcialmente correta', incorrect: 'Resposta precisa de revisão' };

/** Solicita a devolutiva após a entrega e reaproveita o resultado já salvo. */
export default function OpenAnswerFeedback({ question, answer, feedback, config, isTauri, onFeedback, onActivity }: {
  question: Extract<TestQuestion, { kind: 'open' }>;
  answer: string;
  feedback?: OpenFeedback;
  config: StudyCliConfig;
  isTauri: boolean;
  onFeedback: (feedback: OpenFeedback) => void;
  onActivity: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function reviewAnswer() {
    if (!isTauri || loading || feedback || !answer.trim()) return;
    setLoading(true);
    setError('');
    try {
      const { mascot, ...agent } = agentRequest(config);
      const reviewed = await invoke<OpenFeedback>('review_open_answer', {
        ...agent,
        mascot,
        answer: { prompt: question.prompt, expectedAnswer: question.expectedAnswer, studentAnswer: answer },
      });
      onFeedback(reviewed);
    } catch (cause) {
      setError(String(cause));
    } finally {
      setLoading(false);
      onActivity();
    }
  }

  if (feedback) return <div className={cx(feedbackClass(feedback.assessment === 'correct' ? 'success' : 'mistake'), '[&_p+p]:mt-3')} aria-live="polite">
    <div className="flex items-center justify-between gap-2">
      <strong>{feedbackLabels[feedback.assessment]}</strong>
      <TtsButton text={`${feedbackLabels[feedback.assessment]}. ${feedback.strengths}. ${feedback.gaps}. ${feedback.example}`} label="Ouvir"/>
    </div>
    <p><b className="block">O que você explicou bem</b> {feedback.strengths}</p>
    <p><b className="block">O que faltou ou pode melhorar</b> {feedback.gaps}</p>
    <p><b className="block">Exemplo de resposta</b> {feedback.example}</p>
  </div>;

  if (!answer.trim() || !isTauri) return null;
  return <div className={reviewActions}>
    <button type="button" className={actionButtonSecondary} disabled={loading} onClick={() => void reviewAnswer()}>
      {loading ? <LoaderCircle size={17} className="spin" aria-hidden="true"/> : <Sparkles size={17} aria-hidden="true"/>}
      {loading ? 'Avaliando resposta…' : 'Receber feedback da IA'}
    </button>
    {error && <p className={alertBox} role="alert">{error}</p>}
  </div>;
}
