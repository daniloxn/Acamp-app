import { useSidebarIndicator } from './useSidebarIndicator';
import AppearanceSettings, { WelcomeProfile } from './AppearanceSettings';
import { applyAppearance, loadAppearance, saveAppearance, type Appearance } from './appearance';
import { agentRequest } from './localAgentOptions';
import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { BookOpen, BookOpenCheck, BookOpenText, Brain, CalendarDays, ChevronDown, ClipboardList, House, Layers2, PanelLeftClose, PanelLeftOpen, Settings2 } from 'lucide-react';
import AppDialogs from './AppDialogs';
import CliQuota from './CliQuota';
import Flashcards from './Flashcards';
import FloatingStudyChat from './FloatingStudyChat';
import { loadCliConfig, saveCliConfig } from './cliConfig';
import type { StudyCliConfig } from './conversation';
import SmartStudy from './SmartStudy';
import StudyConversation from './StudyConversation';
import StudyGuide from './StudyGuide';
import type { GuideSection } from './guideSections';
import StudyTest from './StudyTest';
import SubjectDashboard from './SubjectDashboard';
import StudyToday from './StudyToday';
import TopicStudy from './TopicStudy';
import { loadStudyDestination, saveStudyDestination, studyTabTitles, type StudyTab } from './studyNavigation';
import type { StudySubject } from './studySubjects';
import { useStudyConversation } from './useStudyConversation';
import { useStudySubjects } from './useStudySubjects';

// Detecta a ponte nativa uma vez para configurar os recursos dependentes do Tauri.
const isTauriRuntime = '__TAURI_INTERNALS__' in window;
const studyTabs = [
  { id: 'today', icon: CalendarDays },
  { id: 'guide', icon: BookOpenText },
  { id: 'topics', icon: BookOpenCheck },
  { id: 'smart', icon: Brain },
  { id: 'flashcards', icon: Layers2 },
  { id: 'test', icon: ClipboardList },
] as const;
const SIDEBAR_STORAGE_KEY = 'acamp-sidebar-collapsed';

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
  }

  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [guideSectionTarget, setGuideSectionTarget] = useState<GuideSection | null>(null);
  const [activeTab, setActiveTab] = useState<StudyTab>('guide');
  const [lastStudyDestination, setLastStudyDestination] = useState(loadStudyDestination);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(loadSidebarPreference);
  const [isFloatingChatOpen, setIsFloatingChatOpen] = useState(false);
  const [cliConfig, setCliConfig] = useState<StudyCliConfig>(loadCliConfig);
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

  function openCliSettings() {
    setDraftCliConfig(cliConfig);
    setIsSettingsDialogOpen(true);
  }

  function saveCliSettings() {
    const normalizedConfig = {
      program: draftCliConfig.program.trim() || 'auto',
      args: draftCliConfig.args.trim(),
      model: draftCliConfig.model?.trim() || undefined,
      effort: draftCliConfig.effort || undefined,
    };
    saveCliConfig(normalizedConfig);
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

  /** Seleciona a matéria e a aba de destino, limpando rascunhos de navegação. */
  function openSubject(studySubject: StudySubject, tab: StudyTab = 'guide') {
    subjectManager.resetSubjectDraft();
    setActiveSubjectId(studySubject.id);
    setIsFloatingChatOpen(false);
    selectStudyTab(studySubject.id, tab);
    conversation.setDraftMessage('');
  }

  function submitSubjectDraft() {
    const createdSubject = subjectManager.saveSubjectDraft();
    if (createdSubject) {
      openSubject(createdSubject);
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

  const homeTab = <button type="button" className={`side-item home-tab ${!activeSubject ? 'selected' : ''}`}
    aria-current={!activeSubject ? 'page' : undefined} onClick={showSubjectDashboard}>
    <House size={17} aria-hidden="true"/> <span>Início</span>
  </button>;

  const studyTabButtons = studyTabs.map(({ id, icon: Icon }) => <button key={id} type="button"
    className={`side-item ${activeTab === id ? 'selected' : ''}`}
    aria-current={activeTab === id ? 'page' : undefined} aria-label={studyTabTitles[id]}
    title={studyTabTitles[id]} onClick={() => { if (activeSubject) selectStudyTab(activeSubject.id, id); }}>
    <Icon size={17} aria-hidden="true"/> <span className="sidebar-action-label">{studyTabTitles[id]}</span>
  </button>);

  const studyConversation = activeSubject ? <StudyConversation
        subject={activeSubject} messages={conversation.conversationMessages} inputText={conversation.draftMessage}
        open={isFloatingChatOpen} waitingForReply={conversation.isWaitingForReply} canSend={conversation.canSend} streamingReply={conversation.streamingReply} cliProgressSteps={conversation.cliProgressSteps}
        onInputChange={conversation.setDraftMessage} onSend={conversation.sendMessage}
        onSubjectUpdate={changes => subjectManager.updateSubject(activeSubject.id, changes)}
        onSwitchSubject={showSubjectDashboard}
      /> : null;

  return <div className="app-shell">
    <aside ref={sidebar} className={`sidebar ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
      <div className="sidebar-indicator" aria-hidden="true"/>
      <div className="sidebar-heading">
        <button type="button" className="brand" aria-label="ACAMP, início" title="Início"
          aria-current={sidebarCollapsed && !activeSubject ? 'page' : undefined} onClick={showSubjectDashboard}>
          <span className="brand-mark"><BookOpen size={21} strokeWidth={2.3} aria-hidden="true"/></span>
          <span className="brand-name">acamp<span className="brand-dot">.</span></span>
        </button>
        <button type="button" className="sidebar-toggle" aria-label={sidebarToggleLabel} title={sidebarToggleLabel}
          aria-expanded={!sidebarCollapsed} onClick={toggleSidebar}>
          <SidebarToggleIcon size={18} aria-hidden="true"/>
        </button>
      </div>
      {homeTab}
      {activeSubject && <>
        <div className="side-label">ASSUNTO ATUAL</div>
        <div className="side-subject">{activeSubject.name}</div>
      </>}
      {activeSubject && studyTabButtons}
      <div className="sidebar-bottom">
        <div className="sidebar-quota">
          <CliQuota program={cliConfig.program} args={cliConfig.args} ready={cliStatus === 'ready'} refreshKey={quotaRefreshKey}/>
        </div>
        <button type="button" className="settings-link" aria-label="Configurações" title="Configurações" onClick={() => setAppearanceOpen(true)}>
          <Settings2 size={17} aria-hidden="true"/> <span className="sidebar-action-label">Configurações</span>
        </button>
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><button type="button" className="mobile-brand" aria-label="ACAMP, início" onClick={showSubjectDashboard}>acamp<span>.</span></button><div className="header-title">{screenTitle} <ChevronDown size={15}/></div><button className={`status ${cliStatus}`} onClick={openCliSettings}><span className="status-dot"/>{cliStatusLabel}</button><button type="button" className="mobile-preferences icon-button" aria-label="Configurações" onClick={() => setAppearanceOpen(true)}><Settings2 size={19}/></button></header>
      {activeSubject && <nav className="mobile-study-tabs" aria-label="Abas do assunto">{homeTab}{studyTabButtons}</nav>}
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
        onEdit={beginSubjectEdit}
        onDelete={studySubject => { subjectManager.setSubjectPendingDeletion(studySubject); subjectManager.setDeleteError(''); }}
        lastStudyDestination={lastStudyDestination}
        onContinue={openSubject}
      />}
      <div className="guide-tab-shell study-tab-enter" hidden={!activeSubject || activeTab !== 'today'}>{activeSubject && <StudyToday
        key={`today-${activeSubject.id}`} subject={activeSubject}
        onOpenFlashcards={() => selectStudyTab(activeSubject.id, 'flashcards')}
        onRate={subjectManager.rateSubjectFlashcard}
        onAnswer={(item, correct) => subjectManager.recordSessionAnswer(item.subjectId, item.topic, correct, item.deadline, item.index)}
      />}</div>
      <div className="guide-tab-shell study-tab-enter" hidden={!activeSubject || activeTab !== 'topics'}>{activeSubject && <TopicStudy
        key={`topics-${activeSubject.id}`} subject={activeSubject} config={cliConfig} isTauri={isTauriRuntime}
        onSave={study => subjectManager.saveTopicStudy(activeSubject.id, study)}
        onMaterials={() => beginSubjectEdit(activeSubject)} onActivity={refreshQuota}
      />}</div>
      <div className="guide-tab-shell study-tab-enter" hidden={!activeSubject || activeTab !== 'guide'}>{activeSubject && <StudyGuide
        key={activeSubject.id} subject={activeSubject} enabled={activeTab === 'guide'} sectionTarget={guideSectionTarget} config={cliConfig} isTauri={isTauriRuntime}
        onGuide={guide => subjectManager.updateSubject(activeSubject.id, { guide })}
        onAttempt={sourceId => subjectManager.updateSubject(activeSubject.id, { guideAttemptedSourceId: sourceId })}
        onActivity={refreshQuota} onMaterials={() => beginSubjectEdit(activeSubject)}
      />}</div>
      {activeSubject && activeTab === 'smart' && <SmartStudy
        key={`smart-${activeSubject.id}`} subject={activeSubject} config={cliConfig} isTauri={isTauriRuntime}
        onMaterials={() => beginSubjectEdit(activeSubject)} onActivity={refreshQuota}
      />}
      <div className="flashcards-tab-shell study-tab-enter" hidden={!activeSubject || activeTab !== 'flashcards'}>{activeSubject && <Flashcards
        key={`flashcards-${activeSubject.id}`} subject={activeSubject} config={cliConfig} isTauri={isTauriRuntime}
        onDeck={flashcardDeck => subjectManager.updateSubject(activeSubject.id, { flashcardDeck })}
        onRate={(cardId, rating, reviewTime) => subjectManager.rateSubjectFlashcard(activeSubject.id, cardId, rating, reviewTime)}
        onMaterials={() => beginSubjectEdit(activeSubject)} onActivity={refreshQuota}
      />}</div>
      <div className="study-test-shell study-tab-enter" hidden={!activeSubject || activeTab !== 'test'}>{activeSubject && <StudyTest
        key={`test-${activeSubject.id}`} subject={activeSubject} config={cliConfig} isTauri={isTauriRuntime}
        onAttempt={testAttempt => subjectManager.saveTestAttempt(activeSubject.id, testAttempt)}
        onOpenFeedback={(deadline, index, feedback) => subjectManager.saveOpenFeedback(activeSubject.id, deadline, index, feedback)}
        onReviewGuide={section => selectStudyTab(activeSubject.id, 'guide', section)}
        onAddReviewCard={content => subjectManager.addTestReviewCard(activeSubject.id, content)}
        onMaterials={() => beginSubjectEdit(activeSubject)} onActivity={refreshQuota}
      />}</div>
      {activeSubject && <FloatingStudyChat
        key={`chat-${activeSubject.id}`} subjectName={activeSubject.name} open={isFloatingChatOpen}
        waiting={conversation.isWaitingForReply} onOpenChange={setIsFloatingChatOpen}
      >{studyConversation}</FloatingStudyChat>}
    </main>
    {!appearance.welcomed && <WelcomeProfile onFinish={name => updateAppearance({ ...appearance, name, welcomed: true })}/>}
    {appearanceOpen && <AppearanceSettings preferences={appearance} onChange={updateAppearance}
      storageError={appearanceStorageError} onClose={() => setAppearanceOpen(false)}
      onAgent={() => { setAppearanceOpen(false); openCliSettings(); }}/>}
    <AppDialogs
      deletingSubject={subjectManager.subjectPendingDeletion} deleting={subjectManager.isDeletingSubject}
      deleteError={subjectManager.deleteError} settingsOpen={isSettingsDialogOpen} draftConfig={draftCliConfig} agentConnectionError={agentConnectionError}
      onCloseDelete={() => subjectManager.setSubjectPendingDeletion(null)}
      onDeleteSubject={subjectManager.deleteSelectedSubject} onDraftConfigChange={setDraftCliConfig}
      onCloseSettings={() => setIsSettingsDialogOpen(false)} onSaveSettings={saveCliSettings}
    />
  </div>;
}
