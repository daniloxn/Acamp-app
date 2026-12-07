import type { Appearance } from './appearance';

type MascotPersonality = Appearance['mascot'];

const reactions: Record<MascotPersonality, { correct: string[]; partial: string[]; wrong: string[] }> = {
  neutro: {
    correct: ['Você acertou!', 'Resposta correta.', 'Muito bem!'],
    partial: ['Quase lá.', 'Parcialmente correta.', 'Faltou pouco.'],
    wrong: ['Não foi dessa vez.', 'Resposta incorreta.', 'Tente revisar esse tópico.'],
  },
  calmo: {
    correct: ['Isso aí, tá mandando bem! 🌿', 'Certinho, sem pressa e com qualidade.', 'Olha só, acertou! Continue no seu ritmo.'],
    partial: ['Quase lá, tá no caminho certo.', 'Faltou um pedacinho, mas sem pressa.', 'Boa tentativa, vamos ajustar juntos.'],
    wrong: ['Relaxa, faz parte do processo.', 'Sem estresse, vamos entender isso juntos.', 'Errou, mas cada erro é um passo pra frente.'],
  },
  bravo: {
    correct: ['Até que enfim! Sabia que você conseguia!', 'Isso! Essa é a atitude! 💪', 'ACERTOU! Viu como sabe?!'],
    partial: ['Quase! Mas "quase" não passa na prova, hein!', 'Faltou capricho! Você sabe mais que isso!', 'Acertou pela metade — agora termina o serviço!'],
    wrong: ['Que vacilo! Vamos, foco!', 'Acorda! Olha a resposta e aprende!', 'Errou feio! Mas bora — lê a explicação e volta mais forte.'],
  },
  sarcastico: {
    correct: ['Opa, olha quem resolveu acertar hoje!', 'Impressionante — funcionou! 🎉', 'Pra quem tava em dúvida, até que mandou bem.'],
    partial: ['Quase... quer uma medalha de quase?', 'Metade certo — metade de parabéns pra você.', 'Hmm, valeu o esforço... acho.'],
    wrong: ['Brilhante escolha... se a prova fosse de erros.', 'Ah claro, fazia todo sentido escolher essa, né?', 'Vou fingir que não vi isso. Lê a explicação.'],
  },
};

export function mascotReaction(personality: MascotPersonality, xp: number): string {
  const pool = xp === 10 ? reactions[personality].correct
    : xp === 5 ? reactions[personality].partial
    : reactions[personality].wrong;
  return pool[Math.floor(Math.random() * pool.length)];
}
