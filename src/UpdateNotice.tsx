import { useEffect, useState } from 'react';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { Download, LoaderCircle, X } from 'lucide-react';
import { cx, dialogActions, dialogButton, dialogHead, dialogPanel, dialogText, dialogTitle, errorText, iconButton, overlay, primaryButton, secondaryButton } from './components/ui/classes';

/** Verifica no GitHub Releases se há versão nova ao abrir e oferece instalar. */
export default function UpdateNotice() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [installing, setInstalling] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Falha silenciosa: sem internet ou fora do Tauri (dev no navegador) não deve incomodar.
    check().then(found => { if (found) setUpdate(found); }).catch(() => undefined);
  }, []);

  if (!update) return null;

  async function install() {
    if (!update) return;
    setInstalling(true); setError('');
    try {
      await update.downloadAndInstall();
      await relaunch();
    } catch (reason) {
      setError(String(reason)); setInstalling(false);
    }
  }

  return <div className={overlay} onMouseDown={event => { if (!installing && event.target === event.currentTarget) setUpdate(null); }}>
    <section className={dialogPanel} role="dialog" aria-modal="true" aria-labelledby="update-title">
      <div className={cx(dialogHead, 'mb-6.25')}>
        <div><h2 id="update-title" className={dialogTitle}>Nova versão disponível</h2>
          <p className={dialogText}>O ACAMP <strong>{update.version}</strong> está disponível (você usa a {update.currentVersion}).</p>
          {update.body && <p className={cx(dialogText, 'mt-2 whitespace-pre-line')}>{update.body}</p>}</div>
        <button className={iconButton} aria-label="Fechar" disabled={installing} onClick={() => setUpdate(null)}><X size={20}/></button>
      </div>
      {error && <p className={errorText} role="alert">{error}</p>}
      <div className={dialogActions}>
        <button className={cx(dialogButton, secondaryButton)} disabled={installing} onClick={() => setUpdate(null)}>Depois</button>
        <button className={cx(dialogButton, primaryButton)} disabled={installing} onClick={install}>{installing ? <LoaderCircle size={16} className="spin"/> : <Download size={16}/>} {installing ? 'Atualizando...' : 'Atualizar agora'}</button>
      </div>
    </section>
  </div>;
}
