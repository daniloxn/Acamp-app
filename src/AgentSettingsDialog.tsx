import { useEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { Check, X } from 'lucide-react';
import AgentSelect from './AgentSelect';
import { cx, dialogActions, dialogButton, dialogHead, dialogPanel, dialogText, dialogTitle, errorText, fieldHelp, fieldInput, fieldLabel, iconButton, overlay, primaryButton, secondaryButton } from './components/ui/classes';
import { localAgentEfforts, localAgentOptions } from './localAgentOptions';
import type { StudyCliConfig } from './conversation';

const AGENT_OPTIONS = [
  { value: 'auto', label: 'Automático' },
  { value: 'codex', label: 'Codex CLI' },
  { value: 'claude', label: 'Claude Code' },
  { value: 'nvidia', label: 'NVIDIA API' },
  { value: 'agy', label: 'Antigravity (agy)' },
  { value: 'gemini', label: 'Gemini CLI' },
  { value: 'custom', label: 'Caminho personalizado' },
];

type Props = {
  config: StudyCliConfig;
  connectionError: string;
  onChange: (config: StudyCliConfig) => void;
  onClose: () => void;
  onSave: () => void;
};

/** Mostra os campos do agente escolhido e mantém caminhos antigos editáveis. */
export default function AgentSettingsDialog({ config, connectionError, onChange, onClose, onSave }: Props) {
  const [customProgram, setCustomProgram] = useState(() => !AGENT_OPTIONS.some(option => option.value === config.program));
  const [customModel, setCustomModel] = useState(() => Boolean(config.model && !localAgentOptions(config.program)?.models.includes(config.model)));
  const [edited, setEdited] = useState(false);
  const [hasNvidiaKey, setHasNvidiaKey] = useState<boolean | null>(null);
  const [changingNvidiaKey, setChangingNvidiaKey] = useState(false);
  const [nvidiaKeyDraft, setNvidiaKeyDraft] = useState('');
  const [credentialError, setCredentialError] = useState('');
  const [saving, setSaving] = useState(false);
  const [testingNvidia, setTestingNvidia] = useState(false);
  const [nvidiaModels, setNvidiaModels] = useState<string[]>([]);
  const isNvidia = !customProgram && config.program === 'nvidia';
  const desktop = isTauri();
  const localOptions = localAgentOptions(config.program);
  const availableEfforts = localAgentEfforts(config.program, config.model);
  const effortLabels: Record<string, string> = {
    none: 'Sem esforço', minimal: 'Mínimo', low: 'Baixo', medium: 'Médio',
    high: 'Alto', xhigh: 'Muito alto', max: 'Máximo',
  };
  const showNvidiaKeyField = hasNvidiaKey === false || changingNvidiaKey;
  const canTestNvidia = desktop && hasNvidiaKey !== null && (!showNvidiaKeyField || Boolean(nvidiaKeyDraft.trim()));
  const canSave = !saving && !testingNvidia && (!isNvidia || nvidiaModels.includes(config.args));

  useEffect(() => {
    if (!isNvidia || !desktop) return;
    let current = true;
    invoke<boolean>('has_nvidia_api_key').then(hasKey => {
      if (current) setHasNvidiaKey(hasKey);
    }).catch(error => {
      if (!current) return;
      setHasNvidiaKey(false);
      setCredentialError(String(error));
    });
    return () => { current = false; };
  }, [isNvidia, desktop]);

  async function testNvidiaConnection() {
    if (!canTestNvidia || saving || testingNvidia) return;
    setEdited(true);
    setTestingNvidia(true);
    setCredentialError('');
    setNvidiaModels([]);
    try {
      const models = await invoke<string[]>('test_nvidia_connection', {
        apiKey: showNvidiaKeyField ? nvidiaKeyDraft : null,
      });
      setNvidiaModels(models);
    } catch (error) {
      setCredentialError(String(error));
    } finally {
      setTestingNvidia(false);
    }
  }

  async function saveSettings() {
    if (!canSave) return;
    if (isNvidia && showNvidiaKeyField) {
      setSaving(true);
      setCredentialError('');
      try {
        await invoke('save_nvidia_api_key', { apiKey: nvidiaKeyDraft });
        setNvidiaKeyDraft('');
      } catch (error) {
        setCredentialError(String(error));
        return;
      } finally {
        setSaving(false);
      }
    }
    onSave();
  }

  function updateConfig(nextConfig: StudyCliConfig) {
    setEdited(true);
    onChange(nextConfig);
  }

  return <div className={overlay} onMouseDown={event => { if (!saving && event.target === event.currentTarget) onClose(); }}>
    <form className={cx(dialogPanel, 'max-h-[calc(100dvh-40px)] overflow-y-auto')} role="dialog" aria-modal="true" aria-labelledby="settings-title"
      onSubmit={event => { event.preventDefault(); void saveSettings(); }}>
      <div className={cx(dialogHead, 'mb-5')}>
        <div><h2 id="settings-title" className={dialogTitle}>Configurar agente</h2><p className={dialogText}>Escolha a IA usada no chat, nos guias e nas questões.</p></div>
        <button type="button" className={iconButton} aria-label="Fechar" disabled={saving} onClick={onClose}><X size={20}/></button>
      </div>
      <AgentSelect className="mt-4.5" label="Agente" options={AGENT_OPTIONS} disabled={saving || testingNvidia}
        value={customProgram ? 'custom' : config.program} onChange={program => {
          if (program === (customProgram ? 'custom' : config.program)) return;
          setCustomProgram(program === 'custom');
          setCustomModel(false);
          setHasNvidiaKey(null);
          setChangingNvidiaKey(false);
          setNvidiaKeyDraft('');
          setNvidiaModels([]);
          setCredentialError('');
          updateConfig({ program: program === 'custom' ? '' : program, args: '' });
        }}/>
      {customProgram && <label className={fieldLabel}>Executável
        <input className={fieldInput} required value={config.program} placeholder="/caminho/para/codex"
          onChange={event => {
            setCustomModel(false);
            updateConfig({ ...config, program: event.target.value, model: undefined, effort: undefined });
          }}/>
      </label>}
      {isNvidia ? <>
        {desktop && showNvidiaKeyField && <label className={fieldLabel}>Chave NVIDIA API
          <input className={fieldInput} type="password" required disabled={saving || testingNvidia} value={nvidiaKeyDraft}
            autoComplete="off" spellCheck={false} placeholder="Cole sua chave NVIDIA"
            onChange={event => {
              setNvidiaKeyDraft(event.target.value);
              setNvidiaModels([]);
              setCredentialError('');
            }}/>
        </label>}
        {desktop && hasNvidiaKey && !changingNvidiaKey && <p className={fieldHelp}>
          Chave NVIDIA configurada. <button type="button" className={secondaryButton} disabled={saving || testingNvidia}
            onClick={() => {
              setChangingNvidiaKey(true);
              setNvidiaModels([]);
              setCredentialError('');
            }}>Trocar chave</button>
        </p>}
        {desktop ? <>
          <p className={fieldHelp}>O teste faz uma chamada curta de chat e carrega o catálogo da NVIDIA.</p>
          <div className={dialogActions}>
            <button type="button" className={cx(dialogButton, secondaryButton)} disabled={!canTestNvidia || testingNvidia || saving}
              onClick={() => void testNvidiaConnection()}>
              {testingNvidia ? 'Testando conexão…' : 'Testar conexão'}
            </button>
          </div>
          {nvidiaModels.length > 0 && <>
            <p className={fieldHelp} role="status">Conexão confirmada. {nvidiaModels.length} modelos no catálogo.</p>
            <AgentSelect className="mt-4.5" label="Modelo NVIDIA" placeholder="Selecione um modelo" disabled={saving}
              options={nvidiaModels.map(model => ({ value: model, label: model }))}
              value={config.args} onChange={model => updateConfig({ ...config, args: model })}/>
            <p className={fieldHelp}>Escolha um modelo de chat para os recursos de estudo.</p>
          </>}
        </> : <p className={fieldHelp}>Abra o aplicativo ACAMP para configurar a chave NVIDIA.</p>}
      </> : <>
        {localOptions && <>
          <AgentSelect className="mt-4.5" label="Modelo" value={customModel ? 'custom' : config.model ?? ''}
            options={[
              { value: '', label: 'Padrão do agente' },
              ...localOptions.models.map(model => ({ value: model, label: model })),
              { value: 'custom', label: 'Outro modelo…' },
            ]}
            onChange={model => {
              if (model === 'custom' && customModel) return;
              setCustomModel(model === 'custom');
              const selectedModel = model === 'custom' ? '' : model;
              const effort = config.effort && localAgentEfforts(config.program, selectedModel).includes(config.effort)
                ? config.effort : undefined;
              updateConfig({ ...config, model: selectedModel, effort });
            }}/>
          {customModel && <label className={fieldLabel}>Identificador do modelo
            <input className={fieldInput} required value={config.model ?? ''} placeholder="Nome do modelo no CLI"
              pattern={String.raw`[A-Za-z0-9_.\/:@+\-]+`}
              onChange={event => updateConfig({ ...config, model: event.target.value })}/>
          </label>}
          <AgentSelect className="mt-4.5" label="Esforço de raciocínio" value={config.effort ?? ''}
            options={[
              { value: '', label: 'Padrão do agente' },
              ...availableEfforts.map(effort => ({ value: effort, label: effortLabels[effort] ?? effort })),
              ...(config.effort && !availableEfforts.includes(config.effort)
                ? [{ value: config.effort, label: `${effortLabels[config.effort] ?? config.effort} (incompatível)` }]
                : []),
            ]}
            onChange={effort => updateConfig({ ...config, effort })}/>
          <p className={fieldHelp}>{localOptions === localAgentOptions('agy')
            ? 'Para escolher o esforço no Antigravity, use a família Gemini. Para modelos com esforço fixo, mantenha o padrão do agente.'
            : 'Os níveis de esforço disponíveis dependem do modelo.'}</p>
        </>}
        <label className={fieldLabel}>Argumentos adicionais (opcional)
          <input className={fieldInput} value={config.args} onChange={event => updateConfig({ ...config, args: event.target.value })}/>
        </label>
        <p className={fieldHelp}>{config.program === 'auto'
          ? 'No Linux, com os argumentos em branco, a busca começa por Codex e Claude Code.'
          : 'O CLI precisa estar instalado e autenticado.'}</p>
      </>}
      {credentialError && <p className={errorText} role="alert">{credentialError}</p>}
      {connectionError && !edited && !credentialError && <p className={errorText} role="alert">{connectionError}</p>}
      <div className={dialogActions}>
        <button type="button" className={cx(dialogButton, secondaryButton)} disabled={saving} onClick={onClose}>Cancelar</button>
        <button type="submit" className={cx(dialogButton, primaryButton)} disabled={!canSave}><Check size={16}/> {saving ? 'Salvando…' : 'Salvar configuração'}</button>
      </div>
    </form>
  </div>;
}
