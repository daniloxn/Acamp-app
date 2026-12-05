# Agentes de IA

## Implementado

Abra **Configurar agente** para escolher o provedor usado no chat, na geração dos guias e no estudo inteligente.

O menu no rodapé do chat permite trocar diretamente entre Automático, Codex CLI, Claude Code, Antigravity e Gemini CLI, além dos modelos e esforços oferecidos pelos mesmos seletores locais da configuração. Essa escolha é salva para chat, guias e questões e reinicia a conexão quando necessário. NVIDIA API e caminho personalizado abrem **Configurar agente** para informar chave, modelo ou executável antes de salvar. O menu mostra a configuração solicitada; a identificação do modelo efetivo pelo CLI segue pendente.

O botão **Pensar** é um atalho para escolher esforço `high` nos CLIs compatíveis. Ele altera a mesma configuração de agente usada em todo o aplicativo e pode reiniciar a sessão. Os passos mostrados junto da resposta vêm de eventos de status e etapa emitidos pelo CLI; a interface não inventa pensamentos do modelo.

| Opção | Configuração | Execução |
| --- | --- | --- |
| Codex CLI | Instale e autentique `codex`. Argumentos adicionais como `--model ID` são opcionais. | Uma chamada `codex exec` por solicitação, com sandbox somente leitura, sessão efêmera e resposta final extraída da saída JSONL. |
| Claude Code | Instale e autentique `claude`. Argumentos adicionais como `--model ID` são opcionais. | Uma chamada headless por solicitação, com saída em texto, ferramentas integradas desativadas e sem persistir a sessão do CLI. |
| NVIDIA API | Preencha **Chave NVIDIA API** quando solicitado, clique em **Testar conexão** e selecione um modelo do catálogo retornado. | Chamada HTTPS do backend para Chat Completions. O backend reusa a chave salva na pasta de dados do ACAMP. |
| Antigravity | Instale e autentique `agy`. | Sessão persistente no chat, com geração de guias e questões em processos separados. |
| Gemini | Instale e autentique `gemini`. | Um processo por solicitação. |
| Caminho personalizado | Informe o caminho do executável. | O ACAMP identifica os CLIs conhecidos pelo nome do executável e mantém o protocolo anterior para os demais. |

No Linux, **Automático** com argumentos em branco verifica Codex, Claude Code, Antigravity e Gemini, nessa ordem. Em outras plataformas, ou quando há argumentos personalizados no automático, a ordem é Antigravity e Gemini. A detecção local verifica `--version`; a autenticação é usada na primeira solicitação. Para NVIDIA, a inicialização verifica se há um identificador e uma chave disponível. O acesso ao modelo selecionado é confirmado na primeira solicitação de estudo.

Na primeira configuração da NVIDIA, cole a credencial no campo protegido por máscara e clique em **Testar conexão**. O ACAMP consulta `GET /v1/models` e envia uma solicitação curta de chat com limite de um token de saída. O teste prioriza o mesmo Mistral verificado no terminal e tenta o próximo modelo de teste do catálogo quando a rota de chat retorna HTTP 404 ou 410. A lista pública, por si só, também responde com chaves inválidas. Após o teste, escolha um modelo compatível com chat no seletor e salve. A lista contém o catálogo da API, que inclui modelos com outras finalidades. Depois de salvar, o campo da chave fica recolhido. Use **Trocar chave** para substituí-la. O backend guarda a chave em um arquivo local sem criptografia na pasta de dados do usuário, com acesso restrito ao proprietário no Linux. O frontend consulta somente se há uma chave. A antiga variável `NVIDIA_API_KEY` continua disponível como alternativa quando não há chave salva no aplicativo.

O catálogo oficial fornece os identificadores de modelo e as condições de acesso. [Catálogo NVIDIA NIM](https://docs.api.nvidia.com/nim/reference/llm-apis).

Nas novas integrações, o ACAMP entrega o contexto de estudo a cada solicitação e apresenta a resposta quando ela termina. Os guias e as rodadas já salvos podem ser reutilizados depois de trocar de agente. `/help` mostra os comandos próprios do ACAMP e `/clear` e `/compact` continuam disponíveis. O painel de cotas mantém a consulta automática do Antigravity.

## Modelo e esforço nos CLIs locais

Em **Configurar agente**, selecione Codex CLI, Claude Code ou Antigravity. Os campos **Modelo** e **Esforço de raciocínio** também aparecem para caminhos completos com os nomes desses executáveis. O seletor de modelo exibe identificadores e aliases sugeridos. Use **Outro modelo…** para digitar um identificador. Os seletores do diálogo têm o mesmo tema e permitem navegar com as setas, confirmar com Enter e fechar com Esc. As sugestões são estáticas e a disponibilidade depende da versão, da conta e do modelo escolhido. Campos vazios deixam as opções a cargo dos argumentos adicionais e da configuração do CLI.

O ACAMP aplica os campos nos prompts do chat, dos guias e das questões. Os campos preenchidos têm precedência sobre as flags equivalentes nos argumentos adicionais. Codex recebe `--model` e `-c model_reasoning_effort="…"`. Claude Code e Antigravity recebem `--model` e `--effort`. Salvar a configuração reinicia a sessão persistente do Antigravity. Para consultar outros identificadores no Antigravity, use `agy models` no terminal. Para escolher o esforço à parte, selecione a família Gemini, como `gemini-3.8-flash` (baixo a alto), ou `gemini-4-hydrogen` (baixo a muito alto). Quando uma configuração antiga combina esforço explícito com um identificador Gemini que já inclui um nível, o ACAMP usa o nome da família e aplica o esforço selecionado. Se o processo falhar antes de abrir a sessão, o ACAMP exibe o erro estruturado ou o diagnóstico do CLI.

## Teste real da resposta NVIDIA pelo terminal

Com `NVIDIA_API_KEY` disponível no ambiente do terminal, execute na raiz do projeto, antes de abrir o ACAMP:

```bash
cargo test --manifest-path src-tauri/Cargo.toml --lib live_nvidia_llm_reply -- --ignored --nocapture
```

O teste envia uma pergunta padrão em português ao mesmo cliente Chat Completions do aplicativo e imprime o texto retornado pelo modelo. Por padrão usa `mistralai/mistral-large-4-1t-a52b`, com até 512 tokens de saída. Use `NVIDIA_TEST_MODEL` para escolher outro modelo de chat. O teste roda sob demanda e exige resposta com texto para passar.

Para verificar a mesma sequência do botão pelo terminal, use o comando acima com `live_nvidia_connection_button` no lugar de `live_nvidia_llm_reply`.
