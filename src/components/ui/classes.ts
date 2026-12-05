/**
 * Classes Tailwind repetidas entre telas. Cada constante descreve um padrão visual
 * do ACAMP; variações de estado ficam em funções para não combinar utilitários
 * que disputam a mesma propriedade.
 */
export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

/* ── Botões ───────────────────────────────────────────────────── */
export const primaryButton = 'border-0 bg-accent text-white hover:bg-accent-hover';
export const secondaryButton = 'border-0 bg-surface-muted text-ink';
export const iconButton = 'self-start border-0 bg-transparent text-ink-muted';
/** Botão de destaque das telas de guia e flashcards. */
export const generateButton = 'inline-flex items-center gap-2.25 rounded-[11px] border-0 bg-accent px-4.25 py-3.25 text-13 font-extrabold text-white enabled:hover:bg-accent-hover disabled:cursor-default disabled:opacity-50';
const actionButtonBase = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border px-4 py-2.5 text-14 leading-[1.4] font-extrabold disabled:cursor-default disabled:opacity-[.58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-muted';
/** Botão principal de teste, temas e correções. */
export const actionButton = `${actionButtonBase} border-transparent bg-accent text-white enabled:hover:bg-accent-hover`;
export const actionButtonSecondary = `${actionButtonBase} border-surface-strong bg-surface-muted text-ink aria-disabled:cursor-default`;
/** Botão de avanço do estudo inteligente. */
export const nextButton = 'flex items-center gap-2.25 rounded-[10px] border-0 bg-accent px-3.75 py-3 text-13 font-extrabold text-white hover:bg-accent-hover disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/* ── Diálogos ─────────────────────────────────────────────────── */
export const overlay = 'fixed inset-0 z-10 grid place-items-center bg-[#13291dcc] p-5';
export const dialogPanel = 'w-[min(480px,100%)] rounded-[19px] bg-surface p-6.5 shadow-[0_24px_70px_#071b1045]';
/** Sem margem própria: cada diálogo define o espaço até o conteúdo. */
export const dialogHead = 'flex justify-between gap-3.75';
export const dialogTitle = 'mt-0 mb-1.75 font-heading text-21 font-extrabold';
export const dialogText = 'm-0 text-13 leading-normal text-ink-muted';
export const dialogActions = 'flex justify-end gap-2.25';
export const dialogButton = 'flex items-center gap-1.75 rounded-[9px] px-3.25 py-2.5 text-13 font-bold';
export const fieldLabel = 'mt-4.5 block text-13 font-bold';
export const fieldInput = 'mt-2 block w-full rounded-[10px] border border-surface-strong px-3 py-2.75';
export const fieldHelp = 'mt-3.25 mb-6 text-12 leading-[1.55] text-ink-muted';
export const errorText = 'text-12 text-danger-ink';

/* ── Páginas ──────────────────────────────────────────────────── */
export const guidePage = 'flex-1 overflow-auto px-[max(32px,calc((100%-850px)/2))] pt-12 pb-17.5 max-md:px-4.5 max-md:pt-7 max-md:pb-13.75';
export const smartPage = 'min-h-0 flex-1 overflow-auto px-[max(32px,calc((100%-780px)/2))] pt-10.5 pb-17.5 max-md:px-4.5 max-md:pt-7 max-md:pb-13.75';
export const smartHeadingTitle = 'mb-2.5 font-heading text-34/[1.2] font-extrabold tracking-[-.035em] text-ink max-md:text-27';
export const smartHeadingText = 'm-0 max-w-160 text-14 leading-[1.6] text-ink-muted';
export const alertBox = 'mt-4.5 rounded-[10px] bg-danger-surface px-3.5 py-3 text-13 leading-normal text-danger-ink';

/* ── Cartões e questões de prova ──────────────────────────────── */
/** Cartão sem fundo, para telas que trocam a cor conforme o estado. */
export const cardBox = 'rounded-[20px] border border-surface-strong p-[clamp(20px,4vw,32px)] shadow-[0_8px_24px_#183b210a]';
export const card = `${cardBox} bg-surface`;
export const cardIcon = 'grid h-10.75 w-10.75 flex-none place-items-center rounded-[12px] bg-surface-muted text-ink max-sm:h-9.5 max-sm:w-9.5';
export const reviewActions = 'mt-3.5 flex flex-wrap gap-2.25';
export const cardTitle = 'm-0 font-heading text-22/[1.3] font-extrabold text-ink';
export const testQuestions = 'my-4.5 grid list-none gap-3.5 p-0';
export const testQuestion = `${card} [overflow-wrap:anywhere]`;
export const testFieldset = 'm-0 min-w-0 border-0 p-0';
export const testPrompt = 'mt-0 mb-3 p-0 font-extrabold leading-normal';
export const testOption = 'grid cursor-pointer grid-cols-[auto_auto_1fr] items-start gap-2.25 rounded-[10px] border border-surface-strong p-2.5 leading-normal not-first-of-type:mt-1.75 hover:bg-surface has-checked:border-ink-muted has-checked:bg-surface-muted has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink-muted';
export const testOptionInput = 'mt-1 accent-accent';
export const testOptionMark = 'font-extrabold text-ink';
export const testNote = 'mt-3 mb-0 text-13 leading-normal text-ink-muted';

/* ── Alternativas e devolutivas (estudo inteligente e correção) ── */
export type OptionState = 'neutral' | 'correct' | 'wrong' | 'muted' | 'picked' | 'linked';

const optionStates: Record<OptionState, string> = {
  neutral: 'border-surface-strong bg-surface text-ink enabled:hover:border-ink-muted',
  correct: 'border-ink-muted bg-success-surface text-success-ink',
  wrong: 'border-surface-strong bg-danger-surface text-danger-ink',
  muted: 'border-surface-strong bg-surface text-ink opacity-65',
  picked: 'border-selection-fill bg-selection-fill font-bold text-selection-ink shadow-[inset_0_0_0_1px_var(--focus)]',
  linked: 'border-accent bg-[color-mix(in_srgb,var(--focus)_17%,var(--color-surface))] text-ink',
};

const letterStates: Record<OptionState, string> = {
  neutral: 'bg-surface-muted text-ink-muted',
  correct: 'bg-success-surface text-success-ink',
  wrong: 'bg-danger-surface text-danger-ink',
  muted: 'bg-surface-muted text-ink-muted',
  picked: 'bg-current/16 text-inherit',
  linked: 'bg-surface-muted text-ink-muted',
};

export function optionClass(state: OptionState = 'neutral') {
  return cx('flex min-h-11 w-full items-center gap-3.25 rounded-[12px] border px-3.5 py-3 text-left text-14 leading-normal [overflow-wrap:anywhere] disabled:cursor-default aria-disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus', optionStates[state]);
}

export function optionLetterClass(state: OptionState = 'neutral') {
  return cx('grid h-7.25 w-7.25 flex-none place-items-center rounded-[8px] text-12 font-extrabold', letterStates[state]);
}

export const optionList = 'grid gap-2.5';
export const optionLabel = 'min-w-0 flex-1';
export const optionNote = 'mt-1 block text-12 text-inherit opacity-85';

export type FeedbackTone = 'success' | 'mistake' | 'unanswered';
const feedbackTones: Record<FeedbackTone, string> = {
  success: 'bg-success-surface text-success-ink',
  mistake: 'bg-[var(--warning-surface,#fff4ed)] text-danger-ink',
  unanswered: 'bg-surface-muted text-ink',
};

export function feedbackClass(tone: FeedbackTone) {
  return cx('mt-5.5 rounded-[12px] px-4.5 py-4.25 text-13 leading-[1.65] [&_p]:mt-2 [&_p]:mb-0 [&>strong]:text-14', feedbackTones[tone]);
}

/* ── Estudo inteligente ───────────────────────────────────────── */
export const smartPanel = 'rounded-[18px] border border-surface-strong bg-surface shadow-[0_10px_27px_#183b2110] max-md:p-5.5';
export const controlHint = 'mt-0 mb-3 text-13 leading-normal text-ink-muted';
export const diagramFigure = 'mx-0 mt-0 mb-5.5 grid gap-3 rounded-[12px] border border-surface-strong bg-surface-muted p-4 text-ink';
export const diagramCaption = 'text-13 leading-normal text-ink-muted';
export const testTextarea = 'min-h-22.5 w-full resize-y rounded-[10px] border border-surface-strong bg-surface px-3 py-2.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-muted';
