import { useEffect, useRef, useState, type DragEvent } from 'react';

type Props = {
  accept: string;
  reading: boolean;
  disabled?: boolean;
  onAddFiles: (files: FileList | null) => void;
};

const ACCEPTED_FORMAT_LABELS = ['PDF', 'DOCX', 'PPTX', 'TXT', 'MD'];

/** Área de arrastar e soltar arquivos com pasta animada para entrada de materiais. */
export default function FileDropzone({ accept, reading, disabled, onAddFiles }: Props) {
  const locked = reading || disabled;
  const [isDragOver, setIsDragOver] = useState(false);
  const [isDropping, setIsDropping] = useState(false);
  const dragDepthRef = useRef(0);
  const dropTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (dropTimerRef.current !== null) window.clearTimeout(dropTimerRef.current);
  }, []);

  function hasFilePayload(event: DragEvent<HTMLLabelElement>): boolean {
    return Array.from(event.dataTransfer?.types ?? []).includes('Files');
  }

  function handleDragEnter(event: DragEvent<HTMLLabelElement>) {
    if (locked || !hasFilePayload(event)) return;
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragOver(true);
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    if (locked || !hasFilePayload(event)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  }

  function handleDragLeave(event: DragEvent<HTMLLabelElement>) {
    if (!hasFilePayload(event)) return;
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragOver(false);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    if (locked) return;
    const droppedFiles = event.dataTransfer?.files;
    if (!droppedFiles?.length) return;
    setIsDropping(true);
    if (dropTimerRef.current !== null) window.clearTimeout(dropTimerRef.current);
    dropTimerRef.current = window.setTimeout(() => setIsDropping(false), 680);
    onAddFiles(droppedFiles);
  }

  // A cena da pasta reage a estas classes em src/tailwind.css (@layer components).
  const stateClass = [
    'file-dropzone',
    isDragOver ? 'is-drag-over' : '',
    isDropping ? 'is-dropping' : '',
    reading ? 'is-reading' : '',
  ].filter(Boolean).join(' ');

  const titleText = reading
    ? 'Lendo arquivos...'
    : isDragOver
      ? 'Solte os arquivos para adicionar à pasta'
      : 'Arraste e solte seus arquivos aqui';

  return (
    <label
      className={stateClass}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        className="pointer-events-none absolute h-px w-px opacity-0"
        type="file"
        accept={accept}
        multiple
        disabled={locked}
        onChange={event => {
          onAddFiles(event.target.files);
          event.target.value = '';
        }}
      />
      <div className="pointer-events-none relative mb-1 h-18.5 w-24" aria-hidden="true">
        <span className="dropzone-glow" />
        <svg className="absolute bottom-0 left-0 z-1 h-17 w-24" viewBox="0 0 96 68" fill="none">
          <path
            d="M8 15C8 10.5817 11.5817 7 16 7H35.4C37.94 7 40.32 8.21 41.82 10.26L44.6 14H80C84.4183 14 88 17.5817 88 22V56C88 60.4183 84.4183 64 80 64H16C11.5817 64 8 60.4183 8 56V15Z"
            className="folder-back-shape"
          />
        </svg>
        <div className="absolute inset-0 z-2">
          <span className="dropzone-file dropzone-file-left">
            <i />
            <i />
          </span>
          <span className="dropzone-file dropzone-file-center">
            <i />
            <i />
            <i />
          </span>
          <span className="dropzone-file dropzone-file-right">
            <i />
            <i />
          </span>
        </div>
        <svg className="dropzone-folder-front absolute bottom-0 left-0 z-3 h-13 w-24" viewBox="0 0 96 52" fill="none">
          <path
            d="M6 12C6 7.58172 9.58172 4 14 4H82C86.4183 4 90 7.58172 90 12L86.4 42.2C85.88 46.64 82.12 50 77.65 50H18.35C13.88 50 10.12 46.64 9.6 42.2L6 12Z"
            className="folder-front-shape"
          />
          <path d="M22 14H74" className="folder-front-highlight" />
        </svg>
      </div>
      <span className="pointer-events-none font-heading text-14 font-extrabold text-ink">{titleText}</span>
      <span className="pointer-events-none text-12 text-ink-muted">
        {reading ? 'Extraindo texto para o estudo...' : 'ou clique para escolher arquivos do computador'}
      </span>
      <span className="pointer-events-none mt-1.5 flex flex-wrap justify-center gap-1.5" aria-hidden="true">
        {ACCEPTED_FORMAT_LABELS.map(format => (
          <span key={format} className="rounded-full border border-surface-strong bg-surface px-2 py-0.75 text-11 font-extrabold tracking-[.04em] text-ink-accent">{format}</span>
        ))}
      </span>
    </label>
  );
}
