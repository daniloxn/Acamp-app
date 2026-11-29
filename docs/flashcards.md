# Flashcards

## Implementado

- A aba **Flashcards** de cada assunto cria um baralho sob demanda com até 12 termos distintos. Usa o primeiro PDF do assunto ou o primeiro arquivo de outro formato compatível. O agente recebe trechos desse arquivo e do guia correspondente, quando disponível.
- Além dos termos gerados do arquivo, a correção do Teste permite salvar questões erradas como cartões da matéria. Eles entram na mesma fila, preservam sua revisão se o material for trocado e aparecem em **Estudar hoje**. O baralho de termos pode ser gerado depois.
- Cada cartão mostra um termo ou pergunta na frente. Clique no cartão ou use Enter ou Espaço para alternar entre as duas faces. Um ícone no canto sinaliza a ação. A virada em 3D respeita a preferência de movimento reduzido e mantém a altura do cartão estável. Os quatro rostinhos com cores, rótulos e intervalos ficam visíveis com o baralho aberto. A avaliação fica disponível após revelar a explicação, enquanto o cartão estiver no verso. Ao avaliar a lembrança, o verso continua girando na mesma direção para revelar o próximo termo. Com movimento reduzido, a troca é imediata.
- **Não lembrei** (vermelho) volta em 1 minuto. **Lembrei pouco** (laranja) volta em 10 minutos. **Lembrei bem** (verde-claro) volta em 1 dia. **Lembrei fácil** (verde) volta em 4 dias.
- **Estudar hoje** mostra os cartões disponíveis do assunto aberto, incluindo inéditos e revisões vencidas. A contagem atualiza ao atingir o próximo prazo e usa o baralho correspondente ao material atual.
- Cartões cuja revisão venceu têm prioridade sobre os inéditos. Quando a fila está vazia, a aba informa a próxima revisão e atualiza a disponibilidade no horário previsto.
- O agente devolve JSON. O backend exige explicações preenchidas e termos únicos. O baralho e os prazos ficam no armazenamento local do assunto e são apagados ao excluir o assunto. Se o arquivo selecionado for trocado, a aba oferece a criação de um baralho para o novo material.

## Limites e decisões

- As quatro faixas têm prazos fixos definidos pela última avaliação. A revisão funciona offline depois que o baralho está salvo.
- A geração usa até 5 mil caracteres do arquivo e até 7 mil do guia. A seleção cobre os conceitos presentes nesses trechos. Links não fornecem conteúdo para gerar cartões.
- O agendamento é local ao dispositivo. O aplicativo mostra os cartões devidos na aba, sem notificações externas.
