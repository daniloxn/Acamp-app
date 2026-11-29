# Decisões e caminhos descartados

Este arquivo registra escolhas e seus motivos para evitar repetir soluções que não atenderam ao projeto. Acrescente novas decisões quando forem tomadas.

## Mantidas

- **Conversa somente no popup:** por solicitação do usuário, a aba foi removida. O guia passa a ser a tela inicial de cada assunto. O contexto continua editável em uma seção recolhível do chat, preservando os controles existentes.
- **Tauri 2 para o aplicativo desktop:** definido pelo usuário desde o início.
- **`agy` como primeira opção, `gemini` como alternativa:** ambos são comandos disponíveis no ambiente do usuário.
- **Legendas antes de transcrição por GPU:** reduz processamento quando o vídeo já oferece texto.
- **Assunto antes do chat:** cada abertura começa pela escolha de um assunto; a conversa e a etapa pertencem a ele. O nível é declarado pelo aluno até haver avaliação real.
- **Arquivo no assunto, não no guia:** o material é cadastrado uma vez no assunto. O guia usa esse arquivo automaticamente e fica salvo no assunto.
- **Guia concluído é reutilizado:** o backend guarda o resultado por hash de nome e conteúdo do arquivo; reabrir o assunto não chama a IA de novo. A regeneração livre foi retirada para evitar custo e alterações involuntárias.
- **Mostrar cota apenas quando houver dados reais:** o indicador usa `/usage` do agy. Para Gemini CLI, informa a indisponibilidade de consulta automática em vez de apresentar uma estimativa como saldo da conta.
- **Correção e histórico no backend:** o gabarito aparece após a resposta salva, e o desempenho no último lote orienta os tópicos de reforço. A quota anterior de quatro questões obrigatórias sobre erros foi substituída por orientação que preserva variedade.
- **Níveis e lotes separados:** o XP determina a progressão. A geração ocorre sempre em lotes de seis, com o primeiro antecipado ao salvar os materiais.
- **Figuras do PDF:** a seleção usa o catálogo de recortes e o texto da página. O `agy` recebe a figura escolhida se houver pedido de adaptação. O original serve de referência ao aluno e continua disponível em caso de falha.
- **Diagramas locais:** o agente produz um esquema estruturado. A interface desenha os elementos com a paleta do ACAMP e mantém o enunciado textual equivalente.
- **Exclusão explícita do assunto:** a lista exige confirmação antes de apagar os dados locais da matéria. O cache de guia permanece quando outro assunto usa o mesmo arquivo e conteúdo.
- **Markdown na apresentação da conversa:** a resposta original continua disponível para histórico e contexto. Links ficam copiáveis sem abrir páginas e imagens são representadas pelo texto alternativo, mantendo a conversa livre de navegação e requisições disparadas pela IA.

## Substituídas ou descartadas

- **Popup complementar à aba de conversa:** substituído pelo popup como único acesso, evitando dois lugares para a mesma funcionalidade. A ação de expandir para a aba também foi removida.
- **Comando padrão `antigravity`:** substituído pela detecção de `agy` e `gemini`.
- **Vite monitorando a pasta de build do Rust:** causou erro `EBUSY` no Windows; `src-tauri/target` passou a ser ignorada.
- **Enviar somente a URL como texto ao CLI e afirmar que o vídeo foi analisado:** isso não garante acesso ao áudio ou à transcrição. Não tratar esse resultado como extração do conteúdo falado.

## Regra para futuras reversões

Ao rejeitar ou reverter uma solução, registre aqui o que foi tentado, por que não serviu e qual caminho a substituiu. Não registre uma proposta como decisão concluída.

## Integração de outros agentes

Codex, Claude Code e NVIDIA recebem o contexto salvo a cada solicitação. O protocolo persistente do Antigravity foi mantido para as versões que já o utilizam. A preferência automática por Codex e Claude no Linux vale com argumentos vazios, preservando configurações antigas que dependem de flags específicas de Antigravity ou Gemini. A configuração exclusiva por variável de ambiente foi substituída pelo campo de chave no diálogo do agente. O backend grava a credencial em arquivo com acesso restrito no Linux, fora do localStorage. A variável de ambiente segue como alternativa para instalações existentes.

O seletor NVIDIA usa a lista dinâmica de `GET /v1/models`. Usar somente o catálogo como teste da chave foi descartado porque a consulta pública responde mesmo com um token inválido. O teste valida a credencial com uma inferência de até um token antes de mostrar o catálogo.

O teste do botão passou a priorizar Mistral depois que o catálogo retornou Gemma, mas a rota de chat desse modelo respondeu HTTP 404 com a credencial configurada. A presença no catálogo não garante inferência disponível. O teste tenta a próxima opção quando recebe HTTP 404 ou 410.

- **Estudar hoje:** a aba e suas sessões rápidas foram removidas após avaliação de utilidade. Os registros concluídos permanecem nos dados locais. O Guia de estudo passa a ser o destino de retomada da antiga aba.
- **Progresso por tema:** a síntese preserva contagens de provas anteriores e registros da prática já feita. A primeira versão mantém o histórico separado das rodadas do Estudo inteligente.

- **Início focado nos assuntos:** a navegação começa na lista de assuntos, e a ação **Continuar** retoma a aba salva.

- **Novo assunto pelo anexo:** substituída a entrada manual de nome, objetivo e autoavaliação no cadastro. O título é derivado do material, e o contexto começa em Iniciante enquanto a dificuldade da prática progride pelo XP. A edição conserva os campos já cadastrados.
