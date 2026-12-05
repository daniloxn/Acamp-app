# Comparação com a cópia do Windows

Inspeção em 2026-12-05 da pasta indicada pelo usuário em `/run/media/danzx/942ECBDF2ECBB88E/Users/danil/Documents/Projeto/PESSOAL/Acamp2/`.

## Constatado

- A cópia está no commit `de7880a` de 2026-11-29 13:21; esta árvore está adiante em `9e8bf1f` de 2026-11-29 18:31, além de alterações locais posteriores. Não havia commits ou stashes extras na cópia do Windows. As dezenas de modificações marcadas pelo Git eram apenas CRLF (`git diff --ignore-space-at-eol` vazio).
- O código exclusivo daquela cópia inclui `StudyToday.tsx`, `StudySession.tsx`, `studySessionModel.ts` e `study-today.css`: a aba **Estudar hoje** com sessões rápidas de 5, 10 e 15 minutos, revisão de flashcards vencidos e questões erradas. Esta árvore já havia retirado a aba após avaliação de utilidade, como registrado em [decisões](decisoes.md). Não foi portada novamente.
- A cópia usa folhas CSS anteriores à migração para Tailwind. Seus demais componentes de estudo e chat são versões mais antigas dos atuais.
- Não há componente de aba Materiais, visualizador de anexos, armazenamento dos originais em IndexedDB ou conversão Office nessa pasta. A implementação atual foi feita com base nos requisitos registrados nas notas do ACAMP, após confirmação do usuário de que essa era a cópia correta.

## Estado da integração

- **Implementado:** aba Materiais e leitor básico de anexos; veja [materiais](materiais.md).
- **Mantido como descartado:** Estudar hoje e sessões rápidas. Reintroduzir exigiria nova decisão de produto.
- **Pendente:** referências clicáveis de página e verificação no Windows real. Não há outras funcionalidades exclusivas comprovadas para portar dessa pasta.
