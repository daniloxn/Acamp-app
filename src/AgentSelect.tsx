import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';

type Option = { value: string; label: string };
type Props = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
};

/** Mantém o foco no seletor durante a navegação e destaca a opção ativa. */
export default function AgentSelect({ label, value, options, onChange, disabled, placeholder, className }: Props) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [placement, setPlacement] = useState({ above: false, maxHeight: 240 });
  const selectedIndex = options.findIndex(option => option.value === value);
  const selected = options[selectedIndex];

  useEffect(() => {
    if (open) list.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  function openMenu(index = Math.max(selectedIndex, 0)) {
    const anchor = button.current?.getBoundingClientRect();
    if (anchor) {
      const dialog = button.current?.closest('dialog, form')?.getBoundingClientRect();
      const below = Math.min(window.innerHeight, dialog?.bottom ?? window.innerHeight) - anchor.bottom - 8;
      const above = anchor.top - Math.max(0, dialog?.top ?? 0) - 8;
      const preferredHeight = Math.min(240, options.length * 40 + 12);
      const opensAbove = below < preferredHeight && above > below;
      setPlacement({ above: opensAbove, maxHeight: Math.min(240, Math.max(50, opensAbove ? above : below)) });
    }
    setActiveIndex(index);
    setOpen(true);
  }

  function selectOption(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    switch (event.key) {
      case 'Escape':
        if (!open) return;
        event.stopPropagation();
        setOpen(false);
        break;
      case 'ArrowDown':
      case 'ArrowUp': {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        if (!open) openMenu(selectedIndex < 0 && step < 0 ? options.length - 1 : undefined);
        else setActiveIndex(index => Math.max(0, Math.min(index + step, options.length - 1)));
        break;
      }
      case 'Home':
      case 'End': {
        const index = event.key === 'Home' ? 0 : options.length - 1;
        if (open) setActiveIndex(index);
        else openMenu(index);
        break;
      }
      case 'Enter':
      case ' ':
        if (open) selectOption(activeIndex);
        else openMenu();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return <div className={className}>
    <label className="block text-13 font-bold" id={`${id}-label`} htmlFor={id}>{label}</label>
    <div className="relative">
      <button ref={button} id={id} type="button" role="combobox"
        className="flex items-center justify-between gap-3 w-full min-h-[44px] mt-2 px-3 py-[9px] border border-surface-strong rounded-[10px] bg-surface text-ink text-sm font-[650] text-left enabled:hover:border-ink-muted enabled:hover:bg-surface-muted aria-expanded:border-ink-muted aria-expanded:bg-surface-muted disabled:cursor-default disabled:opacity-65 [&>span]:min-w-0 [&>span]:overflow-hidden [&>span]:text-ellipsis [&>span]:whitespace-nowrap [&>svg]:shrink-0 [&>svg]:text-ink-muted aria-expanded:[&>svg]:rotate-180"
        disabled={disabled} aria-labelledby={`${id}-label ${id}-value`} aria-expanded={open}
        aria-controls={open ? `${id}-options` : undefined}
        aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
        onBlur={() => setOpen(false)} onKeyDown={handleKeyDown}
        onClick={() => open ? setOpen(false) : openMenu()}>
        <span id={`${id}-value`} className={selected ? undefined : 'text-ink-muted'}>{selected?.label ?? placeholder}</span>
        <ChevronDown size={17} aria-hidden="true"/>
      </button>
      {open && <ul ref={list} id={`${id}-options`} role="listbox" aria-labelledby={`${id}-label`}
        className={`absolute ${placement.above ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'} right-0 left-0 z-[2] overflow-y-auto overscroll-contain m-0 p-[5px] border border-surface-strong rounded-xl bg-surface shadow-[0_10px_25px_#19362824] list-none`}
        style={{ maxHeight: placement.maxHeight, scrollbarWidth: 'thin', scrollbarColor: 'var(--ink-muted) transparent' }}>
        {options.map((option, index) => <li key={option.value} id={`${id}-option-${index}`}
          role="option" aria-selected={index === selectedIndex}
          className={`flex items-center justify-between gap-2.5 min-h-9 px-[9px] py-[7px] rounded-[7px] text-ink cursor-pointer text-sm [overflow-wrap:anywhere] hover:bg-surface-muted [&>svg]:shrink-0 ${index === selectedIndex ? 'text-accent font-bold' : ''} ${index === activeIndex ? 'bg-surface-muted' : ''}`}
          onMouseDown={event => event.preventDefault()} onClick={() => selectOption(index)}>
          <span>{option.label}</span>
          {index === selectedIndex && <Check size={16} aria-hidden="true"/>}
        </li>)}
      </ul>}
    </div>
  </div>;
}
