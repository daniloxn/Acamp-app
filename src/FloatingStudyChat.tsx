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
  }, [open]);

  function minimizeChat() {
    onOpenChange(false);
    launcherRef.current?.focus();
  }

  return <div className="floating-study-chat">
    <section ref={panelRef} id="acamp-floating-chat" className="floating-chat-panel" data-open={open} inert={!open} aria-hidden={!open}
      role="dialog" aria-modal="false" aria-labelledby="floating-chat-title"
      onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); minimizeChat(); } }}>
      <header className="floating-chat-header">
        <MessageCircle size={22}/>
        <div><h2 id="floating-chat-title">Chat do Acamp</h2><p title={subjectName}>{subjectName}</p></div>
        <button type="button" aria-label="Minimizar conversa" title="Minimizar conversa" onClick={minimizeChat}><Minus size={20}/></button>
      </header>
      {children}
    </section>
    <button ref={launcherRef} type="button" className="floating-chat-launcher" aria-expanded={open}
      aria-controls="acamp-floating-chat" aria-label={open ? 'Minimizar conversa' : 'Conversar com o ACAMP'} onClick={() => open ? minimizeChat() : onOpenChange(true)}>
      <MessageCircle size={22}/><span>{open ? 'Minimizar conversa' : waiting ? 'ACAMP respondendo…' : ''}</span>
    </button>
  </div>;
}
