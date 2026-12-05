# Tarefas futuras

## Vídeos

- [ ] Definir o contrato da tarefa: URL, ID, estados, progresso, erro e resultado segmentado.
- [ ] Adaptar o extrator de legendas do projeto antigo.
- [ ] Implementar download de áudio como fallback quando não houver legendas.
- [ ] Adaptar o motor `faster-whisper` existente para tarefas recebidas pelo serviço.
- [ ] Preservar horários e fonte dos trechos para verificação pelo aluno.

## Conexão e interface

- [ ] Criar o serviço no PC com GPU, com autenticação, limites e armazenamento temporário controlado.
- [ ] Criar no frontend entrada de URL e visualização de progresso, transcrição e falhas.
- [ ] Conectar os PCs pela rede privada e testar o fluxo completo com um vídeo público.

## Materiais de estudo

- [x] Adicionar a aba Materiais, preservar arquivos novos no IndexedDB e ler PDF, TXT, MD, DOCX e PPTX com alternativas quando faltar conversor.
- [ ] Exercitar visualizador e conversão Office no WebView nativo e no Windows; conferir limpeza do IndexedDB, foco, teclado e janela estreita.
- [ ] Ligar referências de página dos conteúdos gerados à página exata do PDF em Materiais.

- [ ] Criar prompts padronizados para extrair assuntos e gerar planos de estudo.
- [x] Criar prova configurável com questões de marcar e abertas, prazo e dificuldade.
- [x] Criar o primeiro prompt padronizado e a aba de guia de estudo a partir de arquivo.
- [ ] Adicionar OCR para PDFs digitalizados e permitir materiais maiores.
- [x] Persistir o guia gerado dentro do assunto.
- [x] Adicionar cache em disco para evitar chamadas repetidas ao CLI ao reabrir um guia.
- [ ] Permitir refinar o guia com instruções do aluno.
- [ ] Verificar automaticamente as referências apresentadas no guia.
- [ ] Gerar um guia unificado a partir de múltiplos arquivos do assunto.
- [x] Criar níveis por XP, lotes adaptativos de seis, seis formatos de questão, diagramas locais e persistência da correção.
- [ ] Verificar automaticamente se enunciados, alternativas e referências das questões são sustentados pelo material.
- [ ] Buscar trechos relevantes em materiais longos para gerar questões de todo o conteúdo.
- [x] Usar recortes dos PDFs diretamente nas questões e gerar adaptações a partir deles pelo Antigravity.
- [ ] Mostrar evolução por tópico e reduzir repetição semântica entre lotes.

## Acompanhamento do aluno

- [x] Abrir em uma lista de assuntos e separar conversas por assunto.
- [x] Enviar assunto, objetivo, etapa e nível declarados ao chat.
- [ ] Propor atualização de etapa e nível com base em atividades avaliativas, sempre com confirmação do aluno.
- [x] Permitir excluir assuntos com confirmação e limpar seu histórico de questões e cache de guia não compartilhado.
- [ ] Permitir editar o objetivo e arquivar assuntos.
- [ ] Planejar armazenamento mais robusto e exportação dos dados locais.
- [x] Permitir arquivos e links no cadastro e na edição do assunto.
- [ ] Extrair conteúdo de links quando houver um mecanismo apropriado para páginas e vídeos, identificando a origem real do texto.
- [ ] Implementar busca por trechos relevantes em arquivos longos, em vez do limite inicial de texto por arquivo.

## Experiência de estudo

- [x] Retomar a última aba pelo botão **Continuar** no Início.
- [x] Retirar a aba **Estudar hoje** e encaminhar a retomada antiga ao Guia de estudo.
- [x] Criar flashcards a partir de questões de marcar erradas no Teste.
- A partir de uma seção do guia, abrir o chat com o trecho selecionado ou iniciar uma prática sobre aquele tema.
- [x] Abrir a seção correspondente do guia ao revisar um erro da prova quando houver correspondência confiável.
- [x] Oferecer feedback formativo nas respostas abertas entregues no Teste.
- [x] Reformular o progresso por tema como seções didáticas com perguntas e nota, dentro de cada assunto.
- Na revisão de flashcards, ajustar o prazo com o histórico de cada cartão, permitir desfazer a última avaliação e criar cartões a partir de trechos escolhidos pelo aluno.

## UX/UI

- [x] Implementar o [plano de UX/UI](ux-ui.md) com skeletons, barra lateral, chat, rolagem, configurações e boas-vindas.
- [ ] Validar o mascote e o menu do chat no Tauri, em claro/escuro, janela estreita, teclado e movimento reduzido; conferir ditado no WebView alvo.
- [ ] Definir e implementar envio de anexos por mensagem, busca web verificável e cancelamento de resposta no backend antes de exibir seus controles no chat.
- [ ] Testar no Tauri o painel de atividade, cronômetro, expansão após resposta e o botão **Pensar** nos CLIs compatíveis.
- [ ] Conferir no Tauri o redimensionamento do chat com mouse e teclado, limites da janela e retomada do tamanho salvo.
- [ ] Revisar visualmente o contraste em todas as combinações de tema e estado.

## Limites da IA

- [x] Mostrar cotas reais do `agy` durante o uso do aplicativo, sem gastar uma chamada de IA na consulta.
- [ ] Investigar uma interface não interativa oficial para a cota total do Gemini CLI, caso seja disponibilizada.
- [ ] Reavaliar suporte de sessão persistente no Gemini CLI; até lá, o modo Gemini mantém uma execução por mensagem.

## Comandos do agente

- [x] Encaminhar comandos de barra ao CLI sem o contexto automático do ACAMP e consultar `/help` da versão instalada.
- [x] Implementar `/clear` para apagar a conversa da matéria e reiniciar o contexto do agente.
- [x] Implementar `/compact` para resumir o contexto, manter o histórico visível e continuar em uma nova sessão.
- [ ] Adicionar sugestões/autocompletar comandos e distinguir na interface comandos interativos incompatíveis com o modo headless.
- [x] Isolar e reiniciar a sessão persistente ao trocar de matéria para impedir que o histórico interno do CLI misture assuntos.
- [ ] Exibir o modelo e o esforço efetivos da sessão a partir dos dados do CLI, inclusive após argumentos personalizados, sem presumir que a configuração local corresponde à sessão aberta.
- [x] Tornar as respostas proporcionais à solicitação: saudações devem ser breves, com no máximo uma pergunta de continuidade e sem resumo espontâneo da ementa ou dos materiais; validar também que pedidos detalhados continuam recebendo explicações completas.

## Decisões em aberto

- Como distribuir e iniciar o serviço no PC com GPU.
- Qual autenticação e emparelhamento serão mais simples para os dois usuários.
- Qual ferramenta baixará o áudio e como tratará falhas e restrições.
- Qual modelo Whisper padrão e limite de duração funcionam melhor na RTX 5050 disponível.
