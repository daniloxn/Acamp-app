import AgentSelect from './AgentSelect';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, BookOpen, X } from 'lucide-react';
import { defaultAppearance, type Appearance } from './appearance';
import { cx, iconButton, primaryButton, secondaryButton } from './components/ui/classes';

const prefSection = 'mt-4.5 not-first-of-type:border-t not-first-of-type:border-surface-strong not-first-of-type:pt-3.5';
const prefSectionTitle = 'mt-0 mb-2.5 text-16 font-bold';
const prefLabel = 'grid min-w-0 gap-1.25 text-14 font-[650]';
const prefInput = 'min-w-0 rounded-[8px] border border-surface-strong bg-surface-muted p-2.25 text-inherit';
const prefButton = 'inline-flex items-center gap-1.75 rounded-[8px] px-3 py-2.25';
const prefFooter = 'mt-5 flex flex-wrap items-center justify-end gap-2.5';

// O diálogo nativo restringe o foco ao painel e o restaura ao fechar.
function PreferencesDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => panel?.close();
  }, []);
  return <dialog ref={dialog} className="m-auto max-h-[calc(100dvh-28px)] w-[min(540px,calc(100%-28px))] rounded-[18px] border border-surface-strong bg-surface p-6 text-ink shadow-[0_24px_70px_#101a1850] backdrop:bg-[#0d171888] open:animate-enter" aria-labelledby="preferences-title"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="flex items-center justify-between gap-2.5"><h2 id="preferences-title" className="m-0 font-heading text-22 font-extrabold">{title}</h2>
      <button className={iconButton} type="button" aria-label="Fechar" onClick={onClose}><X size={20}/></button>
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
    <form className="mt-4.5" onSubmit={event => { event.preventDefault(); onFinish(name.trim()); }}>
      <label className={prefLabel}>Como podemos chamar você?<input className={prefInput} value={name} maxLength={60} autoComplete="given-name"
        onChange={event => setName(event.target.value)} placeholder="Seu nome ou apelido"/></label>
      <footer className={prefFooter}><button className={cx(prefButton, secondaryButton)} type="button" onClick={() => onFinish('')}>Pular</button>
        <button className={cx(prefButton, primaryButton)} type="submit">Começar</button></footer>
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
    <section className={prefSection}><h3 className={prefSectionTitle}>Perfil</h3>
      <label className={prefLabel}>Nome ou apelido<input className={prefInput} value={preferences.name} maxLength={60} autoComplete="given-name"
        onChange={event => update('name', event.target.value)} onBlur={() => update('name', preferences.name.trim())}/></label>
    </section>
    <section className={prefSection}><h3 className={prefSectionTitle}>Aparência</h3><div className="grid grid-cols-2 gap-2.5">
      <PreferenceSelect label="Tema" selected={preferences.theme} options={{ system: 'Sistema', light: 'Claro', dark: 'Escuro' }} onChange={next => update('theme', next)}/>
      <PreferenceSelect label="Paleta" selected={preferences.palette} options={{ forest: 'Floresta', ocean: 'Oceano', plum: 'Ameixa' }} onChange={next => update('palette', next)}/>
      <PreferenceSelect label="Fonte" selected={preferences.font} options={{ acamp: 'Acamp', system: 'Sistema', serif: 'Serifada' }} onChange={next => update('font', next)}/>
      <PreferenceSelect label="Tamanho do texto" selected={preferences.size} options={{ standard: 'Padrão', large: 'Maior' }} onChange={next => update('size', next)}/>
    </div>
    <div className="mt-3 flex items-start gap-3 rounded-[10px] bg-surface-muted p-3 leading-[1.45]"><BookOpen size={19} className="flex-none" aria-hidden="true"/><div><strong>Prévia de leitura</strong>
      <p className="mt-1 mb-0">Revisar um conceito com suas próprias palavras ajuda a lembrar dele depois.</p></div></div></section>
    <section className={prefSection}><h3 className={prefSectionTitle}>Mascote</h3>
      <PreferenceSelect label="Personalidade" selected={preferences.mascot} options={{ neutro: 'Neutro', calmo: 'Calmo e acolhedor', bravo: 'Bravo e direto', sarcastico: 'Sarcástico' }} onChange={next => update('mascot', next)}/>
      <div className="mt-3 flex items-start gap-3 rounded-[10px] bg-surface-muted p-3 leading-[1.45]"><BookOpen size={19} className="flex-none" aria-hidden="true"/><div><strong>Sobre o mascote</strong>
        <p className="mt-1 mb-0">{preferences.mascot === 'calmo' ? 'O mascote explica com leveza e palavras tranquilas, incentivando sem pressão.'
          : preferences.mascot === 'bravo' ? 'O mascote cobra firme, aponta erros com intensidade e intercala com momentos suaves.'
          : preferences.mascot === 'sarcastico' ? 'O mascote usa humor ácido para apontar erros, mas sempre ensina no final.'
          : 'O mascote responde de forma direta e objetiva, sem um tom específico.'}</p></div></div>
    </section>
    <section className={prefSection}><h3 className={prefSectionTitle}>Acessibilidade</h3>
      <PreferenceSelect label="Animações" selected={preferences.motion} options={{ system: 'Seguir o sistema', reduce: 'Reduzir movimento' }} onChange={next => update('motion', next)}/>
    </section>
    <section className={prefSection}><h3 className={prefSectionTitle}>Agentes de IA</h3><button type="button" className={cx(prefButton, secondaryButton)} onClick={onAgent}>Configurar agente <ArrowUpRight size={16}/></button></section>
    {storageError && <p className="mt-4.5 mb-0 text-14 text-danger-ink" role="alert">As preferências valem nesta janela. O armazenamento local está indisponível.</p>}
    <footer className={prefFooter}><button type="button" className={cx(prefButton, secondaryButton)} onClick={() => onChange({ ...defaultAppearance, name: preferences.name, welcomed: true })}>Restaurar aparência</button>
      <button type="button" className={cx(prefButton, primaryButton)} onClick={onClose}>Concluir</button></footer>
  </PreferencesDialog>;
}
