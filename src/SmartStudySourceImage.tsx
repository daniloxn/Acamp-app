import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { SmartStudySourceFigure } from './smartStudyModel';

type FigureImage = { dataUrl: string; adapted: boolean };

/** Carrega a figura do histórico sem incluir o arquivo no estado da sessão ou no navegador. */
export default function SmartStudySourceImage({ subjectId, batchId, questionId, figure }: {
  subjectId: string;
  batchId: string;
  questionId: string;
  figure: SmartStudySourceFigure;
}) {
  const [image, setImage] = useState<FigureImage | null>(null);
  const [failed, setFailed] = useState(false);
  const [original, setOriginal] = useState(false);

  useEffect(() => {
    let current = true;
    invoke<FigureImage>('load_quiz_figure', { subjectId, batchId, questionId, original })
      .then(result => { if (current) setImage(result); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [subjectId, batchId, questionId, original]);

  if (failed) return <p className="smart-control-hint" role="status">Figura indisponível. Você pode responder pelo enunciado.</p>;
  if (!image) return <p className="smart-control-hint" role="status">Carregando figura…</p>;

  return <figure className="smart-diagram smart-source-figure">
    <img src={image.dataUrl} alt={figure.description} onError={() => {
      if (image.adapted) setOriginal(true);
      else setFailed(true);
    }}/>
    <figcaption>
      {image.adapted ? 'Ilustração adaptada por IA' : 'Figura do PDF'} · Página {figure.page}
      {(image.adapted || original) && <button type="button" className="secondary"
        onClick={() => setOriginal(image.adapted)}>
        {image.adapted ? 'Ver figura original' : 'Ver versão adaptada'}
      </button>}
    </figcaption>
  </figure>;
}
