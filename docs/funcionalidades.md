# Funcionalidades do ACAMP

Este catálogo descreve o comportamento pretendido e o estado real de cada recurso. **Implementado** significa que há código no aplicativo atual; **planejado** significa que ainda não há implementação completa. Atualize os estados quando o código mudar.

## Assuntos de estudo e retomada — implementado em versão inicial

- Ao abrir o aplicativo, o aluno vê seus assuntos antes de entrar no chat.
- O formulário de cadastro fica oculto na tela inicial e aparece ao clicar em **Novo assunto**. O botão **Materiais** abre a aba de leitura; **Gerenciar materiais** abre o formulário de edição. As alterações podem ser canceladas sem salvar.
- O cadastro começa por um arquivo com texto. Ao criar o assunto, o título é gerado a partir do conteúdo do arquivo principal. O contexto inicial é Iniciante, com objetivo em branco. A edição de assuntos existentes permite ajustar esses campos.
- Cada assunto guarda a etapa atual e o histórico de conversa separadamente no `localStorage` do computador. A lista ordena os assuntos pela atividade mais recente.
- A lista oferece **Apagar** em cada assunto. Uma confirmação identifica a matéria e avisa que conversa, materiais, guia e histórico de questões serão removidos. Cancelar preserva todos os dados.
- O aluno pode editar a etapa e o nível na tela de conversa. O chat recebe assunto, objetivo, etapa, nível e histórico como contexto.
- No cadastro ou na edição do assunto, pode anexar arquivos PDF, DOCX, PPTX, TXT e MD (por seleção ou arrastando e soltando na área animada do formulário) e registrar links HTTP/HTTPS. Um assunto novo exige ao menos um arquivo com texto. O campo de links complementares aparece após o primeiro anexo. Os arquivos são extraídos localmente e os trechos de texto entram no contexto do chat. O aluno pode remover materiais na edição.
- A aba **Materiais** lista os anexos, lê PDF por página, TXT literal, MD formatado ou em fonte e documentos Office por prévia convertida quando há conversor local. DOCX tem prévia semântica e PPTX mostra slides textuais como alternativas. O arquivo original pode ser salvo. Anexos legados sem original preservado mostram o texto extraído. Consulte [Materiais e visualizador](materiais.md) para limites e verificações.
- Links ficam associados ao assunto como referências, sem extração automática. O prompt proíbe a IA de afirmar que leu o conteúdo do link sem acesso comprovado.
- **Limite do contexto:** cada chamada do chat recebe até 10 mil caracteres dos arquivos, com até 4 mil por arquivo, além dos links. Materiais maiores continuam salvos, mas o chat ainda não faz busca inteligente em todo o conteúdo.
- **Limites atuais:** nível e etapa são informados pelo aluno, sem avaliação automática; armazenamento local ao mesmo perfil do aplicativo, sem sincronização entre computadores. A interface avisa quando o armazenamento local falha.

## Conversa de estudo — implementado em versão inicial

- A conversa existe somente no popup: nas abas **Guia de estudo** e **Estudo inteligente**, o botão **Conversar com o ACAMP** abre o chat no canto inferior direito. O painel identifica o assunto, permite ajustar largura e altura no desktop pela alça ou pelas setas do teclado, salva o tamanho localmente, adapta-se a telas pequenas e permite minimizar com o botão ou Escape. Ao entrar em um assunto, a tela inicial é o guia.
- O popup preserva histórico, rascunho, comandos e execução. Minimizar não cancela a resposta nem apaga o rascunho; o botão indica quando o ACAMP está respondendo. A seção recolhível **Contexto do assunto** permite editar etapa e nível e trocar de assunto. Sem assunto selecionado não há popup.
- O aluno escreve uma mensagem e vê a resposta do CLI local.
- As respostas da IA usam Markdown para títulos, ênfase, listas, separadores, citações e código. A formatação aparece durante a geração e ao retomar o histórico. Links são exibidos como referências copiáveis e imagens como texto alternativo.
- Quando o agente selecionado é `agy`, o aplicativo inicia uma sessão persistente em segundo plano; as mensagens seguintes usam o mesmo processo e a mesma conversa. O processo é encerrado quando a janela fecha ou quando a configuração do CLI muda.
- Se o aluno escolher o Gemini CLI oficial, que não oferece o protocolo persistente usado pelo ACAMP, o app mantém compatibilidade abrindo uma execução por mensagem e identifica esse modo no indicador de conexão.
- Pode criar um novo assunto, retomar a conversa desse assunto, escolher uma sugestão inicial e enviar com Enter; Shift+Enter cria uma nova linha.
- O compositor usa o componente visual **AI mascot input**. Um único mascote desliza do cabeçalho para a borda do campo, pisca, acompanha o rascunho e muda de cor durante resposta e ditado. O menu do campo troca agente, modelo e esforço nos provedores locais suportados e salva a configuração compartilhada com guias e questões. NVIDIA e caminho personalizado abrem **Configurar agente** para completar os campos necessários. Quando o WebView oferece reconhecimento de voz, o ditado preenche o mesmo rascunho; Enter e o botão de envio encerram a escuta antes de enviar.
- O componente `ThinkingPromptInput` adapta o andamento do componente de referência: enquanto o agente trabalha, mostra cronômetro e etapas públicas enviadas pelo CLI; durante o streaming, mantém a resposta na bolha atual. Ao concluir, a mensagem guarda duração e etapas públicas para consulta pelo botão **Atividade do agente**. O botão **Pensar** no compositor seleciona esforço alto nos CLIs compatíveis e reinicia a conexão; nos demais provedores, o controle não aparece.
- A tela mostra espera, resposta vazia e erro de execução.
- Comandos iniciados por `/` são encaminhados sem o prefixo de contexto do ACAMP. Consultas informativas como `/help` são executadas em uma chamada headless separada, enquanto skills e comandos personalizados compatíveis podem seguir pela sessão persistente. `/help` mostra a lista suportada pela versão instalada.
- `/clear` remove as mensagens e o resumo da conversa da matéria e reinicia a sessão persistente do agente. `/compact` pede um resumo, mantém as mensagens antigas visíveis e inicia uma sessão usando o resumo como memória; a síntese consome uma chamada do CLI.
- Com resumos compactados, somente o resumo substitui o histórico no contexto enviado ao agente. As mensagens completas continuam salvas localmente e visíveis.
- No Tauri, a resposta da sessão persistente do `agy` é enviada ao chat em partes à medida que o CLI as emite; enquanto aguarda, o chat mostra estados e etapas observáveis do processo, incluindo ferramentas quando o CLI as reporta.
- As etapas exibidas vêm dos eventos do CLI (inicialização, resposta, ferramenta, conclusão ou erro). O aplicativo não tenta apresentar raciocínio interno que o CLI não fornece.
- Em uma nova sessão ou mudança de matéria, o histórico válido é enviado no contexto até o limite de 30 mensagens; comandos de barra e erros não entram como mensagens anteriores.
- **Limites atuais:** o componente ainda não envia anexos nem busca web; o ditado depende da API disponível no WebView. O histórico é persistido somente no `localStorage` do perfil local. O backend ainda não oferece cancelamento de uma resposta em curso. Os passos são atividade observável do CLI, sem acesso ao raciocínio interno.

## Configuração da IA — implementado em versão inicial

- O aplicativo verifica a disponibilidade de um CLI e exibe o estado na interface.
- O seletor permite Codex CLI, Claude Code, NVIDIA API, Antigravity, Gemini e executável personalizado. No Linux, o automático com argumentos em branco prioriza Codex e Claude Code.
- Claude Code, Codex, Gemini e NVIDIA usam o contexto salvo a cada chamada. Veja [agentes de IA](agentes.md).
- A configuração é salva no `localStorage` da interface. A chamada ao CLI ocorre no backend Rust do Tauri.
- **Limites atuais:** as opções sugeridas de modelo dependem da versão e da conta do CLI. O modelo efetivo da sessão ainda não é lido do CLI; o histórico continua local por assunto.

## Indicador de limites da IA — implementado em versão inicial

- Com `agy` ativo, o botão compacto mostra o menor percentual restante; ao passar o mouse ou expandir, mostra as cotas e os horários de renovação reportados por `/usage`. Atualiza em segundo plano e após o uso da IA.
- Com `gemini` ativo, informa que o saldo total não está disponível para consulta automática e orienta a usar `/stats model` no terminal interativo.
- Os números são do CLI/provedor, não uma estimativa feita pelo ACAMP. Veja [detalhes](limites-cli.md).

## Guia de estudo por arquivo — implementado em versão inicial

- O arquivo é cadastrado no assunto. Ao criar um assunto com arquivo, a aba de guia abre e inicia a geração automaticamente, sem uma segunda escolha de arquivo.
- O guia prioriza o primeiro PDF do assunto; caso não exista PDF, usa o primeiro DOCX, PPTX, TXT ou MD. Um assunto com apenas links mostra instruções para acrescentar um arquivo.
- Gera material didático em Markdown, com conceitos explicados por tema, exemplos do arquivo e revisão ativa. Usa referências à fonte como apoio às explicações.
- O chat da matéria usa o guia como referência para responder dúvidas do aluno.
- O resultado é salvo no assunto e no cache em disco. Ao voltar para a aba, o guia existente é mostrado sem nova chamada à IA. Guias no formato anterior podem ser atualizados pelo aluno. Se a geração falhar, a nova tentativa depende de ação do aluno. Se o arquivo usado for removido, um novo guia pode ser gerado para o próximo arquivo selecionado pela regra acima.
- **Limites atuais:** até 15 MB, 80 páginas de PDF, 150 slides de PPTX e 60 mil caracteres extraídos; PDFs digitalizados ou slides apenas com imagens precisam de OCR; apenas um arquivo do assunto alimenta cada guia. Veja [detalhes](guia-de-estudo.md).

## Estudo inteligente — implementado

- Três níveis com dificuldade progressiva e meta de 90 XP em no mínimo 12 questões. O XP é acumulado no nível, com lotes extras de seis quando necessário.
- A primeira preparação começa ao salvar material. A sexta resposta de cada lote dispara a preparação do próximo em segundo plano. O aluno pode ler a última correção enquanto aguarda e refazer a geração se falhar.
- Uma alternativa, múltiplas alternativas, verdadeiro ou falso, associação, ordenação e resposta aberta. Diagramas estruturados podem ilustrar o enunciado. Figuras de PDFs também podem acompanhar a questão, com adaptação opcional gerada pelo Antigravity.
- A correção e a devolutiva de respostas abertas oferecem **Ouvir** quando o Piper, a voz e os dados do eSpeak NG estão disponíveis no desktop. A síntese é local e usa Faber Medium em português brasileiro; a taxa do WAV acompanha a configuração do modelo. No Linux, o WebKitGTK também precisa de um plugin de saída do GStreamer; `gst-plugins-good` resolveu a ausência de `autoaudiosink` no CachyOS examinado em 2026-12-06. A reprodução de uma correção no aplicativo após reiniciá-lo ainda precisa ser conferida.
- O histórico e as devolutivas ficam salvos por assunto no backend. Veja [regras e limites](estudo-inteligente.md).

## Entrada de vídeo do YouTube — planejado

- O aluno informará um link; o aplicativo validará o ID do vídeo.
- A interface deverá mostrar título e origem quando esses dados estiverem disponíveis, sem confundir metadados com conteúdo falado.
- Deverá mostrar origem do texto: legenda, transcrição local/remota ou texto fornecido pelo aluno.

## Obtenção de conteúdo do vídeo — planejado

- Tentar legendas manuais; depois legendas automáticas.
- Quando não houver legendas acessíveis, baixar o áudio e transcrever no PC com GPU.
- Guardar texto, idioma, segmentos e horários para permitir conferência.
- Tratar vídeos indisponíveis, ausência de legenda, falha no download e falha na transcrição.
- Possibilitar entrada manual de transcrição como alternativa futura.

## Processamento remoto — planejado

- O ACAMP em um PC enviará a tarefa de vídeo ao serviço no PC com RTX 5050, via rede privada.
- A interface acompanhará estados de fila, download, transcrição, conclusão e erro.
- Deverá informar quando o PC processador estiver indisponível e permitir tentar novamente.
- O serviço precisará autenticar quem envia tarefas e limitar duração e concorrência.

## Materiais de estudo — planejado

- **Extração de assuntos:** identificar temas e conceitos a partir da transcrição, com referência aos trechos do vídeo.
- **Quiz:** prática por níveis de XP e formatos variados implementada em **Estudo inteligente**.
- **Testes e provas:** conjuntos de questões para avaliar o aprendizado; formato, correção e pontuação ainda serão definidos.
- **Planos de estudo:** sequência de tópicos e atividades; critérios de duração e acompanhamento ainda serão definidos.
- **Chat sobre o conteúdo:** permitir dúvidas ancoradas no material processado. A conversa genérica já existe, mas ainda não usa uma fonte de vídeo.
- Cada atividade terá prompt padronizado. Formato exato da saída e armazenamento ainda estão em aberto.

## Histórico e reutilização — melhoria futura

- Guardar vídeos processados e materiais gerados para evitar processamento repetido.
- Fila persistente para tarefas pedidas enquanto o PC processador estiver desligado.

Consulte [tarefas](tarefas.md) para os próximos passos e [vídeos e transcrição](videos-e-transcricao.md) para o fluxo de conteúdo.

## Flashcards por assunto — implementado

- Termos e explicações gerados do material do assunto. Avaliação em quatro níveis com rostinhos e revisão espaçada conforme a lembrança. O progresso fica salvo localmente. Veja [Flashcards](flashcards.md).

## Teste por assunto — implementado

- Prova cronometrada gerada sob demanda com quantidades de questões de marcar e abertas, duração e dificuldade escolhidas pelo aluno. A revisão combina correção das objetivas e resposta de referência para as abertas. Veja [Teste](teste.md).
