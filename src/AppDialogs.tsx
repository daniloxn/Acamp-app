import { LoaderCircle, Trash2, X } from 'lucide-react';
import AgentSettingsDialog from './AgentSettingsDialog';
import { cx, dialogActions, dialogButton, dialogHead, dialogPanel, dialogText, dialogTitle, errorText, iconButton, overlay, secondaryButton } from './components/ui/classes';
import type { StudyCliConfig } from './conversation';
import type { StudySubject } from './studySubjects';

type Props = {
  deletingSubject: StudySubject | null;
  deleting: boolean;
  deleteError: string;
  settingsOpen: boolean;
  draftConfig: StudyCliConfig;
  agentConnectionError: string;
  onCloseDelete: () => void;
  onDeleteSubject: () => void;
  onDraftConfigChange: (config: StudyCliConfig) => void;
  onCloseSettings: () => void;
  onSaveSettings: () => void;
};

/** Agrupa os diálogos de exclusão de matéria e configuração do CLI. */
export default function AppDialogs(props: Props) {
  return <>
    {props.deletingSubject && <div className={overlay} onMouseDown={event => { if (!props.deleting && event.target === event.currentTarget) props.onCloseDelete(); }}>
      <section className={dialogPanel} role="alertdialog" aria-modal="true" aria-labelledby="delete-subject-title" aria-describedby="delete-subject-description">
        <div className={cx(dialogHead, 'mb-5.5')}>
          <div>
            <h2 id="delete-subject-title" className={dialogTitle}>Apagar matéria?</h2>
            <p id="delete-subject-description" className={dialogText}>A matéria <strong className="text-ink">{props.deletingSubject.name}</strong>, sua conversa, materiais, guia e histórico de questões serão removidos deste computador. Essa ação não pode ser desfeita.</p>
          </div>
          <button className={iconButton} aria-label="Fechar" disabled={props.deleting} onClick={props.onCloseDelete}><X size={20}/></button>
        </div>
        {props.deleteError && <p className={errorText} role="alert">{props.deleteError}</p>}
        <div className={dialogActions}>
          <button className={cx(dialogButton, secondaryButton)} disabled={props.deleting} onClick={props.onCloseDelete}>Cancelar</button>
          <button className={cx(dialogButton, 'border-0 bg-[var(--danger-surface,#ad5144)] font-extrabold text-white enabled:hover:bg-[#913e35] disabled:cursor-wait disabled:opacity-60')} disabled={props.deleting} onClick={props.onDeleteSubject}>{props.deleting ? <LoaderCircle size={16} className="spin"/> : <Trash2 size={16}/>} {props.deleting ? 'Apagando...' : 'Apagar matéria'}</button>
        </div>
      </section>
    </div>}
    {props.settingsOpen && <AgentSettingsDialog
      config={props.draftConfig}
      connectionError={props.agentConnectionError}
      onChange={props.onDraftConfigChange}
      onClose={props.onCloseSettings}
      onSave={props.onSaveSettings}
    />}
  </>;
}
