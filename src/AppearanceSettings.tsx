import AgentSelect from './AgentSelect';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, BookOpen, X } from 'lucide-react';
import { defaultAppearance, type Appearance } from './appearance';

// O diálogo nativo restringe o foco ao painel e o restaura ao fechar.
function PreferencesDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => panel?.close();
  }, []);
  return <dialog ref={dialog} className="preferences-panel" aria-labelledby="preferences-title"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><h2 id="preferences-title">{title}</h2>
      <button className="icon-button" type="button" aria-label="Fechar" onClick={onClose}><X size={20}/></button>
    </header>
    {children}
  </dialog>;
}

function PreferenceSelect<Value extends string>({ label, selected, options, onChange }: {
  label: string; selected: Value; options: Record<Value, string>; onChange: (next: Value) => void;
}) {
  return <AgentSelect label={label} value={selected}
    options={Object.entries<string>(options).map(([value, optionLabel]) => ({ value, label: optionLabel }))}
    onChange={value => onChange(value as Value)}/>;
}

export function WelcomeProfile({ onFinish }: { onFinish: (name: string) => void }) {
  const [name, setName] = useState('');
  return <PreferencesDialog title="Boas-vindas ao Acamp" onClose={() => onFinish('')}>
    <form onSubmit={event => { event.preventDefault(); onFinish(name.trim()); }}>
      <label>Como podemos chamar você?<input value={name} maxLength={60} autoComplete="given-name"
        onChange={event => setName(event.target.value)} placeholder="Seu nome ou apelido"/></label>
      <footer><button className="secondary" type="button" onClick={() => onFinish('')}>Pular</button>
        <button className="primary" type="submit">Começar</button></footer>
    </form>
  </PreferencesDialog>;
}

export default function AppearanceSettings({ preferences, onChange, onClose, onAgent, storageError }: {
  preferences: Appearance; onChange: (preferences: Appearance) => void; onClose: () => void; onAgent: () => void; storageError: boolean;
}) {
  function update<Key extends keyof Appearance>(key: Key, next: Appearance[Key]) {
    onChange({ ...preferences, [key]: next });
  }
  return <PreferencesDialog title="Configurações" onClose={onClose}>
    <section><h3>Perfil</h3>
      <label>Nome ou apelido<input value={preferences.name} maxLength={60} autoComplete="given-name"
        onChange={event => update('name', event.target.value)} onBlur={() => update('name', preferences.name.trim())}/></label>
    </section>
    <section><h3>Aparência</h3><div className="preferences-grid">
      <PreferenceSelect label="Tema" selected={preferences.theme} options={{ system: 'Sistema', light: 'Claro', dark: 'Escuro' }} onChange={next => update('theme', next)}/>
      <PreferenceSelect label="Paleta" selected={preferences.palette} options={{ forest: 'Floresta', ocean: 'Oceano', plum: 'Ameixa' }} onChange={next => update('palette', next)}/>
      <PreferenceSelect label="Fonte" selected={preferences.font} options={{ acamp: 'Acamp', system: 'Sistema', serif: 'Serifada' }} onChange={next => update('font', next)}/>
      <PreferenceSelect label="Tamanho do texto" selected={preferences.size} options={{ standard: 'Padrão', large: 'Maior' }} onChange={next => update('size', next)}/>
    </div>
    <div className="preferences-preview"><BookOpen size={19} aria-hidden="true"/><div><strong>Prévia de leitura</strong>
      <p>Revisar um conceito com suas próprias palavras ajuda a lembrar dele depois.</p></div></div></section>
    <section><h3>Acessibilidade</h3>
      <PreferenceSelect label="Animações" selected={preferences.motion} options={{ system: 'Seguir o sistema', reduce: 'Reduzir movimento' }} onChange={next => update('motion', next)}/>
    </section>
    <section><h3>Agentes de IA</h3><button type="button" className="secondary" onClick={onAgent}>Configurar agente <ArrowUpRight size={16}/></button></section>
    {storageError && <p role="alert">As preferências valem nesta janela. O armazenamento local está indisponível.</p>}
    <footer><button type="button" className="secondary" onClick={() => onChange({ ...defaultAppearance, name: preferences.name, welcomed: true })}>Restaurar aparência</button>
      <button type="button" className="primary" onClick={onClose}>Concluir</button></footer>
  </PreferencesDialog>;
}
