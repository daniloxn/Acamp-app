import { useEffect, useRef, type ReactNode } from 'react';
import { MessageCircle, Minus } from 'lucide-react';
import './floating-study-chat.css';

type Props = {
  subjectName: string;
  open: boolean;
  waiting: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

/** Mantém a conversa acessível sobre o estudo sem bloquear a página nem interromper o CLI. */
export default function FloatingStudyChat({ subjectName, open, waiting, onOpenChange, children }: Props) {
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector('textarea')?.focus();
    const conversationArea = panelRef.current?.querySelector('.conversation');
    if (conversationArea) conversationArea.scrollTop = conversationArea.scrollHeight;
  }, [open]);

  function minimizeChat() {
    onOpenChange(false);
    launcherRef.current?.focus();
  }

  return <div className="floating-study-chat">
    <section ref={panelRef} id="acamp-floating-chat" className="floating-chat-panel" hidden={!open}
      role="dialog" aria-modal="false" aria-labelledby="floating-chat-title"
      onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); minimizeChat(); } }}>
      <header className="floating-chat-header">
        <MessageCircle size={22}/>
        <div><h2 id="floating-chat-title">Converse com o ACAMP</h2><p title={subjectName}>{subjectName}</p></div>
        <button type="button" aria-label="Minimizar conversa" title="Minimizar conversa" onClick={minimizeChat}><Minus size={20}/></button>
      </header>
      {children}
    </section>
    <button ref={launcherRef} type="button" className="floating-chat-launcher" aria-expanded={open}
      aria-controls="acamp-floating-chat" onClick={() => open ? minimizeChat() : onOpenChange(true)}>
      <MessageCircle size={22}/><span>{open ? 'Minimizar conversa' : waiting ? 'ACAMP respondendo…' : ''}</span>
    </button>
  </div>;
}
