# Estudo inteligente

A prática usa o material do assunto para preparar questões em português e dar feedback após cada resposta. Os três níveis progridem de reconhecimento de conceitos a aplicação, interpretação e justificativa.

## Leitura do feedback por voz

- **Removida:** a leitura local com Piper (botão **Ouvir**) não existe mais nesta versão, nem no back-end nem no front. Correções e devolutivas aparecem apenas como texto.
- **Planejado, não implementado:** ElevenLabs como provedor de voz futuro. Nenhum código, dependência ou credencial desse provedor foi adicionado. Veja [decisões](decisoes.md).

## Níveis e geração implementados

- **Básico**, **Intermediário** e **Avançado** têm meta de 90 XP e mínimo de 12 questões cada. A passagem é avaliada ao final de um lote. Se faltar XP, o aluno recebe outro lote de seis no mesmo nível com o XP acumulado. Ao iniciar o nível seguinte, o XP daquele nível começa em zero.
- O primeiro lote começa a ser preparado ao salvar o assunto com arquivo. A lista de assuntos mostra a preparação, a disponibilidade ou a falha. A aba permite iniciar a preparação manualmente quando necessário.
- Ao registrar a sexta resposta, o aplicativo prepara em segundo plano o lote seguinte com a dificuldade do nível de destino. Os tópicos com menor desempenho no lote recém-corrigido orientam a seleção. O agente recebe enunciados recentes como referência e o backend rejeita coincidências textuais normalizadas com o histórico.
- A última correção fica disponível durante a espera. Quando a geração falha, novas tentativas reaproveitam as respostas e o XP salvos. A aba retoma a questão, a correção e o lote que já tiver sido preparado ao reabrir.

## Formatos e pontuação

| Formato | XP |
| --- | --- |
| Uma alternativa e verdadeiro ou falso | 10 por acerto ou 0 por erro |
| Seleção de várias alternativas | 10 para o conjunto certo, 5 para parte do conjunto sem marcar incorretas ou 0 |
| Associação entre termos e descrições, ordenação de etapas | 10 se todos os pares ou posições estiverem corretos, 5 a partir de metade ou 0 |
| Resposta aberta | 10, 5 ou 0 conforme a devolutiva formativa, que inclui pontos fortes, lacunas e um exemplo |

Os dois primeiros lotes de cada nível distribuem os formatos. A ordenação depende de uma sequência inequívoca no material. Associação permite escolher um termo e vincular a descrição por clique ou teclado. O mesmo símbolo aparece nos dois lados de cada par, e o contador mostra quantos faltam para confirmar. Em questões de múltiplas alternativas, as respostas selecionadas recebem fundo de alto contraste e uma marca de seleção. Na ordenação, arraste pela alça com mouse ou toque, ou use os controles de seta. A lista indica onde o item será inserido. A resposta aberta tem contorno visível, foco destacado e contagem de caracteres. O gabarito e as explicações ficam no backend até a resposta ser corrigida.

O agente pode descrever um diagrama por lote em blocos de comparação ou fluxos com setas. O aplicativo desenha o esquema localmente e exibe sua descrição. O enunciado é redigido para continuar válido se o esquema for omitido. Antes da resposta, o aplicativo exibe apenas fluxos de questões de alternativas que não citam literalmente as opções corretas. Comparações, esquemas dos demais formatos e fluxos que citam o gabarito aparecem na correção, inclusive em questões já salvas. Diagramas malformados ou excedentes são descartados durante a validação.

## Histórico, limites e propostas

- `quizzes/<id-do-assunto>.json` guarda os lotes, as respostas e as correções localmente, com gravação atômica. XP e avanço são calculados a partir das respostas persistidas. Chamadas concorrentes para o mesmo lote compartilham seu resultado.
- Rodadas antigas continuam no histórico. Se houver uma rodada antiga em andamento, o aluno pode terminá-la com a correção original antes de praticar no nível Básico. A exclusão do assunto remove o histórico local.
- O agente recebe até 11 mil caracteres dos arquivos e até 7 mil do guia associado. Links continuam como referência, e a geração depende de um arquivo com texto.
- A validação confere o formato, a quantidade, a consistência dos gabaritos e a repetição textual. A confirmação automática dos fatos e referências nas passagens originais e a detecção de perguntas semanticamente equivalentes seguem propostas.
- Sincronização e indicadores de evolução por tema seguem como propostas.

Em teste isolado com o Antigravity CLI 1.5.20, a geração nativa em modo headless produziu um JPEG no diretório de artefatos do CLI. A integração usa o identificador do resultado em modo headless para localizar a adaptação da figura nas saídas dessa execução.

## Figuras dos PDFs e adaptações

- Ao anexar um PDF com texto extraível no desktop, o ACAMP pode recortar a maior região visual de até dez páginas. A busca considera imagens incorporadas e grupos de traços vetoriais. O recorte e o texto da mesma página permitem associar uma figura ao assunto da pergunta.
- A preparação pode associar uma figura a uma das seis questões do lote. O app mostra o arquivo e a página de origem. O enunciado é autossuficiente para permitir responder quando a figura não está disponível.
- Quando o CLI usado para gerar as questões é o `agy`, a IA pode pedir uma adaptação visual. O ACAMP envia a figura escolhida como referência e recolhe o artefato produzido. A legenda identifica a adaptação e oferece acesso à figura original. Se a adaptação falhar, a questão usa o original.
- O catálogo e as adaptações pertencem ao assunto e ficam fora do armazenamento do navegador. Só figuras de PDFs ainda anexados entram em novos lotes. Questões já salvas conservam os recortes do histórico. Ao excluir o assunto, o aplicativo remove as figuras correspondentes.
- PDFs cadastrados antes da extração precisam ser reanexados. PDFs digitalizados sem texto, imagens de DOCX ou PPTX e geração de ilustrações sem uma figura de referência seguem como propostas.
