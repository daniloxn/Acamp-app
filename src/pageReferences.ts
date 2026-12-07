const PAGE_REF = /\b((?:p[áa]ginas?|p[áa]g\.?|p\.)\s*(\d+)|(?:slides?)\s+(\d+))/gi;

/** Adiciona links internos do visualizador às referências de página no Markdown. */
export function linkPageReferences(markdown: string): string {
  return markdown.split(/(^```[\s\S]*?^```)/gm).map((segment, index) => {
    if (index % 2 === 1) return segment;
    return segment.replace(PAGE_REF, (match, _g1, pPage, sPage) => {
      const page = pPage || sPage;
      return `[${match}](acamp:viewer:${page})`;
    });
  }).join('');
}

/** Extrai o número de página de um link interno do visualizador. */
export function parseViewerLink(href: string): number | null {
  const match = href.match(/^acamp:viewer:(\d+)$/);
  return match ? Number(match[1]) : null;
}
