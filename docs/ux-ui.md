# Plano de UX/UI do Acamp

Estado em 29/11/2026: implementado. A prioridade é melhorar a percepção de carregamento e a continuidade das interações, mantendo o Início concentrado nos assuntos.

## 1. Carregamento e barra lateral

- Definir durações, curvas e uma regra compartilhada de movimento reduzido. Começar com transições CSS e usar opacidade e transformação onde couber. A largura da barra lateral precisa acompanhar o espaço real do conteúdo.
- Criar skeletons com o formato do conteúdo para Guia, Estudo inteligente, Flashcards e Temas. Usar apenas quando a área ainda está vazia e carregando. Preservar conteúdo já visível durante atualizações. Para Teste e outras gerações iniciadas pelo aluno, indicar o que está sendo preparado, preservar a configuração e mostrar ação de tentar novamente se falhar.
- Recolher e expandir a barra lateral com transição inicial de aproximadamente 200 ms. Manter ícones e botão de alternância estáveis, animar os rótulos e aplicar a preferência já salva antes da primeira renderização. Testar navegação por teclado e a versão compacta.

## 2. Chat e resposta em tempo real

- Redesenhar as bolhas com hierarquia entre mensagem do aluno e resposta do Acamp, largura de leitura confortável e Markdown revisado para links, listas, citações e código. Compactar o cabeçalho para priorizar a conversa.
- Animar a abertura e a minimização, preservando rascunho, resposta em andamento e foco de retorno. Dar uma entrada leve à mensagem enviada e mostrar “Preparando resposta…” até chegar o primeiro trecho.
- O campo de composição usa o mascote do componente de referência: desliza do cabeçalho para a borda do campo sem ser recriado, pisca, acompanha o rascunho, fica âmbar durante o processamento e vermelho no ditado. O rodapé oferece agente, modelo e esforço reais, com Enter para enviar e Shift+Enter para nova linha.
- Reaproveitar os eventos de streaming para mostrar a resposta conforme chega, em uma mesma bolha. Animar a entrada da bolha uma vez e agrupar atualizações se necessário para manter a leitura fluida. Agentes que devolvem a resposta inteira mostram o texto assim que chega. Preservar texto parcial e explicar falhas.
- Acompanhar a resposta quando o aluno estiver perto do fim. Se subir para reler, respeitar a posição e oferecer “Ir para o final”. Anunciar estado e conclusão para leitores de tela, evitando anunciar cada fragmento.

## 3. Rolagem e transições de tela

- Aplicar entrada discreta uma única vez por abertura a grupos curtos, como os cartões do Início. Guias longos, questões, cronômetro e controles ficam disponíveis de imediato.
- Suavizar saltos intencionais entre seções, mantendo foco e destaque quando o aluno usa “Rever no guia”. Respeitar a região de rolagem de cada aba e do chat. Sem captura da rolagem ou parallax.
- Conferir clique, teclado, rolagem rápida e janelas estreitas. Verificar que conteúdo e foco chegam ao mesmo destino com movimento reduzido.

## 4. Configurações e personalização

- Criar um painel acessível pela barra lateral com **Perfil**, **Aparência**, **Acessibilidade** e **Agentes de IA**, reaproveitando o fluxo de seleção de agente existente.
- Centralizar em variáveis CSS as cores de superfícies, texto, bordas, destaque e feedback. Começar com modo Sistema, Claro e Escuro, mais uma seleção pequena de paletas. Oferecer fontes de leitura e ajuste de tamanho com prévia usando texto e controles reais. Prever fonte de fallback para uso offline.
- Salvar preferências localmente, aplicá-las desde o primeiro quadro e oferecer restauração dos padrões. Incluir controle de movimento que respeite a opção de redução do sistema. Validar contraste em temas, foco e estados de acerto/erro em todas as abas.

## 5. Perfil e boas-vindas

- No primeiro uso, permitir informar como a pessoa quer ser chamada ou pular. O nome é local e editável pelo painel. Aplicar uma saudação curta, como “Olá, Marina”, acima da lista de assuntos.
- Na abertura do app, animar brevemente a marca e a entrada do Início junto à interface pronta, sem tempo mínimo de espera. Com movimento reduzido, usar apresentação imediata. Trocar de aba ou voltar ao Início na mesma sessão não repete a abertura.

## Validação por entrega

- Exercitar carregamento instantâneo, lento e com erro. Conferir que o skeleton acompanha o formato da tela, tem indicação acessível de carregamento e sai quando houver resultado ou erro.
- Conferir chat com streaming lento, resposta inteira, falha parcial, minimizar e reabrir, rolagem manual e troca de assunto durante a resposta. Verificar preservação de rascunho e isolamento por matéria.
- Verificar Linux no app Tauri, janelas largas e estreitas, navegação por teclado, redução de movimento e recarga de preferências. Comparar o primeiro quadro e o estado final nos temas claro e escuro. Rodar o build a cada entrega.

## Implementação de 29/11/2026

### Ajuste do chatbot em 2026-12-05

- Implementado: `AiMascotInput` mantém um só mascote durante a transição; `ChatAgentMenu` troca os provedores locais, modelos e níveis de esforço aceitos no ACAMP; ditado indica atividade e erro do WebView. A configuração rápida usa a mesma persistência do restante do estudo. Movimento reduzido remove as animações.
- Verificado: `npm run build` passou. A inspeção visual no Tauri nativo e o teste de microfone no WebView ainda estão pendentes neste ambiente.
- Planejado: contrato para anexar arquivos à mensagem, busca web real e cancelamento de uma resposta em curso. Esses controles não aparecem enquanto não houver execução correspondente no backend.

### Andamento da resposta em 2026-12-05

- Implementado: o componente `ThinkingPromptInput` apresenta cronômetro, brilho discreto e uma lista de etapas reais do agente. No chat, a lista fica na bolha da resposta e pode ser reaberta após concluir; a duração e as etapas públicas são salvas com a mensagem. O botão **Pensar** escolhe esforço alto apenas em CLIs compatíveis.
- Verificado: `npm run build` passou. Movimento reduzido elimina brilho e animação das etapas. A aparência e a interação no Tauri nativo ainda precisam de inspeção visual.
- Pendente: o botão de parar do componente completo depende de um comando de cancelamento do backend e não aparece no chat real.

### Tamanho do chat ajustável em 2026-12-05

- Implementado: a alça no cabeçalho do chat aumenta ou reduz largura e altura pelo arraste. As setas também ajustam o tamanho; com Shift, o passo é maior. O tamanho é salvo localmente. Limites mantêm o painel na janela, e o layout compacto continua responsivo.
- Verificado: TypeScript e Vite passaram em `npm run build`. Arraste, teclado e retomada do tamanho ainda precisam de inspeção no Tauri nativo.

- `StudySkeleton.tsx` fornece formatos de leitura, questão e cartão. No Teste, o formulário permanece à vista e a mensagem de geração acompanha a ação.
- `appearance.ts`, os tokens de `src/tailwind.css` e `AppearanceSettings.tsx` mantêm preferências locais com prévia. As paletas Floresta, Oceano e Ameixa alteram ações e foco. As fontes são Acamp, Sistema e Serifada, com tamanho padrão ou maior. O perfil guarda apenas o nome opcional.
- `useChatScroll.ts` controla a rolagem da conversa. A bolha temporária e o resultado final ocupam a mesma posição no histórico. As mensagens de atividade do CLI ficam sob um detalhe expansível.
- `src/components/ui/ai-mascot-input.tsx` concentra o campo controlado, autoajuste da altura, ditado por voz opcional e o mascote CSS. A animação respeita `prefers-reduced-motion`.
- `useStudyListMotion.ts` anima cartões do Início ao entrarem na área visível, uma vez por montagem da tela. A configuração de movimento reduzido também se aplica aos flashcards e ao salto para o guia.
- Verificado com build de produção, Chromium a 1100 px e 390 px com agente simulado, e abertura das boas-vindas no Tauri Linux. A verificação no navegador cobriu skeleton do guia, barra lateral, perfil, persistência das preferências, streaming na mesma bolha, rolagem manual e preservação do rascunho com Escape. Ainda cabe uma revisão visual de contraste em todas as combinações de tema e estado.

### Ajuste da barra lateral e dos seletores

- Na barra recolhida, a marca ocupa a largura interna e centraliza o ícone no mesmo eixo do botão de expansão e dos atalhos. O rótulo interno deixa de acrescentar espaço à marca nesse estado.
- Os seletores do painel reutilizam o componente dos agentes, com o mesmo acabamento e navegação por teclado. A lista considera os limites do diálogo ao decidir em que direção abre.
- Build e teste em Chromium passaram em 1100 px e 390 px. Foram conferidos eixo dos ícones, seleção, persistência e Escape fechando o menu sem fechar o painel.

- A navegação destaca a aba atual com fundo da paleta, ícone e texto brancos e contorno interno. A regra usa `aria-current` na barra lateral e na navegação compacta. Em Chromium, foi conferida a mudança de destaque entre Guia de estudo e Temas no modo escuro, em 1100 px e 390 px.

- Ao trocar de aba, o conteúdo entra com opacidade e um deslocamento vertical de 6 px em 220 ms. A transição usa a regra global de movimento reduzido e mantém montadas as abas que já preservam estado. Em Chromium, o teste conferiu a reentrada no Guia de estudo e em Temas, além da opção de movimento reduzido, em 1100 px e 390 px.

- Na barra lateral, um único realce desliza verticalmente entre as abas. `useSidebarIndicator.ts` acompanha a geometria da aba ativa, inclusive com a barra recolhida. A animação usa a duração da troca de conteúdo e respeita movimento reduzido. Build e teste do deslizamento em Chromium passaram.

- A navegação da matéria começa no **Guia de estudo**. Após remover **Estudar hoje**, a retomada antiga leva ao Guia no mesmo assunto.

## Controles de questões do Estudo inteligente — implementado

- A ordenação usa alça com arraste por mouse ou toque, linha de inserção e setas acessíveis. A resposta só é confirmada pela ação de envio.
- Seleções de alternativas e termos usam fundo de alto contraste e marca de confirmação. Símbolos geométricos identificam cada associação dos dois lados. O campo aberto indica o limite de caracteres e conserva o texto quando o envio falha.
