import type { TestQuestion } from './studyTestModel';

export type GuideSection = { title: string; line: number };

const genericTitles = /^(visao geral|introducao|roteiro|revisao|perguntas|exercicios|complementos|conclusao|resumo)( |$)/;

/** Localiza os subtítulos Markdown do guia e preserva a linha usada pelo renderizador. */
export function readGuideSections(markdown: string): GuideSection[] {
  const sections: GuideSection[] = [];
  let fence: string | undefined;

  markdown.split(/\r?\n/).forEach((line, index) => {
    const fenceMarker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fenceMarker) {
      const [, marker, suffix] = fenceMarker;
      if (fence === undefined) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length && !suffix.trim()) fence = undefined;
      return;
    }
    if (fence !== undefined) return;
    const heading = line.match(/^ {0,3}#{2,6}[ \t]+(.+?)\s*#*\s*$/);
    if (!heading) return;
    const title = heading[1].replace(/[*_`]/g, '').trim();
    if (title) sections.push({ title, line: index + 1 });
  });
  return sections;
}

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const commonWords = new Set(['a', 'as', 'o', 'os', 'de', 'da', 'das', 'do', 'dos', 'em', 'e', 'na', 'nas', 'no', 'nos', 'um', 'uma', 'para', 'por']);

/** Só oferece o atalho quando o gabarito identifica um único subtítulo temático. */
export function findGuideSection(sections: GuideSection[], question: Extract<TestQuestion, { kind: 'multipleChoice' }>): GuideSection | undefined {
  const prompt = ` ${normalize(question.prompt)} `;
  const answer = ` ${normalize(question.options[question.correctIndex] ?? '')} `;
  const explanation = ` ${normalize(question.explanation)} `;
  let best: GuideSection | undefined;
  let bestScore = 0;

  for (const section of sections) {
    const title = normalize(section.title).replace(/^\d+(?: \d+)* /, '');
    if (!title || genericTitles.test(title)) continue;
    const words = title.split(' ').filter(word => !commonWords.has(word));
    if (!words.length || (words.length === 1 && words[0].length < 4)) continue;
    const phrase = ` ${title} `;
    const mentionedInAnswer = answer.includes(phrase);
    const mentionedInExplanation = explanation.includes(phrase);
    if (!mentionedInAnswer && !mentionedInExplanation) continue;
    // Um título de uma palavra precisa aparecer também no enunciado para evitar coincidências.
    if (words.length === 1 && !prompt.includes(phrase)) continue;
    const score = words.length * 4 + Number(mentionedInAnswer) * 2 + Number(mentionedInExplanation)
      + Number(prompt.includes(phrase));
    if (score > bestScore) {
      bestScore = score;
      best = section;
    } else if (score === bestScore) {
      best = undefined;
    }
  }
  return best;
}
