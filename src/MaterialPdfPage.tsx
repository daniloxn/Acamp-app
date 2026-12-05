import { useEffect, useRef, useState } from 'react';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

type Props = { file: File; pageNumber: number; onPageCount: (count: number) => void };

/** Renderiza uma página do PDF original no WebView, sem depender do leitor PDF do sistema. */
export default function MaterialPdfPage({ file, pageNumber, onPageCount }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(720);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(entries => setWidth(Math.max(280, Math.floor(entries[0].contentRect.width - 32))));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let cancelRender: (() => void) | undefined;
    let destroyDocument: (() => Promise<void>) | undefined;
    async function renderPage() {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        const loading = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
        destroyDocument = () => loading.destroy();
        const pdf = await loading.promise;
        if (cancelled) return;
        onPageCount(pdf.numPages);
        const page = await pdf.getPage(Math.min(pageNumber, pdf.numPages));
        if (cancelled || !canvas.current) return;
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(2, width / base.width) });
        const context = canvas.current.getContext('2d');
        if (!context) throw new Error('Canvas indisponível.');
        canvas.current.width = Math.floor(viewport.width);
        canvas.current.height = Math.floor(viewport.height);
        const task = page.render({ canvasContext: context, viewport });
        cancelRender = () => task.cancel();
        await task.promise;
        if (!cancelled) setError('');
      } catch (failure) {
        if (!cancelled && !(failure instanceof Error && failure.name === 'RenderingCancelledException')) setError(`Não foi possível abrir esta página: ${String(failure)}`);
      }
    }
    void renderPage();
    return () => { cancelled = true; cancelRender?.(); void destroyDocument?.(); };
  }, [file, pageNumber, width, onPageCount]);

  return <div ref={container} className="flex min-h-0 justify-center overflow-auto p-4">
    {error ? <p role="alert" className="text-13 text-danger">{error}</p> : <canvas ref={canvas} className="h-fit max-w-full bg-white shadow-lg" aria-label={`Página ${pageNumber} do PDF`}/>}
  </div>;
}
