# Guia de estudo a partir de arquivos

## Objetivo

O aluno fornece um material próprio e o ACAMP monta um guia de estudo. O guia organiza o conteúdo extraído do arquivo em explicações que o aluno pode estudar diretamente, com definições, comparações, exemplos do material e revisão ativa.

## Implementado

- Aba **Guia de estudo** na navegação do assunto.
- Arquivos PDF, DOCX, PPTX, TXT e MD são adicionados no cadastro ou na edição do assunto (clique ou arrastar e soltar), com limite de 15 MB por arquivo. Não há seletor de arquivo dentro da aba de guia.
- Extração local do texto. PDFs mantêm referências de página; DOCX recebe referências de parágrafo; PPTX recebe referências de slide (`[Slide N]`); TXT/MD recebem referências de linha.
- Mensagens para arquivos ilegíveis, grandes ou sem texto suficiente aparecem ao cadastrá-los.
- O backend divide textos de até 60 mil caracteres em partes de até 9 mil caracteres e pede ao agente configurado uma seção didática em Markdown para cada parte. O guia reúne as seções na ordem da fonte. Cada seção explica os termos e conceitos, apresenta os detalhes e exemplos do trecho e encerra com revisão ativa. Páginas, parágrafos e linhas servem de apoio quando confirmados no material.
- O chat da matéria também recebe até 12 mil caracteres do guia como referência para explicar dúvidas. Quando o guia é maior, o chat recebe um aviso de que pode precisar pedir ao aluno o trecho relevante.
- Ao criar assunto com arquivo, o ACAMP primeiro deriva o título do texto e depois inicia a geração do guia. O resultado é exibido e persistido no próprio assunto. O primeiro PDF tem prioridade; sem PDF, é usado o primeiro arquivo de outro formato.
- O backend calcula uma chave SHA-256 para a versão do formato, nome e conteúdo do arquivo e salva o guia em disco na pasta de dados do aplicativo. Antes de chamar o agente, consulta esse cache. Duas solicitações simultâneas são serializadas para não gerar duas vezes.
- A interface registra a tentativa de geração. Se ela falhar ou for interrompida, uma nova abertura não dispara outra execução automaticamente; o aluno escolhe recuperar o guia salvo ou tentar novamente. Guias no formato anterior oferecem **Atualizar para o guia didático** e continuam visíveis até a atualização ser concluída.

- A correção do Teste pode abrir diretamente um subtítulo do guia e destacá-lo quando há uma correspondência textual confiável.

## Limites e decisões

- PDFs digitalizados em imagem precisam de OCR; não há OCR nesta versão.
- O guia fica associado ao assunto no `localStorage` e também é salvo em disco pelo backend. Se a cópia da interface não estiver disponível, uma solicitação de recuperação usa o cache em disco antes de chamar a IA.
- Ao apagar um assunto, o cache das versões do arquivo atualmente selecionado para o guia é removido se nenhum outro assunto usa o mesmo nome e conteúdo. Caches antigos de arquivos que já foram retirados do assunto podem permanecer em disco.
- Cada guia usa um arquivo do assunto. Uma síntese conjunta de múltiplos arquivos ainda não foi implementada.
- O arquivo é lido localmente na interface, mas o texto extraído é enviado ao agente configurado. O tratamento dos dados depende do provedor e da conta.
- Materiais acima dos limites devem ser divididos antes da importação. Um fluxo para materiais maiores pode ser adicionado depois.
- As referências são solicitadas ao modelo e devem ser conferidas pelo aluno; o aplicativo ainda não verifica automaticamente se cada citação aparece no texto.

## Decisões

- O formato anterior extraía notas, cortava cada resposta em 2.500 caracteres e solicitava outra síntese. Esse fluxo foi substituído por seções de leitura geradas diretamente do material para evitar descartar detalhes antes da escrita.

## Melhorias futuras

- OCR para PDF digitalizado.
- Sintetizar múltiplos arquivos do mesmo assunto em um guia único.
- Permitir uma nova versão do guia por escolha explícita do aluno, com instruções como nível de ensino ou tempo disponível, mantendo a versão anterior.
- Validar automaticamente as referências ao arquivo e marcar afirmações sem suporte.
