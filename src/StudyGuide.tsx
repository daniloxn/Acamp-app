import { reducedMotion } from './appearance';
import StudySkeleton from './StudySkeleton';
import { agentRequest } from './localAgentOptions';
import { useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import ReactMarkdown, { defaultUrlTransform, type Components } from 'react-markdown';
import { readGuideSections, type GuideSection } from './guideSections';
import { linkPageReferences, parseViewerLink } from './pageReferences';
import { BookOpenText, FileText, LoaderCircle, Paperclip, Sparkles } from 'lucide-react';
import { selectSubjectGuideSource, type StudySubject } from './studySubjects';
import PageHeading from './components/ui/PageHeading';
import { alertBox, generateButton, guidePage } from './components/ui/classes';

const stepTitle = 'mb-4.25 flex items-baseline justify-between font-heading text-16 font-extrabold text-ink';
const explainer = 'mt-0 mb-5.5 max-w-175 text-14 leading-[1.65] text-ink-muted';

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
  onViewPage: (page: number, sourceId?: string) => void;
};

// Guias antigos continuam disponíveis até a geração da versão didática terminar.
const DIDACTIC_GUIDE_VERSION = 2;

export default function StudyGuide({ config, isTauri, subject, enabled, sectionTarget, onGuide, onAttempt, onActivity, onMaterials, onViewPage }: Props) {
  const source = selectSubjectGuideSource(subject);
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

  const guideComponents = useMemo<Components>(() => {
    const components: Components = {
      a: ({ href, children }) => {
        if (href) {
          const viewerPage = parseViewerLink(href);
          if (viewerPage !== null) {
            return <button type="button"
              className="inline cursor-pointer border-0 bg-transparent p-0 font-inherit text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
              onClick={() => onViewPage(viewerPage, source?.id)}>{children}</button>;
          }
        }
        return <span>{children}{href ? ` (${href})` : ''}</span>;
      },
    };
    if (sectionTarget && readGuideSections(guide).some(section =>
      section.line === sectionTarget.line && section.title === sectionTarget.title)) {
      const renderHeading = (Tag: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'): Components[typeof Tag] =>
        ({ node, children, ...props }) => {
          const highlighted = node?.position?.start.line === sectionTarget.line;
          return <Tag {...props} ref={highlighted ? sectionHeading : undefined}
            tabIndex={highlighted ? -1 : undefined} className={highlighted ? 'guide-linked-heading' : undefined}>{children}</Tag>;
        };
      components.h2 = renderHeading('h2');
      components.h3 = renderHeading('h3');
      components.h4 = renderHeading('h4');
      components.h5 = renderHeading('h5');
      components.h6 = renderHeading('h6');
    }
    return components;
  }, [guide, sectionTarget, onViewPage, source?.id]);

  return <div className={guidePage}>
    <PageHeading title="Guia de estudo" description={`Material explicado para estudar ${subject.name}.`} icon={<BookOpenText size={26}/>}/>
    {!source ? <div className="max-w-190">
      <div className={stepTitle}>Nenhum arquivo neste assunto</div>
      <p className={explainer}>Adicione um PDF, DOCX, PPTX, TXT ou MD aos materiais do assunto para gerar o guia. Links, por enquanto, são apenas referências.</p>
      <button className={generateButton} onClick={onMaterials}><FileText size={18}/> Abrir materiais do assunto</button>
    </div> : <>
      {!guide && <div className="max-w-190">
        <div className={stepTitle}>Material do assunto</div>
        <div className="flex items-center gap-3.5 rounded-[14px] border border-surface-strong bg-surface p-3.75">
          <div className="grid h-11 w-11 flex-none place-items-center rounded-[11px] bg-surface-muted text-ink-muted"><FileText size={22}/></div>
          <div className="min-w-0 flex-1"><strong className="block truncate text-14">{source.name}</strong><span className="mt-1 block text-12 text-ink-muted">{source.text.length.toLocaleString('pt-BR')} caracteres extraídos</span></div>
        </div>
        <p className={explainer}>O ACAMP organiza o conteúdo do arquivo e separa sugestões adicionais da IA. Depois de pronto, o guia fica salvo e é reutilizado.</p>
        {generating ? null : <button className={generateButton} onClick={() => { attempted.current = source.id; void generate(); }}><Sparkles size={18}/> {subject.guideAttemptedSourceId === source.id ? 'Recuperar ou tentar novamente' : 'Gerar guia'}</button>}
        {error && <div className={alertBox} role="alert">{error}</div>}
      </div>}
      {!guide && generating && <StudySkeleton kind="reading" label="Preparando o guia de estudo…"/>}
      {guide && <section className="max-w-212.5">
        <div className="mb-6.25 flex items-center justify-between gap-3.75 border-b border-surface-strong pb-5.75 max-md:flex-col max-md:items-start">
          <div><span className="flex max-w-112.5 items-center gap-1.5 overflow-hidden text-ellipsis whitespace-nowrap text-12 text-ink-muted"><Paperclip size={15}/> {source.name}</span></div>
          {canUpgradeGuide && <button type="button" className="flex flex-none items-center gap-1.75 rounded-[9px] border border-surface-strong bg-surface px-2.75 py-2.25 text-12 font-bold text-ink" disabled={generating} onClick={() => void generate()}>
            {generating ? <LoaderCircle className="spin" size={15}/> : <Sparkles size={15}/>}
            {generating ? 'Atualizando guia…' : 'Atualizar para o guia didático'}
          </button>}
        </div>
        {error && <div className={alertBox} role="alert">{error}</div>}
        <article className="guide-markdown"><ReactMarkdown components={guideComponents}
          urlTransform={url => url.startsWith('acamp:') ? url : defaultUrlTransform(url)}>{linkPageReferences(guide)}</ReactMarkdown></article>
      </section>}
    </>}
  </div>;
}
