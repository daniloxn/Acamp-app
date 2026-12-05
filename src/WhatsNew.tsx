import { useEffect, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { Sparkles, X } from 'lucide-react';
import { CHANGELOG } from './changelog';
import { cx, dialogActions, dialogButton, dialogHead, dialogPanel, dialogTitle, iconButton, overlay, primaryButton } from './components/ui/classes';

const KEY = 'acamp.lastSeenVersion';

/** Mostra as novidades na primeira abertura após uma atualização. */
export default function WhatsNew() {
  const [version, setVersion] = useState('');

  useEffect(() => {
    getVersion().then(current => {
      const seen = localStorage.getItem(KEY);
      localStorage.setItem(KEY, current);
      // Instalação nova (sem versão anterior) não mostra nada.
      if (seen && seen !== current && CHANGELOG[current]) setVersion(current);
    }).catch(() => undefined);
  }, []);

  if (!version) return null;
  const close = () => setVersion('');

  return <div className={overlay} onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
    <section className={dialogPanel} role="dialog" aria-modal="true" aria-labelledby="whats-new-title">
      <div className={cx(dialogHead, 'mb-6.25')}>
        <div><h2 id="whats-new-title" className={dialogTitle}>Novidades da versão {version}</h2>
          <ul className="m-0 grid list-disc gap-1.5 pl-5 text-14 leading-normal">{CHANGELOG[version].map(item => <li key={item}>{item}</li>)}</ul></div>
        <button className={iconButton} aria-label="Fechar" onClick={close}><X size={20}/></button>
      </div>
      <div className={dialogActions}><button className={cx(dialogButton, primaryButton)} onClick={close}><Sparkles size={16}/> Entendi</button></div>
    </section>
  </div>;
}
