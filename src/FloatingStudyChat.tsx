import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Grip, MessageCircle, Minus } from 'lucide-react';

type Props = {
  subjectName: string;
  open: boolean;
  waiting: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

const panelTransition = {
  transitionProperty: 'opacity, transform, visibility',
  transitionDuration: 'var(--motion-fast), var(--motion-panel), var(--motion-panel)',
  transitionTimingFunction: 'ease, var(--motion-ease), ease',
} as const;

type PanelSize = { width: number; height: number };
type ViewportSize = { width: number; height: number };
const PANEL_SIZE_KEY = 'acamp-chat-panel-size';
const DEFAULT_PANEL_SIZE: PanelSize = { width: 440, height: 650 };

function loadPanelSize(): PanelSize {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(PANEL_SIZE_KEY) || 'null');
    if (saved && typeof saved === 'object' &&
      Number.isFinite((saved as PanelSize).width) && Number.isFinite((saved as PanelSize).height)) {
      return saved as PanelSize;
    }
  } catch { /* A preferência ausente ou inválida usa o tamanho inicial. */ }
  return DEFAULT_PANEL_SIZE;
}

/** Limita a bolha ao espaço visível sem modificar a preferência salva. */
function fitPanelSize(size: PanelSize, viewport: ViewportSize): PanelSize {
  return {
    width: Math.min(Math.max(size.width, 320), Math.max(280, viewport.width - 32)),
    height: Math.min(Math.max(size.height, 340), Math.max(280, viewport.height - 100)),
  };
}

/** Mantém a conversa acessível sobre o estudo sem bloquear a página nem interromper o CLI. */
export default function FloatingStudyChat({ subjectName, open, waiting, onOpenChange, children }: Props) {
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [panelSize, setPanelSize] = useState(loadPanelSize);
  const [viewport, setViewport] = useState<ViewportSize>(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const dragStart = useRef<{ x: number; y: number; size: PanelSize } | null>(null);
  const draggedSize = useRef<PanelSize | null>(null);
  const currentSize = fitPanelSize(panelSize, viewport);
  const compact = viewport.width <= 700;

  useEffect(() => {
    const updateViewport = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector('textarea')?.focus();
  }, [open]);

  function minimizeChat() {
    onOpenChange(false);
    launcherRef.current?.focus();
  }

  function savePanelSize(size: PanelSize) {
    setPanelSize(size);
    try { localStorage.setItem(PANEL_SIZE_KEY, JSON.stringify(size)); }
    catch { /* A alça continua funcional sem armazenamento local. */ }
  }

  function startResize(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || compact) return;
    event.preventDefault();
    dragStart.current = { x: event.clientX, y: event.clientY, size: currentSize };
    draggedSize.current = currentSize;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveResize(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = dragStart.current;
    if (!start) return;
    const nextSize = fitPanelSize({
      width: start.size.width + start.x - event.clientX,
      height: start.size.height + start.y - event.clientY,
    }, viewport);
    draggedSize.current = nextSize;
    setPanelSize(nextSize);
  }

  function finishResize() {
    if (!dragStart.current) return;
    dragStart.current = null;
    savePanelSize(draggedSize.current ?? currentSize);
    draggedSize.current = null;
  }

  function resizeWithKeyboard(event: ReactKeyboardEvent<HTMLButtonElement>) {
    const increment = event.shiftKey ? 60 : 20;
    const widthChange = event.key === 'ArrowLeft' ? increment : event.key === 'ArrowRight' ? -increment : 0;
    const heightChange = event.key === 'ArrowUp' ? increment : event.key === 'ArrowDown' ? -increment : 0;
    if (!widthChange && !heightChange) return;
    event.preventDefault();
    savePanelSize(fitPanelSize({ width: currentSize.width + widthChange, height: currentSize.height + heightChange }, viewport));
  }

  return <div className="fixed right-6 bottom-5 z-[8] pointer-events-none max-md:right-3 max-md:bottom-[max(12px,env(safe-area-inset-bottom))]">
    <section ref={panelRef} id="acamp-floating-chat" data-open={open} inert={!open} aria-hidden={!open}
      role="dialog" aria-modal="false" aria-labelledby="floating-chat-title"
      className={`flex flex-col w-[min(440px,calc(100vw-32px))] h-[min(650px,calc(100dvh-100px))] mb-3 overflow-hidden rounded-2xl bg-canvas shadow-[0_12px_48px_#173c2a38] origin-bottom-right max-md:w-[calc(100vw-24px)] max-md:h-[min(650px,calc(100dvh-88px))] ${open ? 'pointer-events-auto' : 'invisible pointer-events-none opacity-0 translate-y-[9px] scale-[.98]'}`}
      style={{ ...panelTransition, ...(compact ? {} : currentSize) }}
      onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); minimizeChat(); } }}>
      <header className="flex items-center gap-3 px-3 py-2 bg-accent text-white shrink-0">
        <button type="button" className="grid h-8 w-8 flex-none place-items-center rounded-lg border-0 bg-white/10 text-white cursor-nw-resize touch-none max-md:hidden hover:bg-white/20 focus-visible:outline-3 focus-visible:outline-white"
          aria-label="Redimensionar conversa" title="Arraste para ajustar o chat. Setas ajustam pelo teclado; Shift aumenta o passo."
          onPointerDown={startResize} onPointerMove={moveResize} onPointerUp={finishResize} onPointerCancel={finishResize}
          onKeyDown={resizeWithKeyboard}><Grip size={17} aria-hidden="true"/></button>
        <MessageCircle size={22}/>
        <div className="flex-1 min-w-0">
          <h2 id="floating-chat-title" className="m-0 text-[0.9375rem]">Chat do Acamp</h2>
          <p className="mt-1 mb-0 text-xs overflow-hidden whitespace-nowrap text-ellipsis" title={subjectName}>{subjectName}</p>
        </div>
        <button type="button" className="grid place-items-center shrink-0 w-9 h-9 border-0 rounded-lg text-white bg-transparent hover:bg-white/[.125]"
          aria-label="Minimizar conversa" title="Minimizar conversa" onClick={minimizeChat}><Minus size={20}/></button>
      </header>
      {children}
    </section>
    <button ref={launcherRef} type="button"
      className="flex items-center gap-2.5 ml-auto min-h-12 px-[18px] py-3 border-0 rounded-3xl bg-accent text-white font-bold shadow-[0_6px_20px_#173c2a30] pointer-events-auto hover:bg-accent-hover"
      aria-expanded={open} aria-controls="acamp-floating-chat"
      aria-label={open ? 'Minimizar conversa' : 'Conversar com o ACAMP'}
      onClick={() => open ? minimizeChat() : onOpenChange(true)}>
      <MessageCircle size={22}/><span>{open ? 'Minimizar conversa' : waiting ? 'ACAMP respondendo…' : ''}</span>
    </button>
  </div>;
}
