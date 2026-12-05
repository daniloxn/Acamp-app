import { useChatScroll } from './useChatScroll';
import { ArrowUp, Command, LoaderCircle, Sparkles } from 'lucide-react';
import ReactMarkdown, { type Components } from 'react-markdown';
import type { Message, StudySubject } from './studySubjects';
import AiMascotInput from './components/ui/ai-mascot-input';
import { ThinkingPromptInput, type ThinkingStep } from './components/ui/thinking-prompt-input';
import type { StudyCliConfig } from './conversation';
import { cx, secondaryButton } from './components/ui/classes';

const messageText = 'text-14 leading-[1.7] [overflow-wrap:anywhere]';
const contextLabel = 'block w-auto min-w-27.5 flex-1 text-12 font-extrabold text-ink-muted';
const contextInput = 'mt-1 block w-full min-w-0 rounded-[9px] border border-surface-strong bg-surface p-2 text-ink';

const starterPrompts = ['Explique um assunto para mim', 'Crie um quiz de revisão', 'Monte um plano de estudos'];

type Props = {
  subject: StudySubject;
  messages: Message[];
  inputText: string;
  waitingForReply: boolean;
  canSend: boolean;
  streamingReply: string;
  cliProgressSteps: string[];
  elapsedSeconds: number;
  open: boolean;
  onInputChange: (value: string) => void;
  onSend: (value?: string) => void;
  onSubjectUpdate: (patch: Partial<StudySubject>) => void;
  onSwitchSubject: () => void;
  cliConfig: StudyCliConfig;
  onAgentChange: (config: StudyCliConfig) => void;
  onConfigureAgent: (program?: string) => void;
};

const replyMarkdownComponents: Components = {
  a: ({ children, href }) => <>{children}{href && <> ({href})</>}</>,
  img: ({ alt }) => alt ?? null,
};

function StudyReplyMarkdown({ replyText }: { replyText: string }) {
  return <div className={cx(messageText, 'reply-markdown max-w-[75ch] whitespace-normal text-ink')}>
    <ReactMarkdown components={replyMarkdownComponents}>{replyText}</ReactMarkdown>
  </div>;
}

export default function StudyConversation(props: Props) {
  const scroll = useChatScroll(props.open, props.streamingReply + ':' + props.cliProgressSteps.join('\n') + props.waitingForReply, props.messages.length);
  const visibleMessages = props.waitingForReply
    ? [...props.messages, { role: 'assistant' as const, text: props.streamingReply, error: false }]
    : props.messages;
  const activitySteps: ThinkingStep[] = props.cliProgressSteps.map((stepText, stepIndex) => ({
    id: `${stepIndex}-${stepText}`, text: stepText,
    status: !props.streamingReply && stepIndex === props.cliProgressSteps.length - 1 ? 'active' : 'complete',
  }));

  return <>
    <details className="max-h-[35%] flex-none overflow-auto border-b border-surface-strong">
      <summary className="cursor-pointer px-4 py-2.5 text-12 font-bold text-ink focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-focus">Contexto do assunto</summary>
      <div className="flex flex-wrap items-end gap-2.5 bg-surface px-4 pt-0 pb-3">
        <div className="min-w-35 flex-1 basis-full">
          <strong className="block truncate text-14">{props.subject.name}</strong>
          <span className="mt-1 block truncate text-12 text-ink-muted">{props.subject.goal || 'Defina seu objetivo para orientar o ACAMP.'}</span>
        </div>
        <label className={contextLabel}>Etapa atual<input className={contextInput} aria-label="Etapa atual" value={props.subject.stage} maxLength={120} onChange={event => props.onSubjectUpdate({ stage: event.target.value })} onBlur={() => { if (!props.subject.stage.trim()) props.onSubjectUpdate({ stage: 'Explorando o assunto' }); }}/></label>
        <label className={contextLabel}>Nível<select className={contextInput} aria-label="Nível de aprendizagem" value={props.subject.level} onChange={event => props.onSubjectUpdate({ level: event.target.value as StudySubject['level'] })}><option>Iniciante</option><option>Intermediário</option><option>Avançado</option></select></label>
        <button className="whitespace-nowrap border-0 bg-transparent px-0 py-2.25 text-12 font-extrabold text-ink max-md:ml-auto" onClick={props.onSwitchSubject}>Trocar assunto</button>
      </div>
    </details>
    <div className="relative flex min-h-0 flex-1">
      <div className="flex min-h-0 flex-1 justify-center overflow-auto overscroll-contain [scrollbar-color:var(--color-ink-muted)_var(--color-surface-strong)]" ref={scroll.region} onScroll={scroll.handleScroll}>
        {visibleMessages.length === 0 ? <section className="m-auto w-full px-5 py-6 text-center">
          <p className="m-auto max-w-130 text-13 leading-[1.65] text-ink-muted">Traga uma dúvida, um tema ou uma meta de estudo. Comece com uma pergunta ou escolha um ponto de partida.</p>
          <div className="mt-5 flex flex-col flex-wrap justify-center gap-2">{starterPrompts.map(promptText => <button key={promptText}
            className="flex items-center justify-between gap-3 rounded-[12px] border border-surface-strong bg-surface px-3.25 py-3 text-13 text-ink hover:border-ink-muted"
            onClick={() => props.onInputChange(promptText)}>{promptText}<ArrowUp size={15} className="rotate-45 text-ink-muted"/></button>)}</div>
        </section> : <div className="w-full px-4 py-5">
          {visibleMessages.map((message, messageIndex) => {
            const pending = props.waitingForReply && messageIndex === props.messages.length;
            const isLatest = messageIndex === visibleMessages.length - 1;
            const isUserBeforeLatest = messageIndex === visibleMessages.length - 2 && message.role === 'user';
            const shouldAnimate = isLatest || isUserBeforeLatest;
            return <div className={cx('mb-5.5 flex gap-2.5', message.role === 'user' && 'justify-end', shouldAnimate && 'animate-enter-fast')} key={messageIndex}>
              {message.role === 'assistant' && <div className="grid h-7.75 w-7.75 flex-none place-items-center rounded-[10px] bg-surface-muted text-13 font-extrabold text-ink" aria-hidden="true"><Sparkles size={16}/></div>}
              <div className={`min-w-0 px-[13px] py-2.5 border border-surface-strong ${
                message.role === 'user'
                  ? 'max-w-[min(86%,54ch)] rounded-[15px_5px_15px_15px] bg-surface-muted'
                  : `max-w-[min(100%,68ch)] rounded-[5px_15px_15px_15px] ${message.error ? 'bg-danger-surface' : 'bg-surface'}`
              }`}>
                <div className="mt-0 mb-1.25 text-12 font-extrabold text-ink-muted">{message.role === 'user' ? 'Você' : message.error ? 'Falha na execução' : 'ACAMP'}</div>
                {message.role === 'assistant' && message.activity && <ThinkingPromptInput activityOnly status="done"
                  steps={message.activity.steps.map((stepText, stepIndex) => ({ id: `${stepIndex}-${stepText}`, text: stepText, status: 'complete' }))}
                  elapsedSeconds={message.activity.seconds}/>}
                {pending && <ThinkingPromptInput activityOnly status={props.streamingReply ? 'answering' : 'thinking'}
                  steps={activitySteps} elapsedSeconds={props.elapsedSeconds}/>}
                {pending && !message.text
                  ? <div className="flex items-center gap-2.25 text-14 text-ink-muted"><LoaderCircle size={16} className="spin" aria-hidden="true"/> Preparando resposta…</div>
                  : message.role === 'assistant' && !message.error
                    ? <StudyReplyMarkdown replyText={message.text}/>
                    : <div className={cx(messageText, 'whitespace-pre-wrap', message.error ? 'text-danger-ink' : 'text-ink')}>{message.text}</div>}
              </div>
            </div>;
          })}
        </div>}
      </div>
      {scroll.awayFromEnd && <button className={cx(secondaryButton, 'absolute right-4 bottom-2.5 z-1 rounded-[20px] px-3 py-1.75 shadow-[0_4px_14px_#112b2030]')} type="button" onClick={scroll.jumpToEnd}>Ir para o final</button>}
    </div>
    <span className="visually-hidden" role="status">{props.waitingForReply
      ? props.streamingReply ? 'Resposta em andamento.' : 'Preparando resposta.'
      : props.messages.at(-1)?.role === 'assistant' ? props.messages.at(-1)?.error ? 'Falha ao gerar a resposta.' : 'Resposta disponível.' : ''}</span>
    <div className="flex-none bg-canvas px-3 pt-2.5 pb-3">
      <AiMascotInput value={props.inputText} onChange={props.onInputChange} onSubmit={() => props.onSend()} canSubmit={props.canSend}
        isProcessing={props.waitingForReply} cliConfig={props.cliConfig} onAgentChange={props.onAgentChange} onConfigureAgent={props.onConfigureAgent}
        showWelcome/>
      <div className="mt-2 text-center text-10 leading-normal text-ink-muted"><Command size={12} className="inline-block align-[-2px]"/> Enter para enviar · Shift+Enter para nova linha · /help, /clear e /compact disponíveis.</div>
    </div>
  </>;
}
