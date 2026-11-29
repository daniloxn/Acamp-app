import { useChatScroll } from './useChatScroll';
import type { FormEvent, KeyboardEvent } from 'react';
import { ArrowUp, Command, LoaderCircle, Sparkles } from 'lucide-react';
import ReactMarkdown, { type Components } from 'react-markdown';
import type { Message, StudySubject } from './studySubjects';
import './study-conversation.css';

const starterPrompts = ['Explique um assunto para mim', 'Crie um quiz de revisão', 'Monte um plano de estudos'];

type Props = {
  subject: StudySubject;
  messages: Message[];
  inputText: string;
  waitingForReply: boolean;
  canSend: boolean;
  streamingReply: string;
  cliProgressSteps: string[];
  open: boolean;
  onInputChange: (value: string) => void;
  onSend: (value?: string) => void;
  onSubjectUpdate: (patch: Partial<StudySubject>) => void;
  onSwitchSubject: () => void;
};

// Mantém as referências copiáveis e evita navegação ou carregamento de recursos a partir da saída da IA.
const replyMarkdownComponents: Components = {
  a: ({ children, href }) => <>{children}{href && <> ({href})</>}</>,
  img: ({ alt }) => alt ?? null,
};

/** Apresenta respostas parciais e concluídas sem interpretar HTML da saída do CLI. */
function StudyReplyMarkdown({ replyText }: { replyText: string }) {
  return <div className="message-text reply-markdown">
    <ReactMarkdown components={replyMarkdownComponents}>{replyText}</ReactMarkdown>
  </div>;
}

/** Renderiza o contexto da matéria, as mensagens e o campo de envio da conversa. */
export default function StudyConversation(props: Props) {
  const scroll = useChatScroll(props.open, props.streamingReply + ':' + props.cliProgressSteps.join('\n') + props.waitingForReply, props.messages.length);
  const visibleMessages = props.waitingForReply
    ? [...props.messages, { role: 'assistant' as const, text: props.streamingReply, error: false }]
    : props.messages;

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    props.onSend();
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      props.onSend();
    }
  }

  return <>
    <details className="chat-subject-details"><summary>Contexto do assunto</summary>
    <div className="study-context"><div><strong>{props.subject.name}</strong><span>{props.subject.goal || 'Defina seu objetivo para orientar o ACAMP.'}</span></div>
      <label>Etapa atual<input aria-label="Etapa atual" value={props.subject.stage} maxLength={120} onChange={event => props.onSubjectUpdate({ stage: event.target.value })} onBlur={() => { if (!props.subject.stage.trim()) props.onSubjectUpdate({ stage: 'Explorando o assunto' }); }}/></label>
      <label>Nível<select aria-label="Nível de aprendizagem" value={props.subject.level} onChange={event => props.onSubjectUpdate({ level: event.target.value as StudySubject['level'] })}><option>Iniciante</option><option>Intermediário</option><option>Avançado</option></select></label>
      <button onClick={props.onSwitchSubject}>Trocar assunto</button>
    </div></details>
    <div className="chat-reading-area"><div className="conversation" ref={scroll.region} onScroll={scroll.handleScroll}>{visibleMessages.length === 0 ? <section className="welcome"><div className="welcome-icon"><Sparkles size={25}/></div><h1>O que vamos aprender hoje?</h1><p>Traga uma dúvida, um tema ou uma meta de estudo. Comece com uma pergunta ou escolha um ponto de partida.</p><div className="suggestions">{starterPrompts.map(promptText => <button key={promptText} onClick={() => props.onInputChange(promptText)}>{promptText}<ArrowUp size={15}/></button>)}</div></section> : <div className="thread">
      {visibleMessages.map((message, messageIndex) => {
        const pending = props.waitingForReply && messageIndex === props.messages.length;
        return <div className={`message ${message.role} ${message.error ? 'error' : ''} ${messageIndex === visibleMessages.length - 1 ? 'message-latest' : ''}`} key={messageIndex}>
          {message.role === 'assistant' && <div className="avatar" aria-hidden="true"><Sparkles size={16}/></div>}
          <div className="message-body">
            <div className="message-name">{message.role === 'user' ? 'Você' : message.error ? 'Falha na execução' : 'ACAMP'}</div>
            {pending && props.cliProgressSteps.length > 0 && <details className="cli-progress">
              <summary>Atividade do agente</summary>
              <ol>{props.cliProgressSteps.map((step, index) => <li key={index}>{step}</li>)}</ol>
            </details>}
            {pending && !message.text
              ? <div className="working"><LoaderCircle size={16} className="spin" aria-hidden="true"/> Preparando resposta…</div>
              : message.role === 'assistant' && !message.error
                ? <StudyReplyMarkdown replyText={message.text}/>
                : <div className="message-text">{message.text}</div>}
          </div>
        </div>;
      })}
    </div>}</div>
    {scroll.awayFromEnd && <button className="chat-jump secondary" type="button" onClick={scroll.jumpToEnd}>Ir para o final</button>}
    </div>
    <span className="visually-hidden" role="status">{props.waitingForReply
      ? props.streamingReply ? 'Resposta em andamento.' : 'Preparando resposta.'
      : props.messages.at(-1)?.role === 'assistant' ? props.messages.at(-1)?.error ? 'Falha ao gerar a resposta.' : 'Resposta disponível.' : ''}</span>
    <div className="composer-area"><form className="composer" onSubmit={submitMessage}><textarea aria-label="Sua mensagem" placeholder="Pergunte qualquer coisa sobre seus estudos..." value={props.inputText} onChange={event => props.onInputChange(event.target.value)} onKeyDown={handleComposerKeyDown} rows={2}/><div className="composer-footer"><span><Command size={14}/> Enter para enviar · Shift+Enter para nova linha</span><button type="submit" aria-label="Enviar mensagem" disabled={!props.inputText.trim() || !props.canSend}><ArrowUp size={19}/></button></div></form><div className="composer-hint">/help mostra os comandos disponíveis · /clear limpa · /compact resume a conversa.</div></div>
  </>;
}
