import { useSidebarIndicator } from './useSidebarIndicator';
import AppearanceSettings, { WelcomeProfile } from './AppearanceSettings';
import { applyAppearance, loadAppearance, saveAppearance, type Appearance } from './appearance';
import { agentRequest } from './localAgentOptions';
import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { BookOpen, BookOpenCheck, BookOpenText, Brain, ChevronDown, ClipboardList, FileText, House, Layers2, PanelLeftClose, PanelLeftOpen, Settings2 } from 'lucide-react';
import AppDialogs from './AppDialogs';
import { cx } from './components/ui/classes';
import UpdateNotice from './UpdateNotice';
import WhatsNew from './WhatsNew';
import CliQuota from './CliQuota';
import Flashcards from './Flashcards';
import FloatingStudyChat from './FloatingStudyChat';
import { loadCliConfig, saveCliConfig } from './cliConfig';
import type { StudyCliConfig } from './conversation';
import SmartStudy from './SmartStudy';
import StudyConversation from './StudyConversation';
import StudyGuide from './StudyGuide';
import StudyMaterials from './StudyMaterials';
import type { GuideSection } from './guideSections';
import StudyTest from './StudyTest';
import SubjectDashboard from './SubjectDashboard';
import TopicStudy from './TopicStudy';
import { loadStudyDestination, saveStudyDestination, studyTabTitles, type StudyTab } from './studyNavigation';
import type { StudySubject } from './studySubjects';
import { useStudyConversation } from './useStudyConversation';
import { useStudySubjects } from './useStudySubjects';

// Detecta a ponte nativa uma vez para configurar os recursos dependentes do Tauri.
const isTauriRuntime = '__TAURI_INTERNALS__' in window;
const studyTabs = [
  { id: 'guide', icon: BookOpenText },
  { id: 'topics', icon: BookOpenCheck },
  { id: 'smart', icon: Brain },
  { id: 'flashcards', icon: Layers2 },
  { id: 'test', icon: ClipboardList },
  { id: 'materials', icon: FileText },
] as const;
const SIDEBAR_STORAGE_KEY = 'acamp-sidebar-collapsed';
// Rótulos da barra lateral encolhem com largura e opacidade para acompanhar a animação da barra.
function sidebarRevealClass(collapsed: boolean) {
  return cx('block overflow-hidden whitespace-nowrap [transition:opacity_var(--motion-fast)_ease,max-width_var(--motion-panel)_var(--motion-ease)]',
    collapsed ? 'max-w-0 opacity-0' : 'max-w-[170px] opacity-100');
}

function loadSidebarPreference() {
  try { return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'; }
  catch { return false; }
}

type AgentConnection = { name: string; persistent: boolean };

type CliStatus = 'checking' | 'ready' | 'missing' | 'browser';

/** Compõe a navegação principal e conecta cada funcionalidade aos seus hooks. */
export default function App() {
  const [appearance, setAppearance] = useState(loadAppearance);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [appearanceStorageError, setAppearanceStorageError] = useState(false);

  function updateAppearance(nextAppearance: Appearance) {
    applyAppearance(nextAppearance);
    setAppearance(nextAppearance);
    setAppearanceStorageError(!saveAppearance(nextAppearance));
    if (nextAppearance.mascot !== appearance.mascot) {
      setCliConfig(current => ({ ...current, mascot: nextAppearance.mascot }));
    }
  }

  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [guideSectionTarget, setGuideSectionTarget] = useState<GuideSection | null>(null);
  const [activeTab, setActiveTab] = useState<StudyTab>('guide');
  const [lastStudyDestination, setLastStudyDestination] = useState(loadStudyDestination);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(loadSidebarPreference);
  const [isFloatingChatOpen, setIsFloatingChatOpen] = useState(false);
  const [materialsPageTarget, setMaterialsPageTarget] = useState<{ sourceId?: string; page: number } | null>(null);
  const [cliConfig, setCliConfig] = useState<StudyCliConfig>(() => ({ ...loadCliConfig(), mascot: loadAppearance().mascot }));
  const [cliSessionId, setCliSessionId] = useState(() => crypto.randomUUID());
  const currentCliSessionId = useRef(cliSessionId);
  const [connectedSubjectId, setConnectedSubjectId] = useState<string | null>(null);
  const [isPersistentSession, setIsPersistentSession] = useState(true);
  const [draftCliConfig, setDraftCliConfig] = useState(cliConfig);
  const [cliStatus, setCliStatus] = useState<CliStatus>('checking');
  const [activeCliName, setActiveCliName] = useState('');
  const [agentConnectionError, setAgentConnectionError] = useState('');
  const [quotaRefreshKey, setQuotaRefreshKey] = useState(0);
  const [isSettingsDialogOpen, setIsSettingsDialogOpen] = useState(false);

  const subjectManager = useStudySubjects(cliConfig, refreshQuota);
  const activeSubject = subjectManager.subjects.find(studySubject => studySubject.id === activeSubjectId);
  const sidebar = useSidebarIndicator(activeSubject ? `${activeSubject.id}:${activeTab}` : 'home', sidebarCollapsed);
  const conversation = useStudyConversation({
    activeSubject,
    cliConfig,
    sessionId: cliSessionId,
    isPersistentSession,
    isTauriRuntime,
    agentReady: !isTauriRuntime || (cliStatus === 'ready' && connectedSubjectId === activeSubjectId),
    onSubjectUpdate: subjectManager.updateSubject,
    onMessageAppend: subjectManager.appendSubjectMessage,
    onClearConversation: subjectId => subjectManager.updateSubject(subjectId, { messages: [], conversationSummary: undefined }),
    onRestartCliSession: restartCliSession,
    onAiActivity: refreshQuota,
  });

  useEffect(() => {
    if (!isTauriRuntime) {
      setCliStatus('browser');
      return;
    }
    const sessionId = crypto.randomUUID();
    currentCliSessionId.current = sessionId;
    setCliSessionId(sessionId);
    setCliStatus('checking');
    setIsPersistentSession(false);
    setAgentConnectionError('');
    invoke<AgentConnection>('start_cli_session', { ...agentRequest(cliConfig), sessionId, subjectId: activeSubjectId })
      .then(connection => {
        if (currentCliSessionId.current !== sessionId) return;
        setIsPersistentSession(connection.persistent);
        setConnectedSubjectId(activeSubjectId);
        setActiveCliName(connection.name.split(/[\\/]/).at(-1)?.replace(/\.(cmd|exe)$/i, '') || connection.name);
        setCliStatus('ready');
      })
      .catch(error => {
        if (currentCliSessionId.current !== sessionId) return;
        setActiveCliName('');
        setAgentConnectionError(String(error));
        setCliStatus('missing');
      });
    return () => { void invoke('stop_cli_session', { sessionId: currentCliSessionId.current }).catch(() => undefined); };
  }, [cliConfig, activeSubjectId]);

  /** Abre uma nova conversa no processo persistente sem alterar a configuração do CLI. */
  async function restartCliSession(expectedSessionId: string) {
    if (!isTauriRuntime || !isPersistentSession || currentCliSessionId.current !== expectedSessionId) return;
    const nextSessionId = crypto.randomUUID();
    currentCliSessionId.current = nextSessionId;
    setCliSessionId(nextSessionId);
    setCliStatus('checking');
    setActiveCliName('');
    try {
      const connection = await invoke<AgentConnection>('start_cli_session', {
        ...agentRequest(cliConfig),
        sessionId: nextSessionId,
        subjectId: activeSubjectId,
      });
      if (currentCliSessionId.current !== nextSessionId) return;
      setIsPersistentSession(connection.persistent);
      setConnectedSubjectId(activeSubjectId);
      setActiveCliName(connection.name.split(/[\\/]/).at(-1)?.replace(/\.(cmd|exe)$/i, '') || connection.name);
      setCliStatus('ready');
    } catch (error) {
      if (currentCliSessionId.current === nextSessionId) {
        setAgentConnectionError(String(error));
        setCliStatus('missing');
      }
      throw error;
    }
  }

  /** Atualiza o painel compacto após operações que consomem o CLI. */
  function refreshQuota() {
    setQuotaRefreshKey(previousKey => previousKey + 1);
  }

  function openCliSettings(program?: string) {
    setDraftCliConfig(program === 'nvidia' ? { program, args: '' } : program === 'custom' ? { program: '', args: '' } : cliConfig);
    setIsSettingsDialogOpen(true);
  }

  /** A escolha rápida no chat alimenta a mesma configuração usada pelo restante do estudo. */
  function changeChatAgent(nextConfig: StudyCliConfig) {
    try {
      saveCliConfig(nextConfig);
      if (isTauriRuntime) {
        setCliStatus('checking');
        setConnectedSubjectId(null);
      }
      setCliConfig(nextConfig);
    } catch (error) {
      setAgentConnectionError(`Não foi possível salvar o agente: ${String(error)}`);
    }
  }

  function saveCliSettings() {
    const normalizedConfig = {
      program: draftCliConfig.program.trim() || 'auto',
      args: draftCliConfig.args.trim(),
      model: draftCliConfig.model?.trim() || undefined,
      effort: draftCliConfig.effort || undefined,
    };
    saveCliConfig(normalizedConfig);
    if (isTauriRuntime) {
      setCliStatus('checking');
      setConnectedSubjectId(null);
    }
    setCliConfig(normalizedConfig);
    setIsSettingsDialogOpen(false);
  }

  function selectStudyTab(subjectId: string, tab: StudyTab, sectionTarget: GuideSection | null = null) {
    const destination = { subjectId, tab };
    setGuideSectionTarget(sectionTarget);
    setActiveTab(tab);
    setLastStudyDestination(destination);
    saveStudyDestination(destination);
  }

  function openViewerPage(pageNumber: number, sourceId?: string) {
    if (!activeSubject) return;
    setMaterialsPageTarget({ sourceId, page: pageNumber });
    selectStudyTab(activeSubject.id, 'materials');
  }

  /** Seleciona a matéria e a aba de destino, limpando rascunhos de navegação. */
  function openSubject(studySubject: StudySubject, tab: StudyTab = 'guide') {
    subjectManager.resetSubjectDraft();
    setActiveSubjectId(studySubject.id);
    setIsFloatingChatOpen(false);
    selectStudyTab(studySubject.id, tab);
    conversation.setDraftMessage('');
  }

  async function submitSubjectDraft() {
    const wasEditing = !!subjectManager.editingSubjectId;
    const createdSubject = await subjectManager.saveSubjectDraft();
    if (createdSubject) {
      openSubject(createdSubject, wasEditing ? 'materials' : 'guide');
    }
  }

  function showSubjectDashboard() {
    setActiveSubjectId(null);
    setIsFloatingChatOpen(false);
    subjectManager.resetSubjectDraft();
    conversation.setDraftMessage('');
  }

  function beginSubjectEdit(studySubject: StudySubject) {
    showSubjectDashboard();
    subjectManager.editSubjectMaterials(studySubject);
  }

  const screenTitle = activeSubject
    ? studyTabTitles[activeTab]
    : 'Início';
  const cliStatusLabel = cliStatus === 'ready' ? isPersistentSession ? `${activeCliName} conectado` : activeCliName
    : cliStatus === 'checking' ? 'Verificando agente'
      : cliStatus === 'browser' ? 'Prévia no navegador' : 'Agente indisponível';

  function toggleSidebar() {
    const nextCollapsed = !sidebarCollapsed;
    setSidebarCollapsed(nextCollapsed);
    // A barra pode ser recolhida mesmo se o armazenamento local estiver indisponível.
    try { localStorage.setItem(SIDEBAR_STORAGE_KEY, String(nextCollapsed)); }
    catch { /* A preferência vale apenas na janela atual. */ }
  }

  const sidebarToggleLabel = sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral';
  const SidebarToggleIcon = sidebarCollapsed ? PanelLeftOpen : PanelLeftClose;

  /** Os mesmos destinos aparecem na barra lateral e nas abas do celular, com estilos próprios. */
  function navigationButtons(place: 'sidebar' | 'mobile') {
    const inSidebar = place === 'sidebar';
    const itemClass = cx(
      'flex w-full items-center border-0 bg-transparent text-left text-ink [&>svg]:flex-none',
      'hover:not-aria-[current=page]:rounded-[10px] hover:not-aria-[current=page]:bg-surface-muted',
      'aria-[current=page]:rounded-[10px] aria-[current=page]:bg-accent aria-[current=page]:font-bold aria-[current=page]:text-white aria-[current=page]:shadow-[inset_0_0_0_1px_var(--focus)]',
      inSidebar
        ? cx('relative py-3 text-14 transition-[margin,padding] duration-(--motion-panel) ease-acamp',
          'group-data-indicator-visible/sidebar:aria-[current=page]:bg-transparent group-data-indicator-visible/sidebar:aria-[current=page]:shadow-none',
          sidebarCollapsed ? 'justify-center gap-0 px-0' : 'gap-2.75 px-3.25')
        : 'flex-1 justify-center gap-2.75 px-1.25 py-2 text-center text-12 max-sm:min-h-9 max-xs:flex-col max-xs:gap-1 max-xs:leading-[1.15]',
    );
    const labelClass = inSidebar ? sidebarRevealClass(sidebarCollapsed) : undefined;
    const homeTab = <button type="button" data-sidebar-row
      className={cx(itemClass, inSidebar ? cx('mt-7', sidebarCollapsed && 'hidden') : 'max-sm:hidden')}
      aria-current={!activeSubject ? 'page' : undefined} onClick={showSubjectDashboard}>
      <House size={17} aria-hidden="true"/> <span>Início</span>
    </button>;
    const tabs = activeSubject && studyTabs.map(({ id, icon: Icon }) => <button key={id} type="button" data-sidebar-row
      className={itemClass}
      aria-current={activeTab === id ? 'page' : undefined} aria-label={studyTabTitles[id]}
      title={studyTabTitles[id]} onClick={() => selectStudyTab(activeSubject.id, id)}>
      <Icon size={17} aria-hidden="true"/> <span className={labelClass}>{studyTabTitles[id]}</span>
    </button>);
    return { homeTab, tabs };
  }

  const sidebarNavigation = navigationButtons('sidebar');
  const mobileNavigation = navigationButtons('mobile');

  const studyConversation = activeSubject ? <StudyConversation
        subject={activeSubject} messages={conversation.conversationMessages} inputText={conversation.draftMessage}
        open={isFloatingChatOpen} waitingForReply={conversation.isWaitingForReply} canSend={conversation.canSend} streamingReply={conversation.streamingReply} cliProgressSteps={conversation.cliProgressSteps}
        elapsedSeconds={conversation.elapsedSeconds}
        onInputChange={conversation.setDraftMessage} onSend={conversation.sendMessage}
        onSubjectUpdate={changes => subjectManager.updateSubject(activeSubject.id, changes)}
        onSwitchSubject={showSubjectDashboard}
        cliConfig={cliConfig} onAgentChange={changeChatAgent} onConfigureAgent={openCliSettings}
      /> : null;

  return <div className="flex h-screen min-h-[560px] animate-window-in">
    <aside ref={sidebar} className={cx(
      'group/sidebar relative flex flex-none flex-col border-r border-surface-strong bg-surface-muted pt-6.75 pb-4.25 transition-[width,padding] duration-(--motion-panel) ease-acamp max-md:hidden',
      sidebarCollapsed ? 'w-17 px-3' : 'w-65 px-4',
    )}>
      <div aria-hidden="true" className={cx(
        'pointer-events-none absolute top-0 hidden h-(--sidebar-indicator-height) rounded-[10px] bg-accent shadow-[inset_0_0_0_1px_var(--focus)] [transform:translateY(var(--sidebar-indicator-top))] transition-[transform,height,inset] duration-(--motion-panel) ease-acamp group-data-indicator-visible/sidebar:block',
        sidebarCollapsed ? 'inset-x-3' : 'inset-x-4',
      )}/>
      <div className={cx(
        'relative flex h-8.5 flex-none items-center justify-between transition-[margin,padding] duration-(--motion-panel) ease-acamp',
        sidebarCollapsed && 'mb-13.5 gap-2.5',
      )}>
        <button type="button" aria-label="ACAMP, início" title="Início"
          className={cx(
            'group/brand flex items-center rounded-[10px] border-0 bg-transparent font-heading text-25 font-extrabold tracking-[-.04em] text-ink',
            sidebarCollapsed ? 'w-full justify-center gap-0 p-0' : 'gap-2.5 px-3.25',
          )}
          aria-current={sidebarCollapsed && !activeSubject ? 'page' : undefined} onClick={showSubjectDashboard}>
          <span className="grid h-8.5 w-8.5 flex-none animate-[acamp-enter_260ms_var(--motion-ease)_both] place-items-center rounded-[10px] bg-accent text-white group-aria-[current=page]/brand:outline-2 group-aria-[current=page]/brand:outline-offset-2 group-aria-[current=page]/brand:outline-focus">
            <BookOpen size={21} strokeWidth={2.3} aria-hidden="true"/>
          </span>
          <span className={sidebarRevealClass(sidebarCollapsed)}>acamp<span className="text-ink-muted">.</span></span>
        </button>
        <button type="button" aria-label={sidebarToggleLabel} title={sidebarToggleLabel}
          className={cx(
            'absolute grid h-8.5 w-8.5 flex-none place-items-center rounded-[9px] border-0 bg-transparent p-0 text-ink transition-[top,right] duration-(--motion-panel) ease-acamp hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            sidebarCollapsed ? 'top-11 right-[calc(50%-17px)]' : 'top-0 right-0',
          )}
          aria-expanded={!sidebarCollapsed} onClick={toggleSidebar}>
          <SidebarToggleIcon size={18} aria-hidden="true"/>
        </button>
      </div>
      {sidebarNavigation.homeTab}
      {activeSubject && !sidebarCollapsed && <>
        <div className="mx-3.25 mt-8.75 mb-3.25 text-11 font-extrabold tracking-[.12em] text-ink-muted">ASSUNTO ATUAL</div>
        <div data-sidebar-row className="mx-3.25 mb-2.5 font-extrabold text-ink [overflow-wrap:anywhere]">{activeSubject.name}</div>
      </>}
      {sidebarNavigation.tabs}
      <div className="mt-auto">
        <div className={sidebarCollapsed ? 'hidden' : undefined}>
          <CliQuota program={cliConfig.program} args={cliConfig.args} ready={cliStatus === 'ready'} refreshKey={quotaRefreshKey}/>
        </div>
        <button type="button" aria-label="Configurações" title="Configurações" onClick={() => setAppearanceOpen(true)}
          className={cx(
            'mt-3.25 flex w-full border-0 bg-transparent py-3 text-left text-14 text-ink-muted transition-[margin,padding] duration-(--motion-panel) ease-acamp hover:text-ink [&>svg]:flex-none',
            sidebarCollapsed ? 'justify-center gap-0 px-0' : 'gap-2.75 px-3.25',
          )}>
          <Settings2 size={17} aria-hidden="true"/> <span className={sidebarRevealClass(sidebarCollapsed)}>Configurações</span>
        </button>
      </div>
    </aside>
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <header className="flex h-18 flex-none items-center justify-between border-b border-surface-strong px-8.5 max-md:h-15.5 max-md:px-4.25">
        <button type="button" className="hidden border-0 bg-transparent font-[Manrope] text-21 font-extrabold text-accent max-md:block" aria-label="ACAMP, início" onClick={showSubjectDashboard}>acamp<span className="text-ink-muted">.</span></button>
        <div className="flex items-center gap-2 text-15 font-bold max-md:hidden [&>svg]:text-ink-muted">{screenTitle} <ChevronDown size={15}/></div>
        <button className={cx(
          'flex items-center gap-2 rounded-[30px] border border-surface-strong bg-surface-muted px-3 py-2 text-12 font-bold max-md:px-2.25 max-md:py-1.75 max-md:text-11',
          cliStatus === 'ready' ? 'text-ink' : 'text-ink-muted',
        )} onClick={() => openCliSettings()}>
          <span className={cx('h-1.75 w-1.75 rounded-full', {
            ready: 'bg-[var(--surface-strong,#44a66a)]', missing: 'bg-warning-surface',
            checking: 'bg-[var(--surface-strong,#a6aaa2)]', browser: 'bg-[var(--surface-strong,#a6aaa2)]',
          }[cliStatus])}/>{cliStatusLabel}
        </button>
        <button type="button" className="hidden place-items-center self-center border-0 bg-transparent p-1.5 text-ink-muted max-md:grid" aria-label="Configurações" onClick={() => setAppearanceOpen(true)}><Settings2 size={19}/></button>
      </header>
      {activeSubject && <nav className="hidden flex-none gap-1.5 border-b border-surface-strong bg-surface-muted p-2 max-md:flex max-sm:grid max-sm:grid-cols-3" aria-label="Abas do assunto">{mobileNavigation.homeTab}{mobileNavigation.tabs}</nav>}
      {!activeSubject && <SubjectDashboard
        profileName={appearance.name.trim()} subjects={subjectManager.subjects}
        formOpen={subjectManager.isSubjectFormOpen}
        editingId={subjectManager.editingSubjectId}
        newName={subjectManager.subjectNameDraft}
        newGoal={subjectManager.subjectGoalDraft}
        newLevel={subjectManager.subjectLevelDraft}
        draftSources={subjectManager.sourceDrafts}
        linkInput={subjectManager.materialLinkDraft}
        sourceError={subjectManager.materialError}
        storageError={subjectManager.storageError}
        readingFile={subjectManager.isReadingFiles}
        savingSubject={subjectManager.isSavingSubject}
        preparingQuiz={subjectManager.quizPreparation}
        onOpenForm={() => { subjectManager.resetSubjectDraft(); subjectManager.setIsSubjectFormOpen(true); }}
        onSubmit={submitSubjectDraft}
        onCancelForm={subjectManager.resetSubjectDraft}
        onNameChange={subjectManager.setSubjectNameDraft}
        onGoalChange={subjectManager.setSubjectGoalDraft}
        onLevelChange={subjectManager.setSubjectLevelDraft}
        onAddFiles={subjectManager.addMaterialFiles}
        onLinkChange={subjectManager.setMaterialLinkDraft}
        onAddLink={subjectManager.addMaterialLink}
        onRemoveSource={sourceId => subjectManager.setSourceDrafts(currentSources => currentSources.filter(source => source.id !== sourceId))}
        onEdit={studySubject => openSubject(studySubject, 'materials')}
        onDelete={studySubject => { subjectManager.setSubjectPendingDeletion(studySubject); subjectManager.setDeleteError(''); }}
        lastStudyDestination={lastStudyDestination}
        onContinue={openSubject}
      />}
      <div className="flex min-h-0 flex-1 animate-tab-enter" hidden={!activeSubject || activeTab !== 'topics'}>{activeSubject && <TopicStudy
        key={`topics-${activeSubject.id}`} subject={activeSubject} config={cliConfig} isTauri={isTauriRuntime}
        onSave={study => subjectManager.saveTopicStudy(activeSubject.id, study)}
        onMaterials={() => selectStudyTab(activeSubject.id, 'materials')} onActivity={refreshQuota}
      />}</div>
      <div className="flex min-h-0 flex-1 animate-tab-enter" hidden={!activeSubject || activeTab !== 'guide'}>{activeSubject && <StudyGuide
        key={activeSubject.id} subject={activeSubject} enabled={activeTab === 'guide'} sectionTarget={guideSectionTarget} config={cliConfig} isTauri={isTauriRuntime}
        onGuide={guide => subjectManager.updateSubject(activeSubject.id, { guide })}
        onAttempt={sourceId => subjectManager.updateSubject(activeSubject.id, { guideAttemptedSourceId: sourceId })}
        onActivity={refreshQuota} onMaterials={() => selectStudyTab(activeSubject.id, 'materials')}
        onViewPage={openViewerPage}
      />}</div>
      {activeSubject && activeTab === 'smart' && <SmartStudy
        key={`smart-${activeSubject.id}`} subject={activeSubject} config={cliConfig} isTauri={isTauriRuntime}
        initialPreparation={subjectManager.quizPreparation[activeSubject.id]}
        onMaterials={() => selectStudyTab(activeSubject.id, 'materials')} onActivity={refreshQuota}
      />}
      <div className="flex min-h-0 flex-1 animate-tab-enter" hidden={!activeSubject || activeTab !== 'flashcards'}>{activeSubject && <Flashcards
        key={`flashcards-${activeSubject.id}`} subject={activeSubject} config={cliConfig} isTauri={isTauriRuntime}
        onDeck={flashcardDeck => subjectManager.updateSubject(activeSubject.id, { flashcardDeck })}
        onRate={(cardId, rating, reviewTime) => subjectManager.rateSubjectFlashcard(activeSubject.id, cardId, rating, reviewTime)}
        onMaterials={() => selectStudyTab(activeSubject.id, 'materials')} onActivity={refreshQuota}
      />}</div>
      <div className="flex min-h-0 flex-1 animate-tab-enter" hidden={!activeSubject || activeTab !== 'test'}>{activeSubject && <StudyTest
        key={`test-${activeSubject.id}`} subject={activeSubject} config={cliConfig} isTauri={isTauriRuntime}
        onAttempt={testAttempt => subjectManager.saveTestAttempt(activeSubject.id, testAttempt)}
        onOpenFeedback={(deadline, index, feedback) => subjectManager.saveOpenFeedback(activeSubject.id, deadline, index, feedback)}
        onReviewGuide={section => selectStudyTab(activeSubject.id, 'guide', section)}
        onAddReviewCard={content => subjectManager.addTestReviewCard(activeSubject.id, content)}
        onMaterials={() => selectStudyTab(activeSubject.id, 'materials')} onActivity={refreshQuota}
      />}</div>
      {activeSubject && activeTab === 'materials' && <StudyMaterials subject={activeSubject} onManage={() => beginSubjectEdit(activeSubject)} onGuideSourceChange={sourceId => subjectManager.updateSubject(activeSubject.id, { guideSourceId: sourceId })} pageTarget={materialsPageTarget} onPageTargetConsumed={() => setMaterialsPageTarget(null)}/>}
      {activeSubject && <FloatingStudyChat
        key={`chat-${activeSubject.id}`} subjectName={activeSubject.name} open={isFloatingChatOpen}
        waiting={conversation.isWaitingForReply} onOpenChange={setIsFloatingChatOpen}
      >{studyConversation}</FloatingStudyChat>}
    </main>
    {!appearance.welcomed && <WelcomeProfile onFinish={name => updateAppearance({ ...appearance, name, welcomed: true })}/>}
    {appearanceOpen && <AppearanceSettings preferences={appearance} onChange={updateAppearance}
      storageError={appearanceStorageError} onClose={() => setAppearanceOpen(false)}
      onAgent={() => { setAppearanceOpen(false); openCliSettings(); }}/>}
    <UpdateNotice/>
    <WhatsNew/>
    <AppDialogs
      deletingSubject={subjectManager.subjectPendingDeletion} deleting={subjectManager.isDeletingSubject}
      deleteError={subjectManager.deleteError} settingsOpen={isSettingsDialogOpen} draftConfig={draftCliConfig} agentConnectionError={agentConnectionError}
      onCloseDelete={() => subjectManager.setSubjectPendingDeletion(null)}
      onDeleteSubject={subjectManager.deleteSelectedSubject} onDraftConfigChange={setDraftCliConfig}
      onCloseSettings={() => setIsSettingsDialogOpen(false)} onSaveSettings={saveCliSettings}
    />
  </div>;
}
