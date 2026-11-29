# Temas

## Implementado

- Dentro de cada assunto, a aba **Temas** permite digitar um tópico ou escolher um subtítulo sugerido pelo guia. A geração usa o material cadastrado. Quando o tema corresponde ao título de uma seção Markdown, o aplicativo envia o conteúdo dessa seção mesmo que esteja longe do início do guia.
- O agente prepara uma seção didática em português e cinco perguntas de marcar. Cada pergunta deve citar uma frase da seção que sustente a resposta. O backend valida a presença dessa frase e a estrutura das perguntas antes de salvar a seção.
- O aluno lê a seção, responde às cinco questões e clica em **Ver minha nota**. Cada acerto vale dois pontos. A tela mostra a nota de 0 a 10, a correção e a justificativa. A partir de 8/10, o resultado indica boa compreensão nesta revisão. Abaixo disso, sugere reler e tentar novamente.
- A lista da aba Temas mostra a última nota por tema. A seção, as respostas em andamento e a sequência de notas são salvas por assunto. Refazer as perguntas usa a seção salva e preserva as notas anteriores.

## Limites e decisões

- A nota reflete as respostas aos exercícios daquela seção. A verificação textual do backend confirma que a evidência está no texto, e o agente é responsável pela interpretação.
- O progresso temático usa as próprias avaliações de compreensão. Os registros anteriores de flashcards, testes e sessões rápidas continuam armazenados.
