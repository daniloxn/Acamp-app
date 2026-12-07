# ACAMP

Primeira versão de teste do aplicativo de estudos, feita com Tauri 2, React e TypeScript.

## Executar

```powershell
npm install
npm run tauri dev
```

`npm run dev` abre apenas uma prévia da interface no navegador. A execução do CLI funciona no aplicativo Tauri.

No CachyOS/Arch, a reprodução do feedback por voz no WebView requer `gst-plugins-good` (fornece `autoaudiosink`): `sudo pacman -S --needed gst-plugins-good`. Reinicie o ACAMP após instalar. O Piper e os dados de fonetização seguem empacotados com o aplicativo; veja [estudo inteligente](docs/estudo-inteligente.md#leitura-do-feedback-por-voz).

## Escolher um agente

Abra **Configurar agente** e selecione Codex CLI, Claude Code, NVIDIA API, Antigravity ou Gemini. Para usar um CLI, instale-o e autentique-o antes de abrir o aplicativo. Para usar a NVIDIA, selecione **NVIDIA API**, cole a chave na primeira configuração, clique em **Testar conexão** e escolha um modelo de chat no catálogo.

No Linux, o modo automático com argumentos em branco procura Codex e Claude Code antes de Antigravity e Gemini. Também é possível informar um caminho completo. Consulte [configuração dos agentes](docs/agentes.md).

Para verificar uma resposta real da NVIDIA antes de abrir o aplicativo, veja o [teste pelo terminal](docs/agentes.md#teste-real-da-resposta-nvidia-pelo-terminal).
