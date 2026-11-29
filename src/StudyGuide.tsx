import { reducedMotion } from './appearance';
import StudySkeleton from './StudySkeleton';
import { agentRequest } from './localAgentOptions';
import { useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import ReactMarkdown, { type Components } from 'react-markdown';
import { readGuideSections, type GuideSection } from './guideSections';
import { BookOpenText, FileText, LoaderCircle, Paperclip, Sparkles } from 'lucide-react';
import { selectGuideSource, type StudySubject } from './studySubjects';

/** Apresenta o guia salvo ou coordena sua geração sob demanda para o arquivo selecionado. */
type CliConfig = { program: string; args: string };
type Props = {
  config: CliConfig;
  isTauri: boolean;
  subject: StudySubject;
  enabled: boolean;
  sectionTarget: GuideSection | null;
  onGuide: (guide: StudySubject['guide']) => void;
  onAttempt: (sourceId: string) => void;
  onActivity: () => void;
  onMaterials: () => void;
};

// Guias antigos continuam disponíveis até a geração da versão didática terminar.
const DIDACTIC_GUIDE_VERSION = 2;

export default function StudyGuide({ config, isTauri, subject, enabled, sectionTarget, onGuide, onAttempt, onActivity, onMaterials }: Props) {
  const source = selectGuideSource(subject.sources);
  const guide = subject.guide && subject.guide.sourceId === source?.id ? subject.guide.text : '';
  const canUpgradeGuide = guide && subject.guide?.version !== DIDACTIC_GUIDE_VERSION;
  const sectionHeading = useRef<HTMLHeadingElement>(null);
  const attempted = useRef<string | null>(null);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);

  async function generate() {
    if (!source || generating) return;
    if (!isTauri) { setError('Abra o ACAMP pelo aplicativo Tauri para gerar o guia.'); return; }
    onAttempt(source.id);
    setError(''); setGenerating(true);
    try {
      const result = await invoke<string>('generate_study_guide', {
        ...agentRequest(config), fileName: source.name, content: source.text,
      });
      if (!result.trim()) throw new Error('O agente terminou sem devolver um guia. Tente novamente.');
      onGuide({ sourceId: source.id, text: result, version: DIDACTIC_GUIDE_VERSION });
    } catch (cause) { setError(String(cause)); }
    finally { setGenerating(false); onActivity(); }
  }

  useEffect(() => {
    if (enabled && source && !guide && subject.guideAttemptedSourceId !== source.id && attempted.current !== source.id) {
      attempted.current = source.id;
      void generate();
    }
  }, [enabled, source?.id, guide, subject.guideAttemptedSourceId]);

  useEffect(() => {
    if (!enabled || !sectionTarget) return;
    const heading = sectionHeading.current;
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
  }, [enabled, guide, sectionTarget]);

  const guideHeadings = useMemo<Components>(() => {
    if (!sectionTarget || !readGuideSections(guide).some(section =>
      section.line === sectionTarget.line && section.title === sectionTarget.title)) return {};
    const renderHeading = (Tag: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'): Components[typeof Tag] =>
      ({ node, children, ...props }) => {
        const highlighted = node?.position?.start.line === sectionTarget.line;
        return <Tag {...props} ref={highlighted ? sectionHeading : undefined}
          tabIndex={highlighted ? -1 : undefined} className={highlighted ? 'guide-linked-heading' : undefined}>{children}</Tag>;
      };
    return {
      h2: renderHeading('h2'), h3: renderHeading('h3'), h4: renderHeading('h4'),
      h5: renderHeading('h5'), h6: renderHeading('h6'),
    };
  }, [guide, sectionTarget]);

  return <div className="guide-page">
    <div className="guide-heading"><div><h1>Guia de estudo</h1><p>Material explicado para estudar {subject.name}.</p></div><div className="guide-heading-icon"><BookOpenText size={26}/></div></div>
    {!source ? <div className="guide-setup"><div className="guide-step-title">Nenhum arquivo neste assunto</div><p className="guide-explainer">Adicione um PDF, DOCX, PPTX, TXT ou MD aos materiais do assunto para gerar o guia. Links, por enquanto, são apenas referências.</p><button className="generate-button" onClick={onMaterials}><FileText size={18}/> Abrir materiais do assunto</button></div> : <>
      {!guide && <div className="guide-setup"><div className="guide-step-title">Material do assunto</div><div className="selected-file"><div className="file-glyph"><FileText size={22}/></div><div><strong>{source.name}</strong><span>{source.text.length.toLocaleString('pt-BR')} caracteres extraídos</span></div></div><p className="guide-explainer guide-source-note">O ACAMP organiza o conteúdo do arquivo e separa sugestões adicionais da IA. Depois de pronto, o guia fica salvo e é reutilizado.</p>{generating ? null : <button className="generate-button" onClick={() => { attempted.current = source.id; void generate(); }}><Sparkles size={18}/> {subject.guideAttemptedSourceId === source.id ? 'Recuperar ou tentar novamente' : 'Gerar guia'}</button>}{error && <div className="guide-error" role="alert">{error}</div>}</div>}
      {!guide && generating && <StudySkeleton kind="reading" label="Preparando o guia de estudo…"/>}
      {guide && <section className="guide-result"><div className="guide-result-bar"><div><span><Paperclip size={15}/> {source.name}</span></div>{canUpgradeGuide && <button type="button" disabled={generating} onClick={() => void generate()}>
        {generating ? <LoaderCircle className="spin" size={15}/> : <Sparkles size={15}/>}
        {generating ? 'Atualizando guia…' : 'Atualizar para o guia didático'}
      </button>}</div>{error && <div className="guide-error" role="alert">{error}</div>}<article className="guide-markdown"><ReactMarkdown components={guideHeadings}>{guide}</ReactMarkdown></article></section>}
    </>}
  </div>;
}
