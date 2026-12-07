import type { StudyCliConfig } from './conversation';

const REASONING_LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'];

const LOCAL_AGENT_OPTIONS = {
  claude: { models: ['sonnet', 'opus', 'haiku', 'fable'], efforts: REASONING_LEVELS },
  codex: { models: ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra'], efforts: ['none', 'minimal', ...REASONING_LEVELS] },
  agy: { models: ['gemini-3.8-flash', 'gemini-4-hydrogen'], efforts: REASONING_LEVELS },
};

/** O nome do executável mantém os campos disponíveis também para caminhos completos. */
function localAgentName(program: string) {
  return program.split(/[\\/]/).at(-1)?.toLowerCase().replace(/\.(exe|cmd)$/, '') ?? '';
}

export function localAgentOptions(program: string) {
  const agentName = localAgentName(program);
  return Object.hasOwn(LOCAL_AGENT_OPTIONS, agentName)
    ? LOCAL_AGENT_OPTIONS[agentName as keyof typeof LOCAL_AGENT_OPTIONS]
    : undefined;
}

function agyModelFamily(model = '') {
  return model.replace(/^(gemini-3\.8-flash|gemini-4-hydrogen)-(?:low|medium|high|xhigh)$/, '$1');
}

/** Restringe as opções oferecidas às combinações testadas das famílias Gemini. */
export function localAgentEfforts(program: string, model?: string): string[] {
  const efforts = localAgentOptions(program)?.efforts ?? [];
  if (localAgentName(program) !== 'agy') return efforts;
  switch (agyModelFamily(model)) {
    case 'gemini-3.8-flash': return efforts.slice(0, 3);
    case 'gemini-4-hydrogen': return efforts.slice(0, 4);
    default: return efforts;
  }
}

/** Monta os mesmos argumentos para a sessão, o chat, os guias e as questões. */
export function agentRequest(config: StudyCliConfig) {
  const { program, args, mascot } = config;
  const agentOptions = localAgentOptions(program);
  if (!agentOptions) return { program, args, mascot };

  const model = config.model?.trim();
  const effort = config.effort && agentOptions.efforts.includes(config.effort) ? config.effort : '';
  const selectedModel = model && /^[\w./:@+-]+$/.test(model) ? model : '';
  if (!selectedModel && !effort) return { program, args, mascot };

  // Preserva as aspas dos argumentos livres e substitui flags duplicadas pelos campos dedicados.
  // O agy precisa do modo headless nas chamadas avulsas quando os campos geram as únicas flags.
  const agentName = localAgentName(program);
  const baseArguments = agentName === 'agy' && !args.trim() ? '--print {prompt}' : args;
  const argumentTokens = baseArguments.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+|["']/g) ?? [];
  const retainedArguments: string[] = [];
  const isCodex = agentName === 'codex';
  const tomlEffort = /^model_reasoning_effort\s*=/;
  const unquote = (argument: string) => argument.replace(/"([^"]*)"|'([^']*)'/g, (_, double, single) => double ?? single);
  for (let index = 0; index < argumentTokens.length; index++) {
    const argument = unquote(argumentTokens[index]);
    const [flag] = argument.split('=', 1);
    if ((selectedModel && (flag === '--model' || (isCodex && flag === '-m'))) ||
        (effort && !isCodex && flag === '--effort')) {
      if (flag === argument && argumentTokens[index + 1] && !argumentTokens[index + 1].startsWith('-')) index++;
      continue;
    }
    if (effort && isCodex) {
      if ((flag === '-c' || flag === '--config') && flag === argument &&
          tomlEffort.test(unquote(argumentTokens[index + 1] ?? ''))) {
        index++;
        continue;
      }
      if ((flag === '-c' || flag === '--config') && tomlEffort.test(argument.slice(flag.length + 1))) continue;
    }
    retainedArguments.push(argumentTokens[index]);
  }

  // Versões anteriores sugeriam IDs Gemini com esforço embutido. O agy exige
  // o nome da família quando o aluno escolhe um esforço separadamente.
  const requestedModel = agentName === 'agy' && effort
    ? agyModelFamily(selectedModel)
    : selectedModel;
  if (requestedModel) retainedArguments.push('--model', requestedModel);
  if (effort) {
    if (isCodex) retainedArguments.push('-c', `'model_reasoning_effort="${effort}"'`);
    else retainedArguments.push('--effort', effort);
  }
  return { program, args: retainedArguments.join(' '), mascot };
}
