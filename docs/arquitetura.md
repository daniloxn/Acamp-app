# Tecnologias, arquitetura e abordagem

## Anexos originais e prévia

`src/materialOriginals.ts` grava os binários dos anexos por assunto e fonte no IndexedDB; `src/studySubjects.ts` mantém texto extraído e metadados no `localStorage`. `StudyMaterials` consulta ambos e usa pdf.js para páginas PDF. O comando Tauri `convert_office_preview` copia DOCX/PPTX para uma pasta temporária, tenta Word/PowerPoint no Windows e usa LibreOffice como alternativa; em outros sistemas, usa LibreOffice. A saída PDF volta ao leitor e os temporários são descartados. A conversão tem limite de 15 MB e 45 segundos. Falhas deixam o texto extraído acessível. Veja [materiais](materiais.md).

## Tecnologias em uso

| Camada | Tecnologia | Função |
| --- | --- | --- |
| Aplicativo desktop | Tauri 2 | Janela nativa e ponte segura entre interface e backend. |
| Interface | React 19 + TypeScript | Tela de assuntos, conversa, guia e configurações. |
| Desenvolvimento e build da interface | Vite 6 | Servidor de desenvolvimento e empacotamento web. |
| Ícones | lucide-react | Ícones da interface. |
| Backend local | Rust + Tauri commands | Selecionar o agente, executar o CLI ou chamar a API e devolver resposta ou erro. |
| IA na versão inicial | `agy` ou `gemini` CLI | Responder à conversa usando o comando instalado no PC. |
| Leitura de PDF | pdfjs-dist | Extrair texto e referências de página na interface. |
| Leitura de DOCX | mammoth | Extrair parágrafos do documento. |
| Leitura de PPTX | jszip + DOMParser | Descompactar slides XML da apresentação e extrair parágrafos com referência de slide. |
| Exibição de respostas e do guia | react-markdown | Renderizar Markdown do CLI como elementos React, com HTML bruto tratado como texto. |
| Chave do cache de guias | sha2 (SHA-256) | Identificar o mesmo nome e conteúdo de arquivo entre aberturas. |
| Dados de cota do CLI | serde_json | Ler a resposta estruturada de `/usage` do agy. |
| Inferência NVIDIA | Reqwest bloqueante com TLS nativo | Chamar a API HTTPS no backend em uma tarefa bloqueante. |
| Estudo inteligente | Rust + serde_json | Gerar lotes, corrigir formatos variados e persistir respostas e progressão por XP. |
| Leitura local por voz | Piper + eSpeak NG | Sintetizar o feedback do estudo em PCM, devolvido à interface como WAV. |

O módulo `src-tauri/src/tts.rs` procura um conjunto completo em `binaries/`: executável Piper, modelo de voz e `espeak-ng-data/phontab`. O Tauri copia os dados de fonetização recursivamente para os recursos de desenvolvimento e produção. O comando passa `--espeak_data` explicitamente ao processo, evitando a busca pelo diretório do sistema. A disponibilidade é calculada a partir dos mesmos arquivos necessários para a síntese. Em 2026-12-06, o binário da cópia de desenvolvimento gerou áudio após o build; a reprodução pelo WebView ainda não foi verificada.

A voz padrão é `pt_BR-faber-medium` da revisão `v1.0.0` do repositório oficial de vozes Piper. O backend valida o par `.onnx`/`.onnx.json` e usa `audio.sample_rate` da configuração para montar o cabeçalho WAV. O pacote seleciona explicitamente o par Faber para evitar levar também o antigo modelo Edresson. A configuração mais recente de Faber no ramo `main` foi rejeitada após o Piper incluído falhar com `Phonemes must be one codepoint`; a revisão `v1.0.0` sintetizou com sucesso. A compatibilidade de futuras atualizações da voz deve ser testada com o binário empacotado.

No Linux, a reprodução feita por `Audio` no WebKitGTK depende dos plugins de saída do GStreamer instalados no sistema. No CachyOS examinado em 2026-12-06, faltava `autoaudiosink`, fornecido por `gst-plugins-good`; o pacote foi instalado e uma saída silenciosa pelo mesmo elemento passou. O plugin não é parte dos binários do Piper. Após instalá-lo, reinicie o aplicativo para que o processo do WebKit o carregue.

As versões acima representam as faixas principais declaradas em `package.json` e `src-tauri/Cargo.toml`. Os arquivos de lock registram as versões resolvidas.

TypeScript, Tailwind v4 e `lucide-react` já estão instalados. O destino dos componentes reutilizáveis é `src/components/ui/`, e os estilos globais estão em `src/tailwind.css`. O projeto ainda não foi inicializado pelo CLI do shadcn (`components.json` e alias `@/*` ausentes); o componente de andamento usa os tokens locais sem depender desse gerador. Para ativar o gerador no futuro, configure `@/*` para `src/*` em `tsconfig.json` e no Vite, execute `npx shadcn@latest init` e aponte o assistente para o CSS global existente. Revise as alterações de tokens antes de aceitá-las para preservar as paletas do ACAMP. Consulte a [instalação oficial para Vite](https://ui.shadcn.com/docs/installation/vite).

## Organização do código

O cadastro usa o texto do arquivo principal para gerar o título pelo agente configurado. O primeiro PDF tem prioridade. O frontend envia até 5 mil caracteres e usa um título extraído localmente quando a resposta da IA falha, é inválida ou ultrapassa 12 segundos. A abertura do guia e a preparação das questões recebem o nome salvo.

O frontend mantém `src/App.tsx` como compositor de navegação e telas. `src/useStudySubjects.ts` gerencia o estado e as operações das matérias; `src/useStudyConversation.ts` gerencia o fluxo de mensagens. A lista e o formulário ficam em `src/SubjectDashboard.tsx`; a conversa visual fica em `src/StudyConversation.tsx`; o campo reutilizável do chat fica em `src/components/ui/ai-mascot-input.tsx`, com animação e menu em `ai-mascot-input.css`; `ChatAgentMenu.tsx` mostra opções reais de `localAgentOptions.ts`. Exclusão e configuração aparecem em `src/AppDialogs.tsx`. A integração de conversa fica em `src/conversation.ts`, configuração local em `src/cliConfig.ts`, tipos e persistência de matérias em `src/studySubjects.ts` e leitura de arquivos em `src/studyFile.ts`. Guia, estudo inteligente e cotas mantêm componentes dedicados. O backend divide comandos em `src-tauri/src/cli.rs`, `guide.rs`, `quota.rs` e `quiz.rs`; `lib.rs` registra os módulos e inicializa o Tauri.

Essa organização está em refatoração contínua. Veja [refatoração e clean code](refatoracao.md) para o estado e os próximos módulos a extrair.

## Fluxo implementado

`FloatingStudyChat.tsx` controla a apresentação do painel não modal, o foco e o redimensionamento. Largura e altura preferidas ficam na chave `acamp-chat-panel-size` do `localStorage`; a projeção visual é limitada ao viewport sem sobrescrever a preferência quando a janela encolhe. A alça no cabeçalho recebe arraste ou setas do teclado; no layout compacto, o painel usa a dimensão responsiva. `App.tsx` mantém a abertura e renderiza `StudyConversation` exclusivamente no popup das abas de guia e estudo inteligente, sem duplicar o hook ou a sessão do CLI. Minimizar oculta o painel. O contexto editável fica em uma seção recolhível no chat; não há aba de conversa nem ação de expandir para outra tela.

`AiMascotInput` recebe o rascunho e o estado do `useStudyConversation` por propriedades. O mascote permanece montado ao deslizar, usa os tokens do ACAMP e alterna entre leitura, ditado e processamento real; o reconhecimento de voz apenas atualiza o rascunho e não cria uma segunda sessão de conversa. `ChatAgentMenu` recebe `StudyCliConfig`, oferece opções reais de `localAgentOptions.ts` e devolve a escolha ao `App.tsx`, que a persiste em `cliConfig.ts`; o diálogo central atende NVIDIA e executáveis personalizados. O botão **Pensar** escolhe o esforço `high` da mesma configuração quando o CLI suporta essa opção.

`ThinkingPromptInput` vive em `src/components/ui/` e usa Tailwind e os tokens do ACAMP, com uma folha pequena para shimmer, cursor e linha de etapas. `StudyConversation` usa seu modo de atividade dentro da bolha existente, evitando duplicar o histórico e o campo com mascote. `useStudyConversation` calcula o tempo real de espera e recebe etapas do canal Tauri; duração e etapas públicas ficam na mensagem final salva por assunto. A visualização integral do componente pode ser usada em outros fluxos com propriedades controladas, sem trazer a simulação do arquivo de demonstração.

```text
React (src/App.tsx + hooks e componentes do recurso)
  → inicialização: invoke(start_cli_session) verifica a configuração e abre sessão quando aplicável
  → mensagens: invoke(run_cli_stream) na sessão do agy ou invoke(run_cli) por solicitação
  → Rust (src-tauri/src/cli.rs; comandos registrados em lib.rs)
  → agy: stream-json persistente, com texto e etapas encaminhados pelo Channel Tauri
  → demais opções: processo headless ou HTTPS, com retorno do texto final
```

O frontend não chama o CLI diretamente. No Windows, as execuções locais de `cli.rs`, `local_agents.rs` e `quota.rs` usam o helper `hidden_cli_command` em `src-tauri/src/cli.rs` com a flag `CREATE_NO_WINDOW` (`0x08000000`) e remoção de `NVIDIA_API_KEY`, evitando que o executável gráfico (`windows_subsystem = "windows"`) abra janelas de console/cmd durante a descoberta, sessão persistente, consultas de cota ou geração de conteúdo. Quando o agente selecionado é `agy`, o backend inicia o processo em modo de entrada e saída JSONL e mantém o processo vivo. Cada mensagem é enviada como um evento pelo mesmo `stdin`; o processo conserva o histórico e o backend envia o histórico salvo na primeira mensagem da sessão da matéria ou quando o contexto/material muda. O Channel Tauri encaminha deltas de resposta, mudanças de etapa e operações de ferramenta à interface. O backend encerra o processo na saída do Tauri. Gemini, Codex, Claude Code e NVIDIA atendem cada mensagem com uma nova solicitação. Os detalhes exibidos dependem do que a versão instalada do CLI reporta; o ACAMP não expõe raciocínio interno que o CLI não fornece. A configuração, os assuntos e as conversas são guardados no `localStorage`; não há servidor central, banco de dados remoto ou conta ACAMP nesta versão. A seleção do assunto é feita a cada abertura do aplicativo.

### Configuração e prompts do agente (verificado em 2026-11-28)

- A configuração inicial do ACAMP é `program: auto` e `args: ''`. No Linux, o modo automático com argumentos em branco procura Codex, Claude Code, Antigravity e Gemini nessa ordem. Nos demais casos, procura Antigravity e Gemini. Em **Configurar agente**, os campos de modelo e esforço para Codex, Claude Code e Antigravity geram as flags de cada CLI para sessão, chat, guias e questões. Quando os campos ficam vazios, a escolha segue os argumentos adicionais ou a configuração do CLI instalado.
- Com Antigravity ativo, `start_cli_session` inicia `agy --input-format stream-json --output-format stream-json` e aguarda o evento `init`; não envia um prompt de conversa. O painel de cotas consulta `/usage` em outro processo quando o CLI fica pronto. Essa consulta não é uma mensagem de estudo.
- Cada mensagem comum na sessão persistente recebe matéria, objetivo, etapa e nível, seguidos de `Aluno: <mensagem>`. Na primeira mensagem da sessão ou ao alterar o contexto da matéria, o turno também inclui trechos de até 20 fontes, limitados a 10 mil caracteres de arquivos (até 4 mil por arquivo), e até 30 mensagens anteriores válidas ou o resumo salvo por `/compact`. Nos turnos seguintes, o CLI conserva seu histórico e os materiais não são repetidos enquanto o contexto não mudar.
- No modo de uma execução por mensagem, usado por Gemini, Codex, Claude Code e NVIDIA, o prompt começa com `Você é o assistente de estudos ACAMP...` e inclui contexto, materiais e até 30 mensagens anteriores, ou o resumo compacto. Chat, guia e questões compartilham o roteamento do backend. Para a NVIDIA, o backend usa Reqwest com TLS nativo e lê a chave na pasta de dados do aplicativo, com a variável de ambiente como alternativa. A interface recebe a disponibilidade da credencial e, ao testar a conexão, os identificadores de modelos. O backend consulta `GET /v1/models` e confirma a credencial com uma solicitação breve a Chat Completions antes de liberar a escolha do modelo. Guia e questões usam prompts próprios e não compartilham a sessão do chat.
- A janela mantém um processo persistente por vez. Ao trocar de matéria ou voltar ao Início, o frontend encerra a sessão anterior. O backend vincula a nova sessão ao assunto e recusa turnos associados a outro. A inicialização descarta argumentos de retomada de conversas do CLI. Ao reabrir uma matéria, a sessão recebe apenas o histórico ou resumo salvo para ela. O evento `init` é consumido durante a inicialização; atualmente a interface não exibe o modelo ou esforço efetivos da sessão.

Os arquivos cadastrados no assunto são processados com o mesmo extrator local do guia e seu texto é armazenado junto ao assunto. O comando `run_cli` recebe trechos limitados desse texto e os links cadastrados. O link por si só não é tratado como conteúdo lido. O limite de trechos reduz o tamanho do prompt, mas significa que um arquivo longo não é integralmente consultado no chat.

Os dois modos de chat orientam o agente a responder saudações brevemente, com no máximo uma pergunta de continuidade, e a desenvolver explicações quando o pedido exigir detalhes. A regra vale para a conversa com contexto de matéria.

O componente de conversa usa o mesmo renderizador para a resposta incremental e a mensagem final, inclusive mensagens carregadas do histórico. O texto original do CLI é armazenado e reaproveitado no contexto. A renderização exibe links como texto copiável após o filtro de URL da biblioteca e mostra o texto alternativo de imagens sem buscar recursos externos.

Comandos de barra iniciados por `/` passam ao CLI sem o texto de contexto padrão. Consultas internas que o `agy` não aceita no protocolo `stream-json` rodam em modo headless separado; skills e comandos personalizados compatíveis podem permanecer na sessão. O módulo `src/cliCommands.ts` intercepta `/clear` e `/compact`: limpar apaga histórico e resumo local e abre um novo processo `agy`; compactar solicita ao processo atual um resumo da conversa, salva-o na matéria e reinicia o `agy`. Na próxima mensagem, o backend injeta o resumo no processo novo em vez de repetir o histórico. No modo não persistente, o resumo substitui o histórico no prompt de cada mensagem. O histórico original permanece no armazenamento local e na interface até `/clear`.

O comando `get_cli_usage` é independente das conversas. Para `agy`, consulta `/usage` em JSON e retorna apenas os dados necessários ao painel. Para `gemini`, retorna estado indisponível, pois o comando documentado de cota é interativo. Veja [limites da IA](limites-cli.md).

## Fluxo de guia por arquivo implementado

```text
Arquivo cadastrado no assunto → extração local no frontend → texto com referências
       → comando Tauri generate_study_guide
       → buscar guia em disco por hash
          ↳ se existir: devolver sem CLI
          ↳ se não existir: seções didáticas por trecho no agente → reunir em Markdown → salvar em disco
       → Markdown associado ao assunto e mostrado na aba
```

A extração ocorre na interface; o texto é passado ao backend Rust e ao agente configurado apenas quando não há guia salvo. A geração começa ao abrir a aba após cadastrar o assunto com arquivo, priorizando PDF, e a aba não solicita outro arquivo. O cache fica na pasta de dados do aplicativo, em `guides/<sha256>.md`, e a gravação usa arquivo temporário seguido de renomeação. PDFs em imagem não são interpretados. O prompt trata o conteúdo do arquivo como dados, pede explicações fundamentadas no trecho e referências disponíveis.

## Fluxo de estudo inteligente implementado

```text
Salvar assunto com arquivo → preparar primeiro lote do nível Básico
Responder → Rust corrige e salva o feedback → interface mostra opção de avançar
Sexta resposta → decidir o nível de destino → preparar seis questões enquanto a correção fica visível
Próxima questão → abrir lote salvo ou concluir o nível Avançado
```

`quiz.rs` guarda a sessão em `quizzes/<id-do-assunto>.json`. O histórico de rodadas é lido no formato anterior, e os lotes novos são guardados em uma coleção própria. As respostas corrigidas determinam o XP acumulado por nível e o mínimo de 12 questões. A escrita atômica conserva o cursor e o gabarito. A projeção para a interface publica o gabarito somente depois da correção, inclusive na retomada.

`quiz/generation.rs` coordena o trabalho por assunto e compartilha o resultado entre chamadas simultâneas. A espera pelo agente ocorre fora da trava de escrita. O primeiro lote usa `start_quiz_round` com `onlyFirst`. Os seguintes usam o identificador do lote corrigido como âncora. `quiz_questions.rs` valida o JSON, aplica a pontuação estruturada e filtra diagramas. A avaliação de abertas reutiliza a rotina formativa do Teste. Os recortes vieram da renderização local com PDF.js e ficam em `quiz-figures/<id-do-assunto>/`. O catálogo associa fonte, página e contexto. O backend aceita somente seleções que correspondam a esse catálogo. Para uma adaptação, o CLI recebe o recorte em uma pasta de trabalho temporária, e o backend só importa imagens da conversa daquela execução. A nota do Estudo inteligente pertence apenas à sessão.

`delete_subject_data` remove o histórico de questões e, quando o guia atual é exclusivo do assunto, apaga seu cache. O trabalho de lote pendente é invalidado antes de poder recriar o histórico. Após o comando terminar, o frontend remove o assunto e sua conversa do armazenamento local.

## Abordagem para vídeos, ainda planejada

```text
Link → validar vídeo → tentar legenda
                         ↓ sem legenda
                   serviço no PC com GPU → baixar áudio → faster-whisper
                         ↓
              segmentos com texto e horários
                         ↓
       prompts padronizados → assuntos e materiais de estudo
```

O primeiro cenário remoto será entre dois computadores por uma rede privada, proposta com Tailscale. A conexão, o serviço e as bibliotecas de vídeo ainda não foram adicionados ao ACAMP atual. O processamento de IA via Gemini API não é requisito da arquitetura básica, pois tem credenciais e cobrança separadas.

## Regras de implementação discutidas

- Identificar a origem de cada conteúdo para não apresentar inferência por metadados como análise do vídeo.
- Reaproveitar componentes existentes dos projetos anteriores após adaptação ao novo aplicativo, sem depender de caminhos absolutos na versão distribuída.
- Devolver progresso e erros compreensíveis ao aluno durante operações demoradas.
- Manter o processamento pesado fora do PC do aluno quando ele não tiver hardware adequado.

Detalhes das funcionalidades estão em [funcionalidades](funcionalidades.md); a organização dos arquivos está em [estrutura](estrutura.md).
