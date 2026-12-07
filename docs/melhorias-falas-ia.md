# Melhorias nas falas da IA

Diagnóstico de como o app gera as falas da IA (chat, mascote, feedback) e o que melhorar.

## Problemas encontrados

1. **A personalidade é fraca.** Ela é só um texto no começo do prompt (`cli.rs:493`, `:557`) e compete com a identidade de assistente (`cli.rs:491`). Não existe mensagem com role `system` em nenhum fluxo. Guia, flashcards, prova e tema não recebem a persona: os parâmetros `_mascot` são ignorados em `cli.rs:113` e `quiz/generation.rs:251`.
2. **O mascote tem duas vozes no quiz.** A reação é uma frase fixa sorteada (`mascotReactions.ts:5-33`, chamada em `SmartStudy.tsx:202`). A explicação vem da IA sem persona (`quiz_questions.rs:297`).
3. **O tom não está separado do conteúdo.** A persona vale para a resposta inteira, inclusive para a explicação factual, e nenhuma regra separa uma coisa da outra.
4. **O modo Bravo pede xingamento.** Essa instrução é inadequada para o uso real do app.
5. **O contexto estoura.** O histórico guarda 30 mensagens sem limite de tamanho (`cli.rs:516`) e o resumo também não tem limite. Existem dois transcripts duplicados (`cli.rs:487` e `:527`), com regras diferentes.
6. **Há páginas citadas que podem ser inventadas.** O guia é gerado em blocos de 9k sem sobreposição (`guide.rs:20-32`), e as páginas citadas não são verificadas. `pageReferences.ts` cria links para números que podem ser inventados.
7. **Há risco de injeção de prompt.** As tags `<MATERIAL>` e `<GUIA_DE_ESTUDO>` não são escapadas, e nome, objetivo e etapa entram crus no prompt do chat (`cli.rs:495`). Só `open_feedback.rs:69-86` escapa os dados.

## Proposta

Primeira etapa:
- Reescrever cada personalidade como regras claras de tom, sem xingamento, separando tom de conteúdo.
- Aplicar a persona também ao quiz, ao feedback, ao guia, aos flashcards e à prova, para o mascote ter uma voz só.
- Limitar o histórico e o resumo por tamanho e unificar os transcripts.

Segunda etapa:
- Verificar as páginas citadas no guia.
- Escapar os dados do usuário e os materiais dentro dos prompts.

## Mapa rápido dos prompts

| Fluxo | Arquivo |
|---|---|
| Chat (não persistente / persistente) | `src-tauri/src/cli.rs:461-522` / `:557-591` |
| Roteamento de modelos | `cli.rs:120-171`, `nvidia.rs`, `local_agents.rs` |
| Guia | `guide.rs:42-62` |
| Flashcards | `flashcards.rs:26-33` |
| Prova | `study_test.rs:77-84` |
| Tema | `topic_lesson.rs:44-53` |
| Estudo Inteligente | `quiz/generation.rs:187-212` |
| Feedback aberto | `open_feedback.rs:62-88` |
| Persona (config até o prompt) | `appearance.ts` → `conversation.ts:26` → `cli.rs:477-484` |
