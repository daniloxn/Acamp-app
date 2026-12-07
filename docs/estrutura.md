# Estrutura de pastas

Mantenha este mapa atualizado sempre que uma pasta for criada, removida ou mudar de função. Arquivos gerados são identificados para não serem confundidos com código mantido manualmente.

## Pastas do projeto atual

| Pasta | Função | Estado |
| --- | --- | --- |
| `docs/` | Documentação contínua por tópico e índice em `docs/README.md`. | Mantida manualmente |
| `src/` | Interface React/TypeScript com componentes por recurso, serviços de conversa/configuração, persistência de matérias, extração de arquivos e estilos. | Mantida manualmente |
| `src/components/` | Componentes de interface reutilizáveis que não pertencem a uma tela específica. | Mantida manualmente |
| `src/components/ui/` | Componentes visuais reutilizáveis do ACAMP, adaptados ao sistema de tokens e CSS existente. | Mantida manualmente |
| `src-tauri/` | Projeto Tauri/Rust, configuração, recursos e permissões. | Mantida manualmente |
| `src-tauri/binaries/` | Piper, bibliotecas locais, voz e dados de fonetização empacotados com o desktop. | Mantida manualmente; arquivos de terceiros |
| `src-tauri/binaries/voices/` | Modelos ONNX em português e suas configurações; o build inclui apenas o par Faber Medium. | Mantida manualmente; arquivos de terceiros |
| `src-tauri/binaries/espeak-ng-data/` | Tabelas e regras do eSpeak NG necessárias ao Piper; copiadas recursivamente no build. | Mantida manualmente; arquivos de terceiros |
| `src-tauri/src/` | Composição dos comandos e módulos Rust separados para CLI, guias, flashcards, cotas e estudo inteligente. | Mantida manualmente |
| `src-tauri/src/quiz/` | Geração de lotes, armazenamento de figuras, adaptação via Antigravity e testes da sessão. | Mantida manualmente |
| `src-tauri/capabilities/` | Permissões da janela Tauri. | Mantida manualmente |
| `src-tauri/icons/` | Ícones do aplicativo. | Mantida manualmente |
| `src-tauri/gen/` | Schemas gerados pelo Tauri. | Gerada |
| `src-tauri/target/` | Compilação do Rust. | Gerada; ignorada pelo Git e pelo Vite |
| `node_modules/` | Dependências JavaScript instaladas. | Gerada; ignorada pelo Git |
| `dist/` | Build da interface. | Gerada; ignorada pelo Git |

Na raiz ficam `AGENTS.md` (instrução de documentação), `README.md` (como executar), `package.json`, locks e arquivos de configuração. Os guias e históricos de estudo são persistidos na pasta de dados do aplicativo fora da árvore do projeto, em `guides/` e `quizzes/`. A credencial NVIDIA fica no arquivo `nvidia-api-key` na pasta de dados do aplicativo. Ainda não há pastas de serviço remoto ou vídeos processados no projeto; quando forem criadas, registre-as aqui.

## Arquivos dentro de `docs/`

| Arquivo | Assunto |
| --- | --- |
| `agentes.md` | Configuração e execução dos agentes de IA. |
| `README.md` | Índice e regras de navegação. |
| `produto.md` | Visão e escopo do produto. |
| `funcionalidades.md` | Catálogo de funções e estados. |
| `guia-de-estudo.md` | Fluxo de guia por arquivo, limites e melhorias. |
| `materiais.md` | Leitor de anexos, armazenamento dos originais e pendências. |
| `comparacao-windows.md` | Auditoria da cópia de Windows indicada pelo usuário. |
| `temas.md` | Seções temáticas, verificação da aprendizagem e notas. |
| `teste.md` | Configuração da prova, prazo e correção. |
| `flashcards.md` | Geração de cartões e intervalos de revisão. |
| `estudo-inteligente.md` | Níveis por XP, lotes, formatos, feedback e armazenamento. |
| `limites-cli.md` | Consulta de cotas do agy e limites do Gemini CLI. |
| `aplicativo.md` | O que já existe e o que foi verificado. |
| `arquitetura.md` | Frameworks, fluxo técnico e abordagem. |
| `estrutura.md` | Este mapa de pastas. |
| `videos-e-transcricao.md` | Fluxo de vídeo e código anterior examinado. |
| `conexao-remota.md` | Proposta de conexão entre PCs. |
| `tarefas.md` | Próximos passos e pontos em aberto. |
| `decisoes.md` | Escolhas mantidas, revertidas e descartadas. |
| `refatoracao.md` | Registro da organização do código e das convenções de clean code. |
| `comandos-cli.md` | Comandos de barra, suporte do modo headless e comportamento no chat ACAMP. |

Os projetos externos consultados estão em `C:\Users\danil\Documents\Acamp` e `C:\Users\danil\Documents\Projeto\transcrever`; eles não fazem parte da árvore deste projeto.

## Módulos principais do aplicativo

| Arquivo | Responsabilidade |
| --- | --- |
| `src/App.tsx` | Compor navegação, hooks e telas. |
| `src/studyProgressModel.ts` | Consolidação dos resultados por assunto e tema. |
| `src/OpenAnswerFeedback.tsx` | Solicitação e exibição da devolutiva de respostas abertas. |
| `src/TtsButton.tsx` | Controle de geração e reprodução local do feedback por voz. |
| `src/studyNavigation.ts` | Abas e persistência do último destino de estudo. |
| `src/SubjectDashboard.tsx` | Lista e formulário de matérias. |
| `src/FileDropzone.tsx` | Área de arrastar e soltar arquivos com animações de hover, entrada na pasta e envio (a cena da pasta fica em `@layer components` de `src/tailwind.css`). |
| `src/StudyConversation.tsx` | Interface do chat e contexto da matéria. |
| `src/FloatingStudyChat.tsx` | Único acesso à conversa: painel flutuante não modal, abertura, minimização e foco. |
| `src/components/ui/ai-mascot-input.tsx` | Campo reutilizável do chat com mascote, estado de processamento, ditado por voz e identificação do agente configurado. |
| `src/tailwind.css` | Única folha de estilos: tokens de tema (paletas e modo escuro), `@theme` do Tailwind v4, base global, animações e os poucos blocos sem classes inline (Markdown renderizado, mascote e cena do dropzone). |
| `src/components/ui/classes.ts` | Classes Tailwind compartilhadas entre telas (botões, diálogos, cartões, alternativas e devolutivas) e o utilitário `cx`. |
| `src/components/ui/PageHeading.tsx` | Título, descrição e ícone das telas de estudo. |
| `src/AppDialogs.tsx` | Composição dos diálogos e exclusão de matéria. |
| `src/localAgentOptions.ts` | Sugestões de modelo, níveis de esforço e montagem dos argumentos dos CLIs locais. |
| `src/AgentSelect.tsx` | Seletores de agente, modelo e esforço. |
| `src/AgentSettingsDialog.tsx` | Seleção e configuração do agente. |
| `src/guideSections.ts` | Índice de subtítulos do guia e identificação do destino após erro na prova. |
| `src/StudyGuide.tsx` | Interface e geração do guia. |
| `src/Flashcards.tsx` | Interface do baralho e das avaliações de lembrança. |
| `src/flashcardSchedule.ts` | Fila e intervalos de revisão de flashcards. |
| `src/TopicStudy.tsx` | Seções e avaliação de compreensão por tema. |
| `src/topicStudyModel.ts` | Tipos, recorte do guia e cálculo da nota temática. |
| `src/StudyTest.tsx` | Aplicação e revisão do teste. |
| `src/TestResult.tsx` | Pontuação, gabarito visual e justificativas de cada questão. |
| `src/TestSetup.tsx` | Controles e resumo da configuração da prova. |
| `src/studyTestModel.ts` | Tipos, prazo e contagem de respostas da prova. |
| `src/SmartStudy.tsx` e `src/smartStudyModel.ts` | Sessão de estudo, progresso e contrato Tauri. |
| `src/SmartStudyQuestion.tsx` | Controles e revisão por formato e diagramas locais. |
| `src/SmartStudyOrderInput.tsx` | Ordenação por arraste, toque e setas com indicação de inserção. |
| `src/SmartStudySourceImage.tsx` e `src/studyPdfFigures.ts` | Exibição de figuras na questão e extração dos recortes do PDF. |
| `src/CliQuota.tsx` | Indicador de cotas. |
| `src/useStudySubjects.ts` | Estado e operações das matérias e materiais. |
| `src/useStudyConversation.ts` | Estado e envio da conversa. |
| `src/conversation.ts` | Montagem dos argumentos de conversa para o comando Tauri. |
| `src/cliCommands.ts` | Reconhecimento dos comandos locais `/clear` e `/compact` e criação da instrução de resumo. |
| `src/cliConfig.ts` | Persistência da configuração do CLI. |
| `src/studySubjects.ts` | Tipos e persistência local das matérias. |
| `src/studyFile.ts` | Extração de texto dos arquivos. |
| `src/StudyMaterials.tsx` | Aba de anexos, seleção, leitura, exportação e fonte do guia. |
| `src/MaterialPdfPage.tsx` | Renderização responsiva de uma página PDF com pdf.js. |
| `src/materialOriginals.ts` | Persistência e limpeza dos arquivos originais no IndexedDB. |
| `src-tauri/src/office_preview.rs` | Conversão temporária de DOCX/PPTX em PDF por LibreOffice ou Office no Windows. |
| `src-tauri/src/tts.rs` | Descoberta dos recursos do Piper, síntese local e conversão de PCM para WAV. |
| `src/studySubjectName.ts` | Título de novo assunto a partir do texto do anexo, com alternativa local. |
| `src-tauri/src/lib.rs` | Inicialização e registro dos comandos Tauri. |
| `src-tauri/src/cli.rs` | Descoberta, sessão persistente e roteamento por agente. |
| `src-tauri/src/local_agents.rs` | Execuções headless do Claude Code e Codex. |
| `src-tauri/src/agent_credentials.rs` | Gravação e consulta de credenciais no backend. |
| `src-tauri/src/nvidia.rs` | Cliente HTTPS da NVIDIA NIM. |
| `src-tauri/src/guide.rs` | Geração, segmentação e cache de guias. |
| `src-tauri/src/quota.rs` | Consulta e normalização das cotas. |
| `src-tauri/src/flashcards.rs` | Geração e validação do baralho. |
| `src-tauri/src/study_material.rs` | Seleção de texto para flashcards, questões adaptativas e teste. |
| `src-tauri/src/open_feedback.rs` | Validação da devolutiva formativa do agente para respostas abertas. |
| `src-tauri/src/topic_lesson.rs` | Geração de seções e validação da base textual das perguntas. |
| `src-tauri/src/study_test.rs` | Geração e validação da prova personalizada. |
| `src-tauri/src/quiz.rs` | Armazenamento, progresso e comandos da sessão. |
| `src-tauri/src/quiz_questions.rs` | Tipos, validação, projeção pública e correção das questões. |
