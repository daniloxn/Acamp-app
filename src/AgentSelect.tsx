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
};

/** Mantém o foco no seletor durante a navegação e destaca a opção ativa. */
export default function AgentSelect({ label, value, options, onChange, disabled, placeholder }: Props) {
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

  return <div className="agent-select">
    <label id={`${id}-label`} htmlFor={id}>{label}</label>
    <div className="agent-select-control">
      <button ref={button} id={id} type="button" role="combobox" className="agent-select-trigger"
        disabled={disabled} aria-labelledby={`${id}-label ${id}-value`} aria-expanded={open}
        aria-controls={open ? `${id}-options` : undefined}
        aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
        onBlur={() => setOpen(false)} onKeyDown={handleKeyDown}
        onClick={() => open ? setOpen(false) : openMenu()}>
        <span id={`${id}-value`} className={selected ? undefined : 'agent-select-placeholder'}>{selected?.label ?? placeholder}</span>
        <ChevronDown size={17} aria-hidden="true"/>
      </button>
      {open && <ul ref={list} id={`${id}-options`} role="listbox" aria-labelledby={`${id}-label`}
        className={`agent-select-menu${placement.above ? ' opens-above' : ''}`} style={{ maxHeight: placement.maxHeight }}>
        {options.map((option, index) => <li key={option.value} id={`${id}-option-${index}`}
          role="option" aria-selected={index === selectedIndex}
          className={index === activeIndex ? 'is-active' : undefined}
          onMouseDown={event => event.preventDefault()} onClick={() => selectOption(index)}>
          <span>{option.label}</span>
          {index === selectedIndex && <Check size={16} aria-hidden="true"/>}
        </li>)}
      </ul>}
    </div>
  </div>;
}
