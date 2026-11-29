import { useEffect, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { Sparkles, X } from 'lucide-react';
import { CHANGELOG } from './changelog';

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

  return <div className="overlay" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
    <section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="whats-new-title">
      <div className="dialog-head">
        <div><h2 id="whats-new-title">Novidades da versão {version}</h2>
          <ul>{CHANGELOG[version].map(item => <li key={item}>{item}</li>)}</ul></div>
        <button className="icon-button" aria-label="Fechar" onClick={close}><X size={20}/></button>
      </div>
      <div className="dialog-actions"><button onClick={close}><Sparkles size={16}/> Entendi</button></div>
    </section>
  </div>;
}
