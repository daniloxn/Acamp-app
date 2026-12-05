import { useEffect, useRef, useState } from 'react';
import { createConversationSummaryPrompt, isStandaloneCliCommand, parseAcampCommand } from './cliCommands';
import { createAssistantMessage, createConversationError, createStudentMessage, requestStudyReply, type CliStreamEvent, type StudyCliConfig } from './conversation';
import type { Message, StudySubject } from './studySubjects';

type Props = {
  activeSubject: StudySubject | undefined;
  cliConfig: StudyCliConfig;
  sessionId: string;
  isPersistentSession: boolean;
  isTauriRuntime: boolean;
  agentReady: boolean;
  onSubjectUpdate: (subjectId: string, changes: Partial<StudySubject>) => void;
  onMessageAppend: (subjectId: string, message: Message) => void;
  onClearConversation: (subjectId: string) => void;
  onRestartCliSession: (expectedSessionId: string) => Promise<void>;
  onAiActivity: () => void;
};

/** Controla o envio de mensagens. */
export function useStudyConversation({ activeSubject, cliConfig, sessionId, isPersistentSession, isTauriRuntime, agentReady, onSubjectUpdate, onMessageAppend, onClearConversation, onRestartCliSession, onAiActivity }: Props) {
  const [draftMessage, setDraftMessage] = useState('');
  const [pendingSubjectId, setPendingSubjectId] = useState<string | null>(null);
  const isWaitingForReply = pendingSubjectId !== null && pendingSubjectId === activeSubject?.id;
  const canSend = agentReady && pendingSubjectId === null;
  const [streamingReply, setStreamingReply] = useState('');
  const [cliProgressSteps, setCliProgressSteps] = useState<string[]>([]);
  const publicProgressSteps = useRef<string[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const pendingStartedAt = useRef(0);
  const streamingReplyRef = useRef('');
  const conversationMessages = activeSubject?.messages ?? [];

  useEffect(() => {
    if (pendingSubjectId === null) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.round((Date.now() - pendingStartedAt.current) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [pendingSubjectId]);

  function startProgress(subjectId: string) {
    pendingStartedAt.current = Date.now();
    setElapsedSeconds(0);
    setPendingSubjectId(subjectId);
  }

  async function sendMessage(messageOverride = draftMessage) {
    const promptText = messageOverride.trim();
    if (!promptText || !canSend || !activeSubject) return;
    const selectedSubject = activeSubject;
    const acampCommand = parseAcampCommand(promptText);
    if (acampCommand?.name === 'clear') {
      setDraftMessage('');
      startProgress(selectedSubject.id);
      setCliProgressSteps(['Limpando o histórico e reiniciando a sessão do agente.']);
      try {
        onClearConversation(selectedSubject.id);
        if (isPersistentSession) await onRestartCliSession(sessionId);
        onMessageAppend(selectedSubject.id, createAssistantMessage('Conversa limpa. O agente começará com um contexto novo.', true));
      } catch (error) {
        onMessageAppend(selectedSubject.id, createConversationError(error));
      } finally {
        setPendingSubjectId(null);
        onAiActivity();
      }
      return;
    }
    onSubjectUpdate(selectedSubject.id, { messages: [...selectedSubject.messages, createStudentMessage(promptText, Boolean(acampCommand) || promptText.startsWith('/'))] });
    setDraftMessage('');
    startProgress(selectedSubject.id);
    setStreamingReply('');
    streamingReplyRef.current = '';
    setCliProgressSteps(['Enviando solicitação ao agente.']);
    publicProgressSteps.current = ['Enviando solicitação ao agente.'];
    try {
      if (!isTauriRuntime) throw new Error('Abra o ACAMP pelo aplicativo Tauri para usar o agente.');
      const agentPrompt = acampCommand?.name === 'compact'
        ? createConversationSummaryPrompt(acampCommand.argument)
        : promptText;
      const assistantReply = await requestStudyReply(cliConfig, selectedSubject, agentPrompt, sessionId, isPersistentSession, handleCliStreamEvent, isStandaloneCliCommand(promptText));
      if (acampCommand?.name === 'compact') {
        if (!assistantReply.trim()) throw new Error('O agente não retornou um resumo para compactar a conversa.');
        if (isPersistentSession) await onRestartCliSession(sessionId);
        onSubjectUpdate(selectedSubject.id, { conversationSummary: assistantReply.trim() });
        onMessageAppend(selectedSubject.id, createAssistantMessage('Conversa compactada. O histórico continua visível, e as próximas respostas usarão um resumo para economizar contexto.', true));
        return;
      }
      onMessageAppend(selectedSubject.id, {
        ...createAssistantMessage(assistantReply, promptText.startsWith('/')),
        activity: {
          seconds: Math.round((Date.now() - pendingStartedAt.current) / 1000),
          steps: publicProgressSteps.current,
        },
      });
    } catch (error) {
      if (streamingReplyRef.current.trim()) onMessageAppend(selectedSubject.id, createAssistantMessage(streamingReplyRef.current));
      onMessageAppend(selectedSubject.id, createConversationError(error));
    } finally {
      setElapsedSeconds(Math.round((Date.now() - pendingStartedAt.current) / 1000));
      setPendingSubjectId(null);
      setStreamingReply('');
      streamingReplyRef.current = '';
      onAiActivity();
    }
  }

  function handleCliStreamEvent(event: CliStreamEvent) {
    if (event.kind === 'text') {
      streamingReplyRef.current += event.text;
      setStreamingReply(previousText => previousText + event.text);
    }
    if (event.kind === 'step' || event.kind === 'status' || event.kind === 'diagnostic' || event.kind === 'error') {
      setCliProgressSteps(previousSteps => [...previousSteps.slice(-5), event.text]);
    }
    if (event.kind === 'step' || event.kind === 'status') {
      publicProgressSteps.current = [...publicProgressSteps.current.slice(-5), event.text];
    }
  }

  return { conversationMessages, draftMessage, setDraftMessage, isWaitingForReply, canSend,
    streamingReply: isWaitingForReply ? streamingReply : '',
    cliProgressSteps: isWaitingForReply ? cliProgressSteps : [], elapsedSeconds, sendMessage };
}
