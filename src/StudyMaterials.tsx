import { useEffect, useState } from 'react';
import { ArrowDownToLine, ChevronLeft, ChevronRight, ExternalLink, FileText, Pencil } from 'lucide-react';
import ReactMarkdown, { type Components } from 'react-markdown';
import { invoke } from '@tauri-apps/api/core';
import MaterialPdfPage from './MaterialPdfPage';
import { loadMaterialOriginal } from './materialOriginals';
import { selectSubjectGuideSource, type StudySubject, type SubjectSource } from './studySubjects';

type Props = { subject: StudySubject; onManage: () => void; onGuideSourceChange: (sourceId: string) => void };

function sourceExtension(source: SubjectSource): string {
  return source.name.split('.').at(-1)?.toLowerCase() ?? '';
}

/** Mostra a versão legível do texto antigo quando o arquivo original não foi preservado. */
function extractedText(text: string): string {
  return text.replace(/^\[(?:Página|Slide|Parágrafo|Linha) \d+\]\s*/gm, '');
}

/** Consulta, lê e exporta anexos da matéria; arquivos antigos continuam acessíveis pelo texto extraído. */
export default function StudyMaterials({ subject, onManage, onGuideSourceChange }: Props) {
  const [selectedId, setSelectedId] = useState(subject.sources[0]?.id ?? '');
  const [original, setOriginal] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [showExtracted, setShowExtracted] = useState(false);
  const selected = subject.sources.find(source => source.id === selectedId) ?? subject.sources[0];

  useEffect(() => {
    if (!selected || selected.kind !== 'file') { setOriginal(null); return; }
    let cancelled = false;
    setLoading(true);
    setError('');
    setOriginal(null);
    setPage(1);
    setPageCount(1);
    setShowExtracted(false);
    loadMaterialOriginal(subject.id, selected.id)
      .then(file => { if (!cancelled) setOriginal(file ?? null); })
      .catch(failure => { if (!cancelled) setError(`Não foi possível carregar o anexo: ${String(failure)}`); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [subject.id, selected?.id, selected?.kind]);

  function saveOriginal() {
    if (!original) return;
    const objectUrl = URL.createObjectURL(original);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = original.name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  }

  const extension = selected ? sourceExtension(selected) : '';
  const rawText = original && ['txt', 'md'].includes(extension) ? null : selected?.text ?? '';

  return <section className="flex min-h-0 min-w-0 flex-1 flex-col p-5 md:p-8" aria-label="Materiais de estudo">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="font-heading text-24 font-extrabold text-ink">Materiais</h1><p className="text-13 text-ink-muted">Consulte os anexos deste assunto.</p></div>
      <button type="button" onClick={onManage} className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-13 font-bold text-white"><Pencil size={15}/> Gerenciar materiais</button>
    </div>
    {subject.sources.length === 0 ? <div className="rounded-xl border border-surface-strong bg-surface p-6 text-ink-muted">Nenhum material cadastrado. Use “Gerenciar materiais” para adicionar arquivos ou links.</div> :
      <div className="flex min-h-0 flex-1 flex-col gap-4 md:flex-row">
        <nav className="flex max-h-44 shrink-0 flex-col gap-1 overflow-y-auto rounded-xl border border-surface-strong bg-surface p-2 md:max-h-none md:w-56" aria-label="Anexos">
          {subject.sources.map(source => <button key={source.id} type="button" onClick={() => setSelectedId(source.id)} aria-current={selected?.id === source.id ? 'page' : undefined}
            className="flex items-start gap-2 rounded-lg px-3 py-2 text-left text-13 text-ink hover:bg-surface-muted aria-[current=page]:bg-accent aria-[current=page]:text-white">
            <FileText size={16} className="mt-0.5 shrink-0"/><span className="break-all">{source.name}</span>
          </button>)}
        </nav>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col rounded-xl border border-surface-strong bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-strong px-4 py-3">
            <strong className="break-all text-14 text-ink">{selected?.name}</strong>
            <div className="flex flex-wrap items-center gap-2">
              {selected?.kind === 'link' && selected.url && <a href={selected.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-12 text-accent"><ExternalLink size={14}/> Abrir link</a>}
              {selected?.kind === 'file' && <button type="button" disabled={selectSubjectGuideSource(subject)?.id === selected.id} onClick={() => onGuideSourceChange(selected.id)} className="rounded-lg px-2 py-1 text-12 text-accent hover:bg-surface-muted disabled:text-ink-muted">{selectSubjectGuideSource(subject)?.id === selected.id ? 'Fonte do guia' : 'Usar no guia'}</button>}
              {original && <button type="button" onClick={saveOriginal} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-12 text-accent hover:bg-surface-muted"><ArrowDownToLine size={14}/> Salvar original</button>}
              {original && !['txt', 'md'].includes(extension) && <button type="button" onClick={() => setShowExtracted(previous => !previous)} className="rounded-lg px-2 py-1 text-12 text-accent hover:bg-surface-muted">{showExtracted ? 'Ver documento' : 'Ver texto extraído'}</button>}
            </div>
          </div>
          {original && extension === 'pdf' && !showExtracted && <div className="flex items-center justify-center gap-3 border-b border-surface-strong py-2 text-12 text-ink">
            <button type="button" aria-label="Página anterior" disabled={page <= 1} onClick={() => setPage(previous => previous - 1)} className="disabled:opacity-30"><ChevronLeft size={18}/></button>
            <span>Página {page} de {pageCount}</span>
            <button type="button" aria-label="Próxima página" disabled={page >= pageCount} onClick={() => setPage(previous => previous + 1)} className="disabled:opacity-30"><ChevronRight size={18}/></button>
          </div>}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading && <p className="p-5 text-13 text-ink-muted">Carregando anexo...</p>}
            {error && <p role="alert" className="p-5 text-13 text-red-600">{error}</p>}
            {!loading && !error && selected?.kind === 'link' && <p className="p-5 text-13 text-ink-muted">Este endereço pode ser aberto no navegador. O conteúdo da página ainda não é importado para o ACAMP.</p>}
            {!loading && !error && selected?.kind === 'file' && original && extension === 'pdf' && !showExtracted && <MaterialPdfPage file={original} pageNumber={page} onPageCount={setPageCount}/>}
            {!loading && !error && selected?.kind === 'file' && original && extension === 'md' && !showExtracted && <MarkdownOriginal file={original}/>}
            {!loading && !error && selected?.kind === 'file' && original && extension === 'txt' && !showExtracted && <PlainOriginal file={original}/>}
            {!loading && !error && selected?.kind === 'file' && original && ['docx', 'pptx'].includes(extension) && !showExtracted && <OfficePreview file={original} extension={extension as 'docx' | 'pptx'} extracted={rawText ?? ''}/>}
            {!loading && !error && selected?.kind === 'file' && (showExtracted || !original) && <div className="p-5">
              {!original && <p className="mb-4 rounded-lg bg-surface-muted p-3 text-12 text-ink-muted">O original deste anexo antigo não está salvo. Reanexe o arquivo em “Gerenciar materiais” para habilitar a prévia.</p>}
              <pre className="whitespace-pre-wrap break-words font-sans text-14 leading-7 text-ink">{rawText ? extractedText(rawText) : ''}</pre>
            </div>}
          </div>
        </div>
      </div>}
  </section>;
}

function PlainOriginal({ file }: { file: File }) {
  const [text, setText] = useState('');
  useEffect(() => { let active = true; void file.text().then(content => { if (active) setText(content); }); return () => { active = false; }; }, [file]);
  return <pre className="whitespace-pre-wrap break-words p-5 font-mono text-13 leading-6 text-ink">{text}</pre>;
}

function MarkdownOriginal({ file }: { file: File }) {
  const [text, setText] = useState('');
  const [sourceMode, setSourceMode] = useState(false);
  useEffect(() => { let active = true; void file.text().then(content => { if (active) setText(content); }); return () => { active = false; }; }, [file]);
  return <div className="p-5"><button type="button" onClick={() => setSourceMode(previous => !previous)} className="mb-4 rounded-lg border border-surface-strong px-3 py-1 text-12 text-accent">{sourceMode ? 'Ver formatado' : 'Ver fonte'}</button>
    {sourceMode ? <pre className="whitespace-pre-wrap break-words text-13 text-ink">{text}</pre> : <div className="guide-markdown max-w-none text-ink"><ReactMarkdown skipHtml components={safeMarkdownComponents}>{text}</ReactMarkdown></div>}
  </div>;
}

// O anexo é conteúdo local não confiável; links e imagens ficam como texto e não fazem requisições.
const safeMarkdownComponents: Components = {
  a: ({ children, href }) => <span>{children}{href ? ` (${href})` : ''}</span>,
  img: ({ alt }) => <span>{alt ? `[Imagem: ${alt}]` : '[Imagem]'}</span>,
};

function SlideText({ text }: { text: string }) {
  const slides = [...text.matchAll(/\[Slide (\d+)\]\n([\s\S]*?)(?=\[Slide \d+\]|$)/g)];
  if (!slides.length) return <pre className="whitespace-pre-wrap break-words font-sans text-14 text-ink">{text}</pre>;
  return <div className="space-y-4">{slides.map((slide, index) => <article key={`${slide[1]}-${index}`} className="rounded-xl border border-surface-strong bg-surface-muted p-5">
    <h2 className="mb-3 text-12 font-bold uppercase tracking-wider text-ink-muted">Slide {slide[1]}</h2>
    <p className="whitespace-pre-wrap break-words text-15 leading-7 text-ink">{slide[2].trim()}</p>
  </article>)}</div>;
}

const allowedDocxTags = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 'b', 'i', 'u', 's', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'br', 'blockquote', 'sup', 'sub']);

/** Converte a marcação do DOCX em HTML sem atributos, URLs, scripts ou recursos externos. */
function safeDocxHtml(markup: string): string {
  const parsed = new DOMParser().parseFromString(markup, 'text/html');
  function copy(node: Node, target: Node) {
    if (node.nodeType === Node.TEXT_NODE) { target.appendChild(document.createTextNode(node.textContent ?? '')); return; }
    if (!(node instanceof Element) || ['script', 'style', 'iframe', 'object', 'embed', 'svg'].includes(node.localName)) return;
    const safe = allowedDocxTags.has(node.localName) ? document.createElement(node.localName) : target;
    if (safe !== target) target.appendChild(safe);
    node.childNodes.forEach(child => copy(child, safe));
  }
  const container = document.createElement('div');
  parsed.body.childNodes.forEach(node => copy(node, container));
  return container.innerHTML;
}

function DocxOriginal({ file }: { file: File }) {
  const [markup, setMarkup] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    import('mammoth/mammoth.browser').then(({ default: mammoth }) => file.arrayBuffer().then(buffer => mammoth.convertToHtml({ arrayBuffer: buffer })))
      .then(result => { if (active) { setMarkup(safeDocxHtml(result.value)); setError(''); } })
      .catch(failure => { if (active) setError(`Não foi possível mostrar o DOCX: ${String(failure)}`); });
    return () => { active = false; };
  }, [file]);
  if (error) return <p role="alert" className="p-5 text-13 text-red-600">{error}</p>;
  const documentHtml = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>body{font:15px/1.65 system-ui,sans-serif;color:#222;max-width:850px;margin:32px auto;padding:0 24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:6px}img{max-width:100%}</style>${markup}`;
  return <iframe title={`Prévia de ${file.name}`} sandbox="" srcDoc={documentHtml} className="h-full min-h-[480px] w-full border-0 bg-white"/>;
}

function fileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const officePreviewCache = new WeakMap<File, Promise<File>>();

function convertedOfficeFile(file: File, extension: 'docx' | 'pptx'): Promise<File> {
  const cached = officePreviewCache.get(file);
  if (cached) return cached;
  const conversion = fileBase64(file).then(data => invoke<string>('convert_office_preview', { data, extension }))
    .then(encoded => {
      const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
      return new File([bytes], `${file.name}.pdf`, { type: 'application/pdf' });
    });
  officePreviewCache.set(file, conversion);
  return conversion;
}

/** Usa Office/LibreOffice no desktop; mantém leitura textual quando o conversor faltar. */
function OfficePreview({ file, extension, extracted }: { file: File; extension: 'docx' | 'pptx'; extracted: string }) {
  const [pdf, setPdf] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState('__TAURI_INTERNALS__' in window);
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(1);
  useEffect(() => {
    if (!('__TAURI_INTERNALS__' in window)) return;
    let active = true;
    convertedOfficeFile(file, extension)
      .then(converted => { if (active) setPdf(converted); })
      .catch(failure => { if (active) setError(String(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [file, extension, retry]);
  if (loading) return <p className="p-5 text-13 text-ink-muted">Preparando prévia formatada...</p>;
  if (pdf) return <div className="flex min-h-0 flex-col">
    <div className="flex items-center justify-center gap-3 border-b border-surface-strong py-2 text-12 text-ink">
      <button type="button" aria-label="Página anterior" disabled={page <= 1} onClick={() => setPage(previous => previous - 1)} className="disabled:opacity-30"><ChevronLeft size={18}/></button>
      <span>Página {page} de {count}</span>
      <button type="button" aria-label="Próxima página" disabled={page >= count} onClick={() => setPage(previous => previous + 1)} className="disabled:opacity-30"><ChevronRight size={18}/></button>
    </div>
    <MaterialPdfPage file={pdf} pageNumber={page} onPageCount={setCount}/>
  </div>;
  return <div className="p-5">{error && <div role="status" className="mb-4 rounded-lg bg-surface-muted p-3 text-12 text-ink-muted">Prévia formatada indisponível: {error} <button type="button" className="ml-2 font-bold text-accent underline" onClick={() => { officePreviewCache.delete(file); setError(''); setLoading(true); setRetry(previous => previous + 1); }}>Tentar carregar prévia</button></div>}
    {extension === 'docx' ? <DocxOriginal file={file}/> : <SlideText text={extracted}/>}
  </div>;
}
