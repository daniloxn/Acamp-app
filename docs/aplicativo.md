# Aplicativo atual

O código está organizado em componentes e hooks por funcionalidade. A refatoração estrutural foi registrada em [refatoracao.md](refatoracao.md), com responsabilidades por módulo em [estrutura.md](estrutura.md).

## Implementado

- Animações de abertura e navegação, skeletons por atividade, chat com bolhas de streaming e rolagem condicional, configurações locais de perfil e aparência. Veja [UX/UI](ux-ui.md).

- Conversa exclusivamente no chat flutuante, no canto inferior direito das abas de guia e estudo inteligente, com minimização e preservação do rascunho e da execução. Etapa e nível ficam em **Contexto do assunto**, dentro do popup. A antiga aba e a ação de expandir foram removidas; abrir um assunto leva ao guia.
- O painel flutuante permite redimensionar largura e altura pela alça no cabeçalho ou pelas setas do teclado; o tamanho escolhido fica no `localStorage` e é limitado ao espaço visível. Em largura compacta, o painel usa a largura disponível da tela.
- O campo do chat usa `AiMascotInput` e `ChatAgentMenu` em `src/components/ui/`: mascote único com movimento entre cabeçalho e campo, estados de processamento/ditado e seleção de agente, modelo e esforço vinculada à configuração real. NVIDIA e caminho personalizado usam o diálogo de configuração.
- `ThinkingPromptInput` fornece a apresentação do andamento no chat: cronômetro, etapas reais do CLI e resumo expansível após a resposta. A visualização integral do componente permanece reutilizável; o chat usa apenas sua região de atividade para preservar o histórico e o compositor com mascote.
- Base desktop com Tauri 2, React e TypeScript.
- Tela de conversa que formata as respostas da IA em Markdown durante a geração e no histórico. Mensagens do aluno, erros e estado de execução do CLI aparecem como texto simples.
- Configuração de executável e argumentos personalizados.
- Seleção de Codex CLI, Claude Code, NVIDIA API, Antigravity ou Gemini para chat, guias e questões. Veja [agentes de IA](agentes.md).
- Vite configurado para ignorar `src-tauri/target` durante o desenvolvimento.
- Aba **Guia de estudo** que usa automaticamente o arquivo cadastrado no assunto e gera o resultado pelo CLI local, sem novo upload na aba.
- Tela inicial de assuntos. Cada assunto tem objetivo, etapa, nível declarado e conversa própria, persistidos no `localStorage`.
- **Novo assunto** começa pelo anexo. O título vem do conteúdo, e o assunto começa no contexto Iniciante. O botão **Materiais** abre o leitor dos anexos; **Gerenciar materiais** edita os dados e arquivos. Os originais novos ficam no IndexedDB. A prévia Office e a navegação PDF ainda precisam de verificação visual no WebView nativo. Veja [Materiais](materiais.md).
- Cada cartão de assunto permite apagá-lo após confirmação. A operação limpa a matéria e sua conversa do armazenamento local, o histórico de questões no backend e o cache do guia atual quando não é compartilhado.
- O contexto do assunto e até 30 mensagens válidas anteriores entram no prompt quando uma sessão começa ou muda de matéria; mensagens de comando não são repetidas como conteúdo da conversa.
- O chat encaminha comandos de barra do `agy` sem acrescentar o texto de contexto do ACAMP. Consultas que o modo persistente não aceita são executadas isoladamente. `/clear` apaga o histórico da matéria e reinicia a sessão; `/compact` resume o contexto, mantém as mensagens visíveis e inicia uma sessão com o resumo salvo. `/help` consulta os comandos aceitos pela versão instalada.
- Cadastro e edição de materiais por assunto: arquivos extraídos localmente e links de referência. O chat recebe trechos dos arquivos, com limite de 10 mil caracteres por chamada.
- Guia persistido por assunto no `localStorage` e em cache no diretório de dados do aplicativo; a geração inicia ao criar assunto com arquivo e prioriza PDF. A reabertura reutiliza o guia sem executar o CLI novamente.
- O **Início** mostra a lista de assuntos e suas ações. **Continuar** retoma a última aba para o assunto visitado mais recentemente. Destinos antigos de Estudar hoje abrem o Guia de estudo do mesmo assunto.
- A aba **Temas** gera uma seção didática e cinco perguntas sobre o tema. A última nota aparece na lista da matéria. Os registros anteriores de testes, sessões rápidas e cartões ficam salvos.
- A barra lateral pode ser recolhida pelo botão no topo. A aba **Início** contém a lista de assuntos. A logo abre essa tela e permanece visível na barra recolhida, junto dos ícones de navegação. A preferência de largura é salva localmente. Janelas estreitas usam a navegação compacta do assunto.
- Indicador lateral compacto de limites do CLI: menor percentual do `agy` no botão, detalhes ao passar o mouse ou expandir, atualização silenciosa em segundo plano e indicação quando Gemini não oferece consulta automática.
- Aba **Estudo inteligente** com três níveis por XP, seis formatos, diagramas locais e feedback por questão. O build, a suíte Rust e o fluxo em Chromium com ponte Tauri simulada em 1100 px e 390 px passaram. A geração com Antigravity também foi exercitada no ACAMP Desktop com material sintético, incluindo um lote com os seis formatos e um fluxograma visível antes da resposta.
- A geração usa lotes de seis. O primeiro é preparado ao salvar material, e os seguintes começam na correção da última questão. O histórico e o XP são retomados por assunto.

## Verificações feitas

- Em 29/11/2026, o ACAMP 0.1.0 foi compilado para Windows x64 a partir do Linux com `cargo-xwin` e empacotado com NSIS. O formato PE x64 do aplicativo, o formato NSIS do instalador e a cópia em Downloads foram verificados. O instalador saiu sem assinatura digital. A execução no Windows está pendente.

- Corrigida a chave React duplicada entre **Estudo inteligente** e o chat flutuante: cada componente agora usa um prefixo próprio junto ao ID do assunto. A área principal passou a restringir a rolagem às telas de conteúdo, e o HTML referencia o ícone já existente como favicon. `npm run build` passou; a alternância visual no WebView2 ainda deve ser conferida no aplicativo aberto.

- Após remover a aba de conversa, `npm run build` passou. Chromium confirmou ausência da aba e do botão de expandir, abertura do popup, edição do contexto, rascunho preservado entre guia e estudo inteligente e minimização/reabertura com Escape. Layout inspecionado em 1366 × 900 e 375 × 740. A chamada real ao CLI não foi repetida.
- Chat flutuante: `npm run build` passou. Verificação em Chromium com assunto e histórico de teste cobriu abrir, minimizar, preservar rascunho, expandir para a aba completa, Escape e limites do painel em 375 × 740; inspeção visual também em 1366 × 900. A execução real do CLI dentro do popup não foi repetida nesta rodada; o fluxo de envio existente é compartilhado.
- Após adicionar os comandos de barra, `npm run build` e `cargo check` passaram. `agy --print /help` retornou a lista sem uso de modelo; também foi confirmado que `/help` não pode ser enviado pela entrada `stream-json`, por isso as consultas internas usam uma execução headless separada. Ainda falta verificar `/clear` e `/compact` pela interface Tauri.

- Frontend e backend passaram nas verificações de compilação.
- Uma chamada curta a `agy --print` retornou resposta.
- O usuário confirmou que `npm run tauri dev` está funcionando.
- Após adicionar o guia por arquivo, `npm run build` e `cargo check` passaram; a aba foi aberta e inspecionada no aplicativo. A geração de um guia completo por um arquivo ainda não foi verificada de ponta a ponta nesta rodada.
- Após adicionar os assuntos, `npm run build` e `cargo check` passaram. O fluxo visual ainda precisa de uma verificação manual no aplicativo.
- Após adicionar materiais aos assuntos, `npm run build` e `cargo check` passaram. O fluxo de cadastro e leitura de arquivos ainda precisa de verificação manual de ponta a ponta.
- Após adicionar o cache de guias, `npm run build`, `cargo check` e `cargo test --lib` passaram. O teste confirma leitura de um guia salvo e mudança da chave quando o conteúdo muda. A geração completa por um PDF real ainda não foi verificada nesta rodada.
- Após adicionar o indicador de cotas, `npm run build` e `cargo test --lib` passaram. Uma consulta local a `agy --print /usage --output-format json` retornou grupos e percentuais sem consumir tokens. O teste do parser confirmou a leitura do percentual restante. A interface ainda precisa de inspeção visual nesta rodada.
- Após adicionar o estudo inteligente, `npm run build` e `cargo test --lib` passaram. Testes cobrem feedback específico, exigência de quatro questões em tópicos fracos e regravação do histórico no Windows. No aplicativo Tauri aberto, a aba foi inspecionada e o `agy` gerou uma primeira rodada real de seis questões a partir do arquivo `tutorial_angular.pdf`. O fluxo completo de seis respostas e a geração adaptativa seguinte ainda não foi verificado visualmente.
- Após antecipar a primeira rodada para o salvamento do assunto, `npm run build` e `cargo test --lib` passaram. Um teste adicional confirma que a preparação inicial reutiliza até uma rodada já concluída. O fluxo de criação de um assunto novo com geração em segundo plano ainda não foi verificado visualmente nesta rodada.
- Após adicionar a exclusão de assuntos, `npm run build` e `cargo test --lib` passaram (7 testes). A janela de confirmação e o cancelamento foram verificados no aplicativo sem apagar assuntos existentes.
- A formatação da conversa foi verificada em Chromium com execução do CLI simulada. A validação cobriu respostas antigas, incrementais e parciais após falha, reabertura do histórico com Markdown original, mensagens e diagnósticos literais, ausência de carregamento de imagens ou navegação por links e exibição em larguras de 375 e 1366 pixels. A aba Guia de estudo também foi reaberta e conferida.

## Limite atual

O aplicativo ainda não extrai conteúdo de links de vídeo, legendas, transcreve áudio ou conecta computadores. O guia de estudo por arquivo ainda não tem OCR nem síntese de múltiplos arquivos.

- Para a seleção de agentes, a build do frontend e os oito testes do backend passaram no Linux, incluindo a extração da mensagem final do Codex. As chamadas autenticadas dos novos provedores ainda não foram verificadas.

- O teste de inferência NVIDIA pelo terminal retornou uma resposta real em português com `mistralai/mistral-large-4-1t-a52b`, sem iniciar a janela Tauri. Instruções em [agentes de IA](agentes.md#teste-real-da-resposta-nvidia-pelo-terminal).
- Correção de janelas de console no Windows (`.exe`): todas as chamadas locais de CLI (`cli.rs`, `local_agents.rs` e `quota.rs`) passaram a usar `hidden_cli_command` com `CREATE_NO_WINDOW` (`0x08000000`). `cargo test --manifest-path src-tauri/Cargo.toml` passou (22 testes aprovados e 2 testes ao vivo da NVIDIA ignorados), incluindo verificação de execução em segundo plano sem console no Windows. A validação visual no `.exe` release em execução ainda depende da abertura pelo usuário.
- Suporte a arquivos `.pptx` em `src/studyFile.ts` (leitura de slides via `jszip` e `DOMParser`, limite de 150 slides e 60 mil caracteres) e inclusão do `FileDropzone` no formulário de assuntos (`src/FileDropzone.tsx`, `src/file-dropzone.css`), com `dragDropEnabled: false` em `src-tauri/tauri.conf.json` para habilitar o arrastar e soltar HTML5 no WebView2 do Windows.
