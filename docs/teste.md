# Teste

## Implementado

- A aba **Teste** permite montar uma prova por assunto. O aluno escolhe a quantidade de questões de marcar e abertas, a duração em minutos e a dificuldade (fácil, média ou difícil). É possível gerar um teste com apenas um dos tipos de questão.
- A configuração usa botões de menos e mais com digitação direta, três opções de dificuldade visíveis e total de questões atualizado. A folha da prova usa uma barra com progresso e tempo restante.
- O botão **Gerar teste** chama o agente configurado com o material selecionado pela mesma rotina do Estudo inteligente. A geração exige um arquivo com texto e usa até 11 mil caracteres dos arquivos e até 7 mil do guia associado, se disponível.
- O backend valida o número exato de questões de cada tipo. Cada objetiva tem quatro alternativas distintas, índice correto, justificativa do gabarito e uma explicação específica para cada alternativa incorreta. Cada aberta tem um enunciado e uma resposta esperada. Se o agente não entregar um conjunto válido, a interface mostra o erro e oferece nova tentativa.
- O cronômetro começa quando as questões chegam. Usa um prazo absoluto e continua contando ao alternar de aba ou sair do aplicativo. Configuração, questões, respostas e prazo da última tentativa são salvos por assunto no armazenamento local.
- A entrega manual ou o término do prazo bloqueia as respostas e mostra a revisão. Nas objetivas, a revisão mostra todas as alternativas, destaca a correta em verde e a escolha incorreta em vermelho, e informa quando a questão ficou em branco. O feedback explica o gabarito e o motivo do erro selecionado. Provas antigas exibem o motivo da resposta correta a partir do gabarito salvo. As abertas mostram a resposta esperada para autocorreção. O botão **Novo teste** permite ajustar a configuração e substitui a tentativa anterior quando a nova prova é gerada.

- Em uma objetiva respondida incorretamente, **Criar flashcard deste erro** salva o enunciado na frente e a alternativa certa com a justificativa no verso. A ação usa o gabarito salvo, funciona offline e evita duplicatas.

- **Rever no guia** aparece junto do erro quando o enunciado e o gabarito permitem identificar um subtítulo temático do guia atual. O atalho abre o trecho com foco e destaque. Coincidências ambíguas ficam sem atalho, e a busca funciona sem chamada à IA.

- Após a entrega, **Receber feedback da IA** compara a resposta aberta com o gabarito. Mostra o que foi bem explicado, o que faltou e um exemplo de resposta completa. O resultado é salvo junto da tentativa e entra no progresso por tema. Respostas em branco mantêm apenas o gabarito.

## Limites e decisões

- O total de questões pode variar de 1 a 20. A duração pode variar de 1 a 180 minutos.
- A dificuldade orienta o agente na geração. A interface de prova exibe o gabarito somente na revisão, e as informações ficam armazenadas localmente para uso offline depois da geração.
- O Teste funciona separado das rodadas adaptativas, com uma tentativa recente por assunto. Seu resultado não altera o histórico do Estudo inteligente.
