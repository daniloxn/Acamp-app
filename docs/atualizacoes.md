# Atualizações automáticas

O ACAMP usa `tauri-plugin-updater`. Ao abrir, `src/UpdateNotice.tsx` consulta
`https://github.com/daniloxn/Acamp-app/releases/latest/download/latest.json`.
Se a versão for maior que a instalada, mostra um aviso; **Atualizar agora**
baixa, verifica a assinatura, instala e reinicia. Sem internet, nada acontece.

## Chave de assinatura

- Pública: está em `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`).
- Privada: `~/.tauri/acamp.key` (sem senha). **Nunca commitar.** Faça backup:
  sem ela, instalações existentes não aceitam novas versões.

## Publicar uma versão nova

1. Aumente `version` em `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` e `package.json`.
2. Build assinado para Windows:
   ```
   export TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/acamp.key)"
   export TAURI_SIGNING_PRIVATE_KEY_PASSWORD=""
   npx tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis
   python3 scripts/make-latest-json.py "O que mudou"
   ```
3. No GitHub, crie um Release com a tag `vX.Y.Z` e anexe, de
   `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/`:
   `ACAMP_X.Y.Z_x64-setup.exe` e `latest.json` (o `.sig` não precisa subir).
4. Pronto: quem tem o app recebe o aviso na próxima abertura.

A primeira versão entregue já precisa conter o updater; versões sem ele não se atualizam sozinhas.

## Tela de novidades

`src/WhatsNew.tsx` guarda a última versão aberta no `localStorage`. Se na abertura
a versão for diferente e houver entrada em `src/changelog.ts`, mostra as novidades
uma vez. Instalação nova não mostra. **A cada versão, adicione a entrada em
`changelog.ts` antes do build.**
