import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { controlHint, cx, optionLabel, optionLetterClass } from './components/ui/classes';

const handleButton = 'grid h-11 w-11 place-items-center rounded-[8px] border border-transparent p-0 text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

type DragGesture = { item: number; pointerId: number; startY: number; x: number; y: number; moved: boolean };
type DropIndicator = { item: number; slot: number | null };

/** Permite reordenar com mouse, toque ou setas. A lista muda quando o item é solto. */
export default function SmartStudyOrderInput({ items, order, disabled, onChange }: {
  items: string[];
  order: number[];
  disabled: boolean;
  onChange: (order: number[]) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  const gesture = useRef<DragGesture | null>(null);
  const [drop, setDrop] = useState<DropIndicator | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const dragging = drop !== null;

  function locateSlot(x: number, y: number): number | null {
    if (!list.current) return null;
    const bounds = list.current.getBoundingClientRect();
    if (x < bounds.left - 16 || x > bounds.right + 16 || y < bounds.top - 16 || y > bounds.bottom + 16) return null;
    const rows = Array.from(list.current.children);
    const next = rows.findIndex(row => {
      const rect = row.getBoundingClientRect();
      return y < rect.top + rect.height / 2;
    });
    return next === -1 ? rows.length : next;
  }

  function moveItem(item: number, position: number) {
    const from = order.indexOf(item);
    if (disabled || position < 0 || position >= order.length || from === position) return;
    const nextOrder = [...order];
    nextOrder.splice(from, 1);
    nextOrder.splice(position, 0, item);
    onChange(nextOrder);
    setAnnouncement(`${items[item]} movido para a posição ${position + 1} de ${order.length}.`);
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>, item: number) {
    if (disabled || gesture.current || !event.isPrimary || event.button !== 0) return;
    const y = event.clientY;
    gesture.current = { item, pointerId: event.pointerId, startY: y, x: event.clientX, y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function updateDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    current.x = event.clientX;
    current.y = event.clientY;
    if (!current.moved && Math.abs(current.y - current.startY) < 5) return;
    current.moved = true;
    setDrop({ item: current.item, slot: locateSlot(current.x, current.y) });
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    gesture.current = null;
    setDrop(null);
    if (!commit || !current.moved) return;
    const slot = locateSlot(event.clientX, event.clientY);
    if (slot === null) return;
    const from = order.indexOf(current.item);
    moveItem(current.item, slot > from ? slot - 1 : slot);
  }

  useEffect(() => {
    const scrollPage = list.current?.closest('[data-scroll-page]');
    if (!dragging || !scrollPage) return;
    let frame: number;
    function scrollWhileDragging() {
      const current = gesture.current;
      if (!current || !scrollPage) return;
      const { top, bottom, left, right } = scrollPage.getBoundingClientRect();
      const direction = current.y <= top + 54 ? -1 : current.y >= bottom - 54 ? 1 : 0;
      if (direction && current.x >= left && current.x <= right) {
        const previous = scrollPage.scrollTop;
        scrollPage.scrollTop += direction * 12;
        if (scrollPage.scrollTop !== previous) {
          const slot = locateSlot(current.x, current.y);
          setDrop(indicator => indicator?.slot === slot ? indicator : { item: current.item, slot });
        }
      }
      frame = requestAnimationFrame(scrollWhileDragging);
    }
    frame = requestAnimationFrame(scrollWhileDragging);
    return () => cancelAnimationFrame(frame);
  }, [dragging]);

  return <>
    <p className={controlHint} id="smart-order-hint">Arraste pela alça ou use as setas para mudar a ordem.</p>
    <ol ref={list} className="m-0 grid list-none gap-2 p-0" aria-labelledby="smart-answer-format" aria-describedby="smart-order-hint">
      {order.map((item, position) => <li key={item}
        className="group/item relative grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2 rounded-[12px] border border-surface-strong bg-surface px-1.75 py-1.25 [overflow-wrap:anywhere] data-dragging:border-dashed data-dragging:bg-surface-muted data-drop:after:pointer-events-none data-drop:after:absolute data-drop:after:inset-x-0 data-drop:after:z-1 data-drop:after:h-0.75 data-drop:after:rounded-[8px] data-drop:after:bg-selection-fill data-[drop=before]:after:-top-1.5 data-[drop=after]:after:-bottom-1.5 max-[480px]:gap-x-1.25 max-[480px]:px-1.25"
        data-dragging={drop?.item === item || undefined}
        data-drop={drop?.slot === position ? 'before' : drop?.slot === order.length && position === order.length - 1 ? 'after' : undefined}>
        <button type="button" className={cx(handleButton, 'cursor-grab touch-none select-none bg-surface-muted enabled:hover:border-focus group-data-dragging/item:cursor-grabbing group-data-dragging/item:bg-selection-fill group-data-dragging/item:text-selection-ink')} disabled={disabled}
          aria-label={`Arrastar ${items[item]}`} aria-describedby="smart-order-hint"
          onKeyDown={event => {
            if (event.key === 'Escape' && gesture.current) {
              gesture.current = null;
              setDrop(null);
              return;
            }
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            moveItem(item, position + (event.key === 'ArrowUp' ? -1 : 1));
          }}
          onPointerDown={event => startDrag(event, item)} onPointerMove={updateDrag}
          onPointerUp={event => endDrag(event, true)} onPointerCancel={event => endDrag(event, false)}
          onLostPointerCapture={event => endDrag(event, false)}>
          <GripVertical size={20} aria-hidden="true"/>
        </button>
        <span className={cx(optionLetterClass(), 'max-[480px]:w-5.75')} aria-hidden="true">{position + 1}</span>
        <span className={cx(optionLabel, 'max-[480px]:text-14')}>{items[item]}</span>
        <div className="flex gap-1 max-[480px]:gap-0">
          <button type="button" className={cx(handleButton, 'bg-transparent aria-disabled:cursor-default aria-disabled:opacity-[.42] aria-[disabled=false]:hover:border-focus')} aria-label={`Subir ${items[item]}`}
            aria-disabled={disabled || position === 0} onClick={() => moveItem(item, position - 1)}>
            <ArrowUp size={18} aria-hidden="true"/>
          </button>
          <button type="button" className={cx(handleButton, 'bg-transparent aria-disabled:cursor-default aria-disabled:opacity-[.42] aria-[disabled=false]:hover:border-focus')} aria-label={`Descer ${items[item]}`}
            aria-disabled={disabled || position === order.length - 1} onClick={() => moveItem(item, position + 1)}>
            <ArrowDown size={18} aria-hidden="true"/>
          </button>
        </div>
      </li>)}
    </ol>
    <span className="visually-hidden" role="status">{announcement}</span>
  </>;
}
