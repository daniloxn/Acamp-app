import { useStudyListMotion } from './useStudyListMotion';
import FileDropzone from './FileDropzone';
import { BookOpen, Plus, Trash2, X } from 'lucide-react';
import type { StudyDestination, StudyTab } from './studyNavigation';
import type { StudySubject, SubjectSource } from './studySubjects';
import { cx, errorText, primaryButton, secondaryButton } from './components/ui/classes';

const formLabel = 'my-3.5 block text-12 font-extrabold text-ink-muted';
const formInput = 'mt-1.75 block w-full min-w-0 rounded-[9px] border border-surface-strong bg-surface px-2.75 py-2.5 text-ink';
const smallButton = 'rounded-[9px] px-3 py-2.25 text-12 font-extrabold';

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

  return <div className="flex-1 animate-tab-enter overflow-auto px-[max(30px,calc((100%-780px)/2))] pt-12 pb-17.5 max-md:px-4.5 max-md:pt-7.5 max-md:pb-15">
    {props.profileName && <p className="mt-0 mb-1.5 font-bold text-ink-accent [overflow-wrap:anywhere]">Olá, {props.profileName}!</p>}
    <div className="mb-7.5 flex items-center justify-between gap-4.5 max-md:flex-col max-md:items-start">
      <h1 className="my-2.5 font-heading text-[clamp(1.875rem,3vw,2.5rem)]/[1.2] font-extrabold tracking-[-.04em]">Assuntos</h1>
      {!props.formOpen && <button className={cx(primaryButton, 'flex items-center gap-2 whitespace-nowrap rounded-[10px] px-3.5 py-2.75 text-13 font-extrabold max-md:w-full max-md:justify-center')} type="button" onClick={props.onOpenForm}><Plus size={17}/> Novo assunto</button>}
    </div>
    {props.formOpen && <form className="rounded-[17px] border border-surface-strong bg-surface p-6 shadow-[0_9px_24px_#1d3d250b]" onDragOver={event => event.preventDefault()}
      onDrop={event => event.preventDefault()} onSubmit={event => { event.preventDefault(); props.onSubmit(); }}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 font-heading text-18 font-extrabold">{editing ? 'Editar assunto e materiais' : 'Novo assunto'}</h2>
        <button type="button" className={cx(secondaryButton, smallButton)} disabled={busy} onClick={props.onCancelForm}>Cancelar</button>
      </div>
      {editing && <>
        <label className={formLabel}>Nome do assunto<input className={formInput} value={props.newName} disabled={busy} onChange={event => props.onNameChange(event.target.value)} maxLength={80} required/></label>
        <label className={formLabel}>Objetivo (opcional)<input className={formInput} value={props.newGoal} disabled={busy} onChange={event => props.onGoalChange(event.target.value)} maxLength={200}/></label>
        <label className={formLabel}>Como você se avalia hoje?
          <select className={cx(formInput, "font-normal")} value={props.newLevel} disabled={busy} onChange={event => props.onLevelChange(event.target.value as StudySubject['level'])}>
            <option>Iniciante</option><option>Intermediário</option><option>Avançado</option>
          </select>
        </label>
      </>}
      <div className="mt-5.75 border-t border-surface-strong pt-5">
        <h3 className="mt-0 mb-1.25 font-heading text-15 font-extrabold">{editing ? 'Materiais para estudar' : 'Anexe seu material de estudo'}</h3>
        {!editing && <p className="my-3 text-12 leading-[1.55] text-ink-muted">O título será criado automaticamente a partir do conteúdo do arquivo.</p>}
        <FileDropzone accept=".pdf,.docx,.pptx,.txt,.md" reading={props.readingFile} disabled={props.savingSubject} onAddFiles={props.onAddFiles}/>
        {props.draftSources.map(source => <div className="my-1.75 flex items-center gap-2.5 rounded-[8px] bg-surface-muted px-2.5 py-2.25 text-12 text-ink" key={source.id}>
          <span className="flex-1 [overflow-wrap:anywhere]">{source.kind === 'file' ? 'Arquivo' : 'Link'} · {source.name}</span>
          <button type="button" className="border-0 bg-transparent text-ink-muted" aria-label={`Remover ${source.name}`} disabled={busy} onClick={() => props.onRemoveSource(source.id)}><X size={16}/></button>
        </div>)}
        {(editing || hasAttachment || props.draftSources.some(source => source.kind === 'link')) && <>
          <div className="my-3 flex items-center gap-2">
            <input className="min-w-0 flex-1 rounded-[9px] border border-surface-strong px-2.75 py-2.5" aria-label="Link do material" type="url" placeholder="https://..." value={props.linkInput} disabled={busy}
              onChange={event => props.onLinkChange(event.target.value)}
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); props.onAddLink(); } }}/>
            <button type="button" className={cx(secondaryButton, smallButton, 'whitespace-nowrap')} disabled={busy} onClick={props.onAddLink}>Adicionar link</button>
          </div>
          <small className="text-12 leading-[1.55] text-ink-muted">Links ficam como referências complementares.</small>
        </>}
        {props.sourceError && <p className={cx(errorText, 'my-3')} role="alert">{props.sourceError}</p>}
      </div>
      <button className={cx(primaryButton, 'mt-4.5 flex items-center gap-2 rounded-[9px] px-3.75 py-2.75')} type="submit" disabled={busy || (!editing && !hasAttachment)}>
        <Plus size={17} aria-hidden="true"/> {props.savingSubject ? editing ? 'Salvando…' : 'Criando assunto…' : editing ? 'Salvar alterações' : 'Criar assunto'}
      </button>
    </form>}
    {props.storageError && <p className={errorText} role="alert">{props.storageError}</p>}
    {props.subjects.length === 0 && !props.formOpen && <div className="rounded-[16px] border border-dashed border-surface-strong bg-surface px-5 py-9.5 text-center text-ink-muted">
      <BookOpen size={24} className="mx-auto mb-2.5"/>
      <strong className="block font-heading text-16 font-extrabold text-ink">Nenhum assunto ainda</strong>
      <p className="mt-2 mb-0 text-13 leading-normal">Crie um assunto e adicione o material que você quer estudar.</p>
    </div>}
    {props.subjects.length > 0 && <section ref={studyList} className="mt-8" aria-label="Seus assuntos">{sortedSubjects.map(subject => <div key={subject.id} className="my-2.5 flex w-full items-center gap-3.5 rounded-[13px] border border-surface-strong bg-surface p-3.75 text-left text-ink hover:border-ink-muted max-md:flex-wrap">
      <span className="grid h-9.5 w-9.5 flex-none place-items-center rounded-[10px] bg-surface-muted text-ink-muted"><BookOpen size={20}/></span>
      <span className="min-w-0 flex-1 max-md:basis-[calc(100%-55px)]">
        <strong className="block truncate">{subject.name}</strong>
        <small className="mt-1 block truncate text-12 text-ink-muted">{subject.sources.length} {subject.sources.length === 1 ? 'material' : 'materiais'}{props.preparingQuiz[subject.id] === 'preparing' ? ' · preparando questões' : props.preparingQuiz[subject.id] === 'ready' ? ' · questões prontas' : props.preparingQuiz[subject.id] === 'error' ? ' · questões pendentes' : ''}</small>
      </span>
      <button type="button" className={cx(secondaryButton, smallButton, 'max-md:ml-auto')} onClick={() => props.onEdit(subject)}>Materiais</button>
      <button type="button" className="grid flex-none place-items-center rounded-[9px] border-0 bg-danger-surface p-2.25 text-danger-ink" aria-label={`Apagar ${subject.name}`} onClick={() => props.onDelete(subject)}><Trash2 size={16}/></button>
      <button type="button" className={cx(primaryButton, smallButton)} onClick={() => props.onContinue(subject, props.lastStudyDestination?.subjectId === subject.id ? props.lastStudyDestination.tab : undefined)}>Continuar</button>
    </div>)}</section>}
  </div>;
}
