import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Volume2, VolumeOff, LoaderCircle } from 'lucide-react';

const buttonClass = 'inline-flex items-center gap-1.5 rounded-[8px] border border-surface-strong bg-surface-muted px-2.5 py-1.75 text-12 font-bold text-ink-muted hover:text-ink transition-colors disabled:opacity-50';

export default function TtsButton({ text, label = 'Ouvir' }: { text: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [available, setAvailable] = useState<boolean | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    invoke<boolean>('tts_available').then(setAvailable).catch(() => setAvailable(false));
  }, []);

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      audioRef.current?.pause();
    };
  }, []);

  const [error, setError] = useState('');

  if (available === false || !text.trim()) return null;

  async function speak() {
    if (state === 'playing') {
      audioRef.current?.pause();
      setState('idle');
      return;
    }
    setState('loading');
    setError('');
    try {
      const wavBytes = await invoke<number[]>('tts_speak', { text });
      const blob = new Blob([new Uint8Array(wavBytes)], { type: 'audio/wav' });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      const audio = new Audio(urlRef.current);
      audioRef.current = audio;
      audio.onended = () => setState('idle');
      audio.onerror = () => { setState('idle'); setError('Erro ao reproduzir áudio.'); };
      await audio.play();
      setState('playing');
    } catch (cause) {
      setState('idle');
      setError(String(cause));
    }
  }

  const Icon = state === 'loading' ? LoaderCircle : state === 'playing' ? VolumeOff : Volume2;

  return <span className="inline-flex items-center gap-2">
    <button type="button" className={buttonClass} disabled={state === 'loading' || available === null} onClick={() => void speak()}>
      <Icon size={15} className={state === 'loading' ? 'spin' : undefined} aria-hidden="true"/>
      {state === 'playing' ? 'Parar' : state === 'loading' ? 'Gerando…' : label}
    </button>
    {error && <span className="text-11 text-danger-ink">{error}</span>}
  </span>;
}
