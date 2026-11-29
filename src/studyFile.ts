import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { extractStudyPdfFigure, maxStudyPdfFigures, type StudyPdfFigure } from './studyPdfFigures';

/** Extrai texto identificável dos formatos aceitos, preservando referências de página/slide/linha. */
export type StudySource = { name: string; text: string; pages?: number; figures?: StudyPdfFigure[]; kind: 'PDF' | 'DOCX' | 'PPTX' | 'Texto' };
const MAX_BYTES = 15 * 1024 * 1024;
const MAX_TEXT = 60000;
const MAX_SLIDES = 150;

function slideNumberFromPath(path: string): number {
  const match = path.match(/slide(\d+)\.xml$/i);
  return match ? Number(match[1]) : 0;
}

function isInsideFallbackNode(node: Element): boolean {
  let current = node.parentElement;
  while (current) {
    if (current.localName === 'Fallback') return true;
    current = current.parentElement;
  }
  return false;
}

/** Extrai parágrafos de texto do XML de um slide OOXML sem duplicar conteúdo de fallback. */
export function extractPptxSlideText(slideXml: string): string {
  const xmlDocument = new DOMParser().parseFromString(slideXml, 'application/xml');
  if (xmlDocument.getElementsByTagName('parsererror').length > 0) return '';
  const paragraphs = Array.from(xmlDocument.getElementsByTagNameNS('*', 'p'));
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    if (isInsideFallbackNode(paragraph)) continue;
    const parts: string[] = [];
    for (const element of Array.from(paragraph.getElementsByTagNameNS('*', '*'))) {
      if (isInsideFallbackNode(element)) continue;
      if (element.localName === 't' && element.textContent) parts.push(element.textContent);
      else if (element.localName === 'tab') parts.push(' ');
      else if (element.localName === 'br') parts.push('\n');
    }
    const line = parts.join('').replace(/[ \t]+/g, ' ').trim();
    if (line) lines.push(line);
  }
  return lines.join('\n');
}

async function readPptxFile(file: File): Promise<{ text: string; slides: number }> {
  const { default: JSZip } = await import('jszip');
  const archive = await JSZip.loadAsync(await file.arrayBuffer());
  const slidePaths = Object.keys(archive.files)
    .filter(path => /^ppt\/slides\/slide\d+\.xml$/i.test(path))
    .sort((leftPath, rightPath) => slideNumberFromPath(leftPath) - slideNumberFromPath(rightPath));
  if (slidePaths.length === 0) {
    throw new Error('Não encontrei slides legíveis neste arquivo PPTX.');
  }
  if (slidePaths.length > MAX_SLIDES) {
    throw new Error(`A apresentação tem mais de ${MAX_SLIDES} slides. Divida o material em partes menores.`);
  }

  let text = '';
  for (const slidePath of slidePaths) {
    const slideXml = await archive.files[slidePath].async('text');
    const slideText = extractPptxSlideText(slideXml);
    if (!slideText) continue;
    text += `[Slide ${slideNumberFromPath(slidePath)}]\n${slideText}\n\n`;
    if (text.length > MAX_TEXT) {
      throw new Error('O texto extraído ultrapassa 60 mil caracteres. Divida o material em partes menores.');
    }
  }
  return { text, slides: slidePaths.length };
}

/** Valida tamanho e formato antes de extrair texto para os recursos de estudo. */
export async function readStudyFile(file: File, includeFigures = false): Promise<StudySource> {
  if (file.size > MAX_BYTES) throw new Error('O arquivo ultrapassa 15 MB. Escolha um arquivo menor.');
  const extension = file.name.split('.').pop()?.toLowerCase();
  let text = '';
  let pages: number | undefined;
  const figures: StudyPdfFigure[] = [];
  let kind: StudySource['kind'];

  if (extension === 'pdf') {
    kind = 'PDF';
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const loading = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
    try {
      const pdf = await loading.promise;
      pages = pdf.numPages;
      if (pages > 80) throw new Error('O PDF tem mais de 80 páginas. Divida o material em partes menores.');
      for (let pageNumber = 1; pageNumber <= pages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        const lines = content.items.map(item => 'str' in item ? item.str : '').filter(Boolean);
        text += `[Página ${pageNumber}]\n${lines.join(' ')}\n\n`;
        if (text.length > MAX_TEXT) throw new Error('O texto extraído ultrapassa 60 mil caracteres. Divida o material em partes menores.');
        if (includeFigures && figures.length < maxStudyPdfFigures) {
          // Falhas de renderização de uma figura não impedem a leitura do texto da página.
          const figure = await extractStudyPdfFigure(page, pdfjs.OPS).catch(() => undefined);
          if (figure) figures.push(figure);
        }
        page.cleanup();
      }
    } finally {
      await loading.destroy();
    }
  } else if (extension === 'docx') {
    kind = 'DOCX';
    const { default: mammoth } = await import('mammoth/mammoth.browser');
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    text = result.value.split(/\n\s*\n/).map((paragraph, index) => `[Parágrafo ${index + 1}] ${paragraph.trim()}`).join('\n\n');
  } else if (extension === 'pptx') {
    kind = 'PPTX';
    const extracted = await readPptxFile(file);
    text = extracted.text;
    pages = extracted.slides;
  } else if (extension === 'txt' || extension === 'md') {
    kind = 'Texto';
    text = (await file.text()).split(/\r?\n/).map((line, index) => `[Linha ${index + 1}] ${line}`).join('\n');
  } else {
    throw new Error('Formato não aceito. Use PDF, DOCX, PPTX, TXT ou MD.');
  }

  if (!text.trim() || text.replace(/\[(?:Página|Parágrafo|Slide|Linha) \d+\]/g, '').trim().length < 30) {
    throw new Error('Não encontrei texto suficiente no arquivo. PDFs digitalizados ou slides apenas com imagens precisam de OCR antes de gerar o guia.');
  }
  if (text.length > MAX_TEXT) throw new Error('O texto extraído ultrapassa 60 mil caracteres. Divida o material em partes menores.');
  return { name: file.name, text, pages, kind, figures };
}
