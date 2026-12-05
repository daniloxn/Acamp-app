# Materiais e visualizador

## Implementado nesta árvore (2026-12-05)

- A aba **Materiais** lista os anexos do assunto e abre arquivos e links. A lista fica ao lado do leitor em janelas largas e acima dele em janelas estreitas. **Gerenciar materiais** abre o formulário existente para adicionar ou remover.
- O original dos arquivos novos fica no IndexedDB, separado por assunto e ID de fonte; o texto extraído permanece no `localStorage` para uso dos agentes. PDFs usam pdf.js e paginação. TXT mostra o texto literal; MD oferece leitura formatada e fonte. DOCX e PPTX tentam gerar um PDF temporário no Tauri com Word/PowerPoint no Windows e LibreOffice como alternativa ou conversor principal em outros sistemas. DOCX sem conversor usa uma prévia semântica isolada; PPTX usa cartões por slide extraídos do arquivo. Uma falha de conversão permite tentar novamente.
- O leitor permite salvar o original armazenado. Arquivos antigos, cujos binários não foram preservados, continuam legíveis pelo texto extraído e podem ser reanexados. A seleção **Usar no guia** define qual arquivo alimenta o guia e os recursos dependentes; o guia anterior fica guardado até a nova geração ter êxito.
- Ao excluir um assunto ou remover uma fonte salva, o aplicativo remove os originais no IndexedDB antes de confirmar a alteração. Uma falha interrompe a operação e aparece no formulário ou no diálogo de exclusão.

## Verificado

- `npm run build` e `cargo check --manifest-path src-tauri/Cargo.toml` passaram em 2026-12-05.
- `cargo test --manifest-path src-tauri/Cargo.toml --lib` passou com 30 testes e 2 testes de rede ignorados. Um DOCX sintético converteu para PDF com o LibreOffice instalado neste Linux, fora da sandbox; a integração pela janela Tauri ainda não foi exercitada.
- A inspeção da cópia de Windows em `/run/media/danzx/942ECBDF2ECBB88E/Users/danil/Documents/Projeto/PESSOAL/Acamp2/` não encontrou código de uma aba Materiais nem visualizador. As diferenças locais dessa cópia eram fins de linha CRLF.

## Pendente

- Exercitar importação, remoção, paginação e conversão no WebView nativo, especialmente Word/PowerPoint no Windows. Conferir aparência e foco em janela estreita.
- Ligar referências de página do Guia, Temas, Estudo inteligente, Flashcards, Teste e chat à página exata do PDF. As notas antigas descreviam esse comportamento, mas o código desta árvore não o continha; permanece pendente.
- Avaliar um seletor de gravação nativo, se necessário. Validar também colisões e falhas de quota do IndexedDB.
