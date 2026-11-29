import type { PDFPageProxy } from 'pdfjs-dist';

export type StudyPdfFigure = { page: number; jpeg: string };
export const maxStudyPdfFigures = 10;

type Bounds = { left: number; top: number; right: number; bottom: number };
type PdfOperators = typeof import('pdfjs-dist').OPS;

function transformedBounds(matrix: DOMMatrixReadOnly, minX: number, minY: number, maxX: number, maxY: number): Bounds {
  const corners = [[minX, minY], [minX, maxY], [maxX, minY], [maxX, maxY]]
    .map(([x, y]) => matrix.transformPoint({ x, y }));
  return {
    left: Math.min(...corners.map(point => point.x)), top: Math.min(...corners.map(point => point.y)),
    right: Math.max(...corners.map(point => point.x)), bottom: Math.max(...corners.map(point => point.y)),
  };
}

function area(bounds: Bounds) {
  return Math.max(0, bounds.right - bounds.left) * Math.max(0, bounds.bottom - bounds.top);
}

/** Seleciona uma região visual da página, incluindo desenhos vetoriais feitos de vários traços. */
async function findFigureBounds(page: PDFPageProxy, operators: PdfOperators, viewport: ReturnType<PDFPageProxy['getViewport']>) {
  const { fnArray, argsArray } = await page.getOperatorList();
  let matrix = new DOMMatrix(viewport.transform);
  const stack: DOMMatrix[] = [];
  const images: Bounds[] = [];
  const paths: Bounds[] = [];
  const pageArea = viewport.width * viewport.height;

  for (const [index, operator] of fnArray.entries()) {
    const args = argsArray[index];
    switch (operator) {
      case operators.save:
      case operators.paintFormXObjectBegin:
        stack.push(matrix);
        if (operator === operators.paintFormXObjectBegin && args?.[0]) matrix = matrix.multiply(new DOMMatrix(args[0]));
        break;
      case operators.restore:
      case operators.paintFormXObjectEnd:
        matrix = stack.pop() ?? matrix;
        break;
      case operators.transform:
        matrix = matrix.multiply(new DOMMatrix(args));
        break;
      case operators.paintImageXObject:
      case operators.paintInlineImageXObject:
        images.push(transformedBounds(matrix, 0, 0, 1, 1));
        break;
      case operators.constructPath: {
        const box: number[] | undefined = args?.[2];
        if (box?.length === 4 && box.every(Number.isFinite)) {
          const bounds = transformedBounds(matrix, box[0], box[1], box[2], box[3]);
          if (area(bounds) >= 4 && area(bounds) < pageArea * 0.8) paths.push(bounds);
        }
        break;
      }
    }
  }

  const largestImage = images.sort((left, right) => area(right) - area(left))[0];
  if (largestImage && area(largestImage) >= pageArea * 0.025) return largestImage;
  if (paths.length < 3) return undefined;
  const combined = paths.reduce((union, bounds) => ({
    left: Math.min(union.left, bounds.left), top: Math.min(union.top, bounds.top),
    right: Math.max(union.right, bounds.right), bottom: Math.max(union.bottom, bounds.bottom),
  }));
  return area(combined) >= pageArea * 0.045 && area(combined) < pageArea * 0.85 ? combined : undefined;
}

/** Renderiza só o recorte escolhido e limita as dimensões antes de transportar o JPEG ao Tauri. */
export async function extractStudyPdfFigure(page: PDFPageProxy, operators: PdfOperators): Promise<StudyPdfFigure | undefined> {
  const viewport = page.getViewport({ scale: 1 });
  const bounds = await findFigureBounds(page, operators, viewport);
  if (!bounds) return undefined;
  const left = Math.max(0, bounds.left - 8);
  const top = Math.max(0, bounds.top - 8);
  const width = Math.min(viewport.width, bounds.right + 8) - left;
  const height = Math.min(viewport.height, bounds.bottom + 8) - top;
  if (width < 46 || height < 36) return undefined;

  const scale = Math.min(2, 1100 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const canvasContext = canvas.getContext('2d', { alpha: false });
  if (!canvasContext) return undefined;
  try {
    await page.render({
      canvasContext,
      viewport: page.getViewport({ scale }),
      transform: [1, 0, 0, 1, -left * scale, -top * scale],
      background: '#ffffff',
    }).promise;
    const jpeg = canvas.toDataURL('image/jpeg', 0.83).split(',', 2)[1];
    return jpeg && jpeg.length <= 1_600_000 ? { page: page.pageNumber, jpeg } : undefined;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
