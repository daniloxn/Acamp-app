import { useStudyListMotion } from './useStudyListMotion';
import FileDropzone from './FileDropzone';
import { BookOpen, Plus, Trash2, X } from 'lucide-react';
import type { StudyDestination, StudyTab } from './studyNavigation';
import type { StudySubject, SubjectSource } from './studySubjects';

type Props = {
  profileName: string;
  subjects: StudySubject[];
  formOpen: boolean;
  editingId: string | null;
  newName: string;
  newGoal: string;
  newLevel: StudySubject['level'];
  draftSources: SubjectSource[];
  linkInput: string;
  sourceError: string;
  storageError: string;
  readingFile: boolean;
  savingSubject: boolean;
  preparingQuiz: Record<string, 'preparing' | 'ready' | 'error'>;
  onOpenForm: () => void;
  onSubmit: () => void;
  onCancelForm: () => void;
  onNameChange: (value: string) => void;
  onGoalChange: (value: string) => void;
  onLevelChange: (value: StudySubject['level']) => void;
  onAddFiles: (files: FileList | null) => void;
  onLinkChange: (value: string) => void;
  onAddLink: () => void;
  onRemoveSource: (sourceId: string) => void;
  onEdit: (subject: StudySubject) => void;
  onDelete: (subject: StudySubject) => void;
  lastStudyDestination: StudyDestination | null;
  onContinue: (subject: StudySubject, tab?: StudyTab) => void;
};

/** Exibe a lista de matérias e o formulário de materiais do aluno. */
export default function SubjectDashboard(props: Props) {
  const studyList = useStudyListMotion(props.subjects.length);
  const editing = Boolean(props.editingId);
  const hasAttachment = props.draftSources.some(source => source.kind === 'file' && source.text.trim());
  const busy = props.readingFile || props.savingSubject;
  const sortedSubjects = [...props.subjects].sort((leftSubject, rightSubject) => rightSubject.updatedAt - leftSubject.updatedAt);

  return <div className="subjects-page study-tab-enter">
    {props.profileName && <p className="profile-greeting">Olá, {props.profileName}!</p>}
    <div className="subjects-intro"><h1>Assuntos</h1>{!props.formOpen && <button className="primary subject-new" type="button" onClick={props.onOpenForm}><Plus size={17}/> Novo assunto</button>}</div>
    {props.formOpen && <form className="subject-create" onDragOver={event => event.preventDefault()}
      onDrop={event => event.preventDefault()} onSubmit={event => { event.preventDefault(); props.onSubmit(); }}>
      <div className="subject-form-head">
        <h2>{editing ? 'Editar assunto e materiais' : 'Novo assunto'}</h2>
        <button type="button" className="secondary" disabled={busy} onClick={props.onCancelForm}>Cancelar</button>
      </div>
      {editing && <>
        <label>Nome do assunto<input value={props.newName} disabled={busy} onChange={event => props.onNameChange(event.target.value)} maxLength={80} required/></label>
        <label>Objetivo (opcional)<input value={props.newGoal} disabled={busy} onChange={event => props.onGoalChange(event.target.value)} maxLength={200}/></label>
        <label>Como você se avalia hoje?
          <select value={props.newLevel} disabled={busy} onChange={event => props.onLevelChange(event.target.value as StudySubject['level'])}>
            <option>Iniciante</option><option>Intermediário</option><option>Avançado</option>
          </select>
        </label>
      </>}
      <div className="source-editor">
        <h3>{editing ? 'Materiais para estudar' : 'Anexe seu material de estudo'}</h3>
        {!editing && <p>O título será criado automaticamente a partir do conteúdo do arquivo.</p>}
        <FileDropzone accept=".pdf,.docx,.pptx,.txt,.md" reading={props.readingFile} disabled={props.savingSubject} onAddFiles={props.onAddFiles}/>
        {props.draftSources.map(source => <div className="source-row" key={source.id}>
          <span>{source.kind === 'file' ? 'Arquivo' : 'Link'} · {source.name}</span>
          <button type="button" aria-label={`Remover ${source.name}`} disabled={busy} onClick={() => props.onRemoveSource(source.id)}><X size={16}/></button>
        </div>)}
        {(editing || hasAttachment || props.draftSources.some(source => source.kind === 'link')) && <>
          <div className="link-add">
            <input aria-label="Link do material" type="url" placeholder="https://..." value={props.linkInput} disabled={busy}
              onChange={event => props.onLinkChange(event.target.value)}
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); props.onAddLink(); } }}/>
            <button type="button" className="secondary" disabled={busy} onClick={props.onAddLink}>Adicionar link</button>
          </div>
          <small>Links ficam como referências complementares.</small>
        </>}
        {props.sourceError && <p className="source-error" role="alert">{props.sourceError}</p>}
      </div>
      <button className="primary" type="submit" disabled={busy || (!editing && !hasAttachment)}>
        <Plus size={17} aria-hidden="true"/> {props.savingSubject ? editing ? 'Salvando…' : 'Criando assunto…' : editing ? 'Salvar alterações' : 'Criar assunto'}
      </button>
    </form>}
    {props.storageError && <p className="source-error" role="alert">{props.storageError}</p>}
    {props.subjects.length === 0 && !props.formOpen && <div className="subjects-empty"><BookOpen size={24}/><strong>Nenhum assunto ainda</strong><p>Crie um assunto e adicione o material que você quer estudar.</p></div>}
    {props.subjects.length > 0 && <section ref={studyList} className="subject-list" aria-label="Seus assuntos">{sortedSubjects.map(subject => <div key={subject.id} className="subject-card"><span className="subject-card-icon"><BookOpen size={20}/></span><span className="subject-card-details"><strong>{subject.name}</strong><small>{subject.sources.length} {subject.sources.length === 1 ? 'material' : 'materiais'}{props.preparingQuiz[subject.id] === 'preparing' ? ' · preparando questões' : props.preparingQuiz[subject.id] === 'ready' ? ' · questões prontas' : props.preparingQuiz[subject.id] === 'error' ? ' · questões pendentes' : ''}</small></span><button type="button" className="subject-edit" onClick={() => props.onEdit(subject)}>Materiais</button><button type="button" className="subject-delete" aria-label={`Apagar ${subject.name}`} onClick={() => props.onDelete(subject)}><Trash2 size={16}/></button><button type="button" className="subject-open" onClick={() => props.onContinue(subject, props.lastStudyDestination?.subjectId === subject.id ? props.lastStudyDestination.tab : undefined)}>Continuar</button></div>)}</section>}
  </div>;
}
