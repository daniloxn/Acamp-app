import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Settings2, Sparkles } from 'lucide-react';
import type { StudyCliConfig } from '../../conversation';
import { localAgentEfforts, localAgentOptions } from '../../localAgentOptions';

const AGENTS = [
  { program: 'auto', name: 'Automático', detail: 'Escolha pelo ACAMP' },
  { program: 'codex', name: 'Codex CLI', detail: 'OpenAI' },
  { program: 'claude', name: 'Claude Code', detail: 'Anthropic' },
  { program: 'agy', name: 'Antigravity', detail: 'agy' },
  { program: 'gemini', name: 'Gemini CLI', detail: 'Google' },
  { program: 'nvidia', name: 'NVIDIA API', detail: 'Requer chave e modelo' },
] as const;

const EFFORT_LABELS: Record<string, string> = {
  none: 'Sem esforço', minimal: 'Mínimo', low: 'Baixo', medium: 'Médio',
  high: 'Alto', xhigh: 'Muito alto', max: 'Máximo',
};

type Props = {
  config: StudyCliConfig;
  disabled?: boolean;
  onChange: (config: StudyCliConfig) => void;
  onConfigure: (program?: string) => void;
};

/** Seleção rápida do agente real; a configuração avançada permanece no diálogo central. */
export default function ChatAgentMenu({ config, disabled = false, onChange, onConfigure }: Props) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const agent = AGENTS.find(option => option.program === config.program);
  const options = localAgentOptions(config.program);
  const effortOptions = localAgentEfforts(config.program, config.model);
  const agentName = agent?.name ?? config.program.split(/[\\/]/).at(-1) ?? 'Agente personalizado';
  const modelName = config.program === 'nvidia' ? config.args : config.model;

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        menuRef.current?.querySelector<HTMLButtonElement>('.chat-agent-trigger')?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape, true);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape, true);
    };
  }, [open]);

  function selectAgent(program: string) {
    if (program === config.program) {
      setOpen(false);
      return;
    }
    if (program === 'nvidia' || program === 'custom') {
      setOpen(false);
      onConfigure(program);
      return;
    }
    onChange({ program, args: '' });
    setOpen(false);
  }

  function selectModel(model: string) {
    const effort = config.effort && localAgentEfforts(config.program, model).includes(config.effort)
      ? config.effort : undefined;
    onChange({ ...config, model: model || undefined, effort });
  }

  return <div className="chat-agent-menu" ref={menuRef}>
    <button type="button" className="chat-agent-trigger" aria-label="Selecionar agente e esforço"
      aria-expanded={open} aria-haspopup="dialog" disabled={disabled} onClick={() => setOpen(!open)}>
      <Sparkles size={14} aria-hidden="true"/>
      <span className="chat-agent-trigger__name">{agentName}</span>
      {modelName && <span className="chat-agent-trigger__model" title={modelName}>{modelName}</span>}
      {config.effort && <span className="chat-agent-trigger__effort">{EFFORT_LABELS[config.effort] ?? config.effort}</span>}
      <ChevronDown size={13} className={open ? 'rotate-180' : ''} aria-hidden="true"/>
    </button>
    {open && !disabled && <div className="chat-agent-panel" role="dialog" aria-label="Escolher agente e modelo">
      <div className="chat-agent-panel__heading">Agentes do ACAMP</div>
      <div className="chat-agent-panel__list">
        {AGENTS.map(option => <button type="button" key={option.program}
          className={`chat-agent-option ${config.program === option.program ? 'is-selected' : ''}`}
          aria-pressed={config.program === option.program} onClick={() => selectAgent(option.program)}>
          <span><strong>{option.name}</strong><small>{option.detail}</small></span>
          {config.program === option.program && <Check size={15} aria-hidden="true"/>}
        </button>)}
        {!agent && <button type="button" className="chat-agent-option is-selected" onClick={() => onConfigure()}>
          <span><strong>{agentName}</strong><small>Caminho personalizado</small></span><Check size={15}/>
        </button>}
      </div>
      {options && <>
        <div className="chat-agent-panel__heading">Modelo</div>
        <div className="chat-agent-panel__models">
          {['', ...options.models, ...(config.model && !options.models.includes(config.model) ? [config.model] : [])].map(model =>
            <button type="button" key={model || 'default'} className={config.model === model || (!config.model && !model) ? 'is-selected' : ''}
              aria-pressed={config.model === model || (!config.model && !model)} onClick={() => selectModel(model)}>
              {model || 'Padrão do agente'}
            </button>)}
        </div>
        <div className="chat-agent-panel__heading">Esforço de raciocínio</div>
        <div className="chat-agent-panel__efforts">
          {['', ...effortOptions].map(effort => <button type="button" key={effort || 'default'}
            className={config.effort === effort || (!config.effort && !effort) ? 'is-selected' : ''}
            aria-pressed={config.effort === effort || (!config.effort && !effort)}
            onClick={() => onChange({ ...config, effort: effort || undefined })}>{EFFORT_LABELS[effort] ?? 'Padrão'}</button>)}
        </div>
      </>}
      <button type="button" className="chat-agent-panel__settings" onClick={() => { setOpen(false); onConfigure(); }}>
        <Settings2 size={15}/> Configurar agente
      </button>
    </div>}
  </div>;
}
