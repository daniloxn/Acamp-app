import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent } from 'react';
import { ArrowUp, BrainCircuit, Check, Mic, MicOff, Sparkles } from 'lucide-react';
import type { StudyCliConfig } from '../../conversation';
import { localAgentEfforts, localAgentOptions } from '../../localAgentOptions';
import ChatAgentMenu from './ChatAgentMenu';
import './ai-mascot-input.css';

export type RobotEmotion = 'reading' | 'thinking';

type SpeechResult = {
  length: number;
  [index: number]: { [index: number]: { transcript: string } };
};

type SpeechEvent = { results: SpeechResult };

type SpeechRecognitionInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

type AiMascotInputProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  canSubmit: boolean;
  isProcessing?: boolean;
  cliConfig: StudyCliConfig;
  onAgentChange: (config: StudyCliConfig) => void;
  onConfigureAgent: (program?: string) => void;
  placeholder?: string;
  showWelcome?: boolean;
  title?: string;
  subtitle?: string;
};

export function RobotMascot({ emotion, textLength = 0, isListening = false }: {
  emotion: RobotEmotion;
  textLength?: number;
  isListening?: boolean;
}) {
  const [blinking, setBlinking] = useState(false);
  const eyeOffset = Math.round(Math.sin(textLength * 0.45) * 6);
  const signalClass = isListening ? 'is-listening' : emotion === 'thinking' ? 'is-thinking' : 'is-reading';

  useEffect(() => {
    if (emotion === 'thinking' || isListening) return;
    const blinkTimer = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), 140);
    }, 3400);
    return () => window.clearInterval(blinkTimer);
  }, [emotion, isListening]);

  return <div className={`robot-mascot ${signalClass} ${blinking ? 'is-blinking' : ''}`} aria-hidden="true">
    <div className="robot-mascot__ears"><span/><span/></div>
    <div className="robot-mascot__side-light robot-mascot__side-light--left"/>
    <div className="robot-mascot__side-light robot-mascot__side-light--right"/>
    <div className="robot-mascot__shell">
      <div className="robot-mascot__screen">
        <div className="robot-mascot__eyes" style={{ '--eye-offset': `${eyeOffset}px` } as CSSProperties}>
          <span/><span/>
        </div>
        <div className="robot-mascot__scanlines"/>
      </div>
    </div>
  </div>;
}

export default function AiMascotInput({
  value,
  onChange,
  onSubmit,
  canSubmit,
  isProcessing = false,
  cliConfig,
  onAgentChange,
  onConfigureAgent,
  placeholder = 'Pergunte qualquer coisa sobre seus estudos…',
  showWelcome = false,
  title = 'Como posso ajudar?',
  subtitle = 'Digite uma dúvida ou meta para começar',
}: AiMascotInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const basePromptRef = useRef('');
  const [isListening, setIsListening] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  useEffect(() => {
    const speechWindow = window as SpeechWindow;
    setVoiceAvailable(Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(Math.max(textarea.scrollHeight, 54), 220)}px`;
  }, [value]);

  useEffect(() => () => {
    try { recognitionRef.current?.stop(); } catch { /* a API pode já ter encerrado a captura */ }
  }, []);

  function stopListening() {
    try { recognitionRef.current?.stop(); } catch { /* a API pode já ter encerrado a captura */ }
    recognitionRef.current = null;
    setIsListening(false);
  }

  function startListening() {
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition || isProcessing) return;

    stopListening();
    setVoiceError('');
    const recognition = new Recognition();
    basePromptRef.current = value.trim() ? `${value.trim()} ` : '';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'pt-BR';
    recognition.onresult = event => {
      let transcript = '';
      for (let index = 0; index < event.results.length; index += 1) {
        transcript += event.results[index]?.[0]?.transcript ?? '';
      }
      if (transcript) onChange(basePromptRef.current + transcript);
    };
    recognition.onerror = () => {
      setVoiceError('Não foi possível usar o microfone neste WebView.');
      stopListening();
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) stopListening();
    };
    recognitionRef.current = recognition;
    setIsListening(true);
    try { recognition.start(); } catch {
      setVoiceError('Não foi possível iniciar o ditado por voz.');
      stopListening();
    }
  }

  function toggleListening() {
    if (isListening) stopListening();
    else startListening();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    if (canSubmit && !isProcessing) {
      submitMessage();
    }
  }

  function submitMessage() {
    if (isListening) stopListening();
    if (canSubmit && value.trim() && !isProcessing) onSubmit();
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    onChange(event.target.value);
  }

  const hasText = Boolean(value.trim());
  const canSend = hasText && canSubmit && !isProcessing;
  const mascotAtInput = hasText || isListening || isProcessing;
  const effortOptions = localAgentEfforts(cliConfig.program, cliConfig.model);
  const canToggleThinking = Boolean(localAgentOptions(cliConfig.program)) && effortOptions.includes('high') &&
    (cliConfig.program !== 'agy' || /^(gemini-3\.8-flash|gemini-4-hydrogen)$/.test(cliConfig.model ?? ''));
  const thinkingEnabled = ['high', 'xhigh', 'max'].includes(cliConfig.effort ?? '');

  return <div className={`ai-mascot-composer ${mascotAtInput ? 'is-active' : ''} ${showWelcome ? 'has-welcome' : ''}`}>
    <div className="ai-mascot-composer__mascot"><RobotMascot emotion={isProcessing ? 'thinking' : 'reading'} textLength={value.length} isListening={isListening}/></div>
    {showWelcome && <div className="ai-mascot-composer__welcome" aria-hidden={mascotAtInput}>
      <div className="ai-mascot-composer__welcome-copy">
        <h2 className="mb-[3px] mt-0 text-ink font-extrabold text-[1.05rem] leading-[1.2] font-heading">{title}</h2>
        <p className="m-0 text-ink-muted text-xs">{subtitle}</p>
      </div>
    </div>}
    <div className={`ai-mascot-composer__card relative px-[15px] pt-3.5 pb-[11px] border rounded-2xl bg-surface shadow-card focus-within:border-ink-muted focus-within:shadow-card-hover ${isProcessing ? 'border-warning-surface' : 'border-surface-strong'}`}>
      <textarea
        ref={textareaRef}
        aria-label="Sua mensagem"
        value={value}
        rows={2}
        className="block w-full min-h-[54px] max-h-[220px] px-px py-1 resize-none overflow-y-auto border-0 outline-0 text-ink bg-transparent text-sm leading-relaxed placeholder:text-ink-muted"
        placeholder={isListening ? 'Ouvindo… fale sua dúvida' : isProcessing ? 'O ACAMP está preparando a resposta…' : placeholder}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-surface-strong">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <ChatAgentMenu config={cliConfig} onChange={onAgentChange} onConfigure={onConfigureAgent} disabled={isProcessing}/>
          {canToggleThinking && <button type="button" className="ai-mascot-composer__think" aria-pressed={thinkingEnabled}
            title="Seleciona esforço alto para o agente configurado" disabled={isProcessing}
            onClick={() => onAgentChange({ ...cliConfig, effort: thinkingEnabled ? undefined : 'high' })}>
            <Sparkles size={13}/> Pensar {thinkingEnabled && <Check size={11}/>}
          </button>}
        </div>
        <div className="flex items-center gap-[7px] min-w-0">
          {isListening && <span className="ai-mascot-composer__voice-bars" role="status" aria-label="Ditado ativo">
            {[0, 1, 2, 3, 4].map(bar => <i key={bar}/>)}
          </span>}
          {voiceAvailable && <button type="button"
            className={`grid place-items-center w-8 h-8 p-0 border-0 rounded-[9px] disabled:cursor-default disabled:opacity-55 ${
              isListening ? 'bg-danger-surface text-danger-ink' : 'bg-transparent text-ink-muted hover:bg-surface-muted hover:text-ink'
            }`}
            aria-label={isListening ? 'Parar ditado por voz' : 'Ditado por voz'} title={isListening ? 'Parar ditado por voz' : 'Ditado por voz'}
            onClick={toggleListening} disabled={isProcessing}>{isListening ? <MicOff size={16}/> : <Mic size={16}/>}</button>}
          <button type="button"
            className={`grid place-items-center w-[34px] h-[34px] p-0 border-0 rounded-full ${
              canSend
                ? 'bg-accent text-white shadow-[0_4px_10px_#245a3d2b] hover:bg-accent-hover hover:-translate-y-px motion-reduce:hover:translate-y-0'
                : 'bg-surface-muted text-ink-muted'
            }`}
            aria-label="Enviar mensagem" onClick={submitMessage} disabled={!canSubmit || !hasText || isProcessing}>
            {isProcessing ? <BrainCircuit size={17} className="ai-mascot-composer__thinking"/> : <ArrowUp size={17}/>}
          </button>
        </div>
      </div>
      {isProcessing && <div className="flex items-center gap-[5px] mt-[7px] text-ink-muted text-[0.6875rem] [&>svg]:text-warning-surface" role="status"><BrainCircuit size={13}/> Resposta em andamento</div>}
      {voiceError && <div className="mt-1 text-11 text-danger-ink" role="alert">{voiceError}</div>}
    </div>
  </div>;
}
