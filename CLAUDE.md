# Projeto: App de estudo estilo Thea.study (nome a definir)

## Visão geral
App pessoal (uso do casal, não produto comercial por ora) que recebe uma
fonte de estudo — link do YouTube ou documento — processa com uma LLM e
gera material de estudo estruturado: cards, quiz, resumos e planos de
estudo. O backend entrega isso como JSON e o frontend renderiza de forma
bonita para o usuário.

## Problema identificado
A extração de legendas de vídeos do YouTube via bibliotecas não-oficiais
(`youtube-transcript-api` e similares) estava falhando e o IP usado para
rodar o backend levou um block do YouTube.

Causa raiz: o YouTube bane agressivamente faixas de IP de datacenter
(AWS, GCP, Azure, qualquer VPS) quando detecta chamadas automatizadas ao
endpoint interno de legendas (`timedtext`). Funciona local, mas quebra em
produção/cloud.

## Decisão de arquitetura para extração de conteúdo do YouTube
Abordagens consideradas:
1. Proxy residencial (não datacenter) com `youtube-transcript-api` —
   funciona, mas tem custo recorrente e complexidade operacional.
2. APIs comerciais de transcrição (Supadata, SearchAPI, ScrapingDog,
   transcriptapi.com, Apify) — resolvem o bloqueio, mas custo por uso;
   faz mais sentido para produto com escala/terceiros.
3. YouTube Data API v3 oficial (`captions.download`) — descartada: exige
   OAuth e só funciona para vídeos do próprio canal do usuário, não serve
   para vídeos de terceiros.
4. **Transcrição local via Whisper (ESCOLHIDA)** — como o uso é só do
   casal (baixo volume, sem necessidade de escalar para terceiros), a
   rota escolhida foi:
   - Baixar o áudio do vídeo com `yt-dlp` (mais resistente a bloqueio
     simples do que bater direto no endpoint de legendas, pois usa o
     stream de mídia normal).
   - Transcrever localmente com **Whisper via GPU própria**, usando
     `faster-whisper` (CTranslate2) — mais rápido e mais econômico em
     VRAM que o `whisper` original da OpenAI.
   - Essa abordagem também serve de fallback natural para vídeos sem
     legenda alguma, já que não depende de legenda pré-existente.

## Hardware disponível
GPU: **NVIDIA RTX 5050, 8GB VRAM** (arquitetura Blackwell, compute
capability `sm_120`).

### ⚠️ Atenção — compatibilidade Blackwell
GPUs RTX 50-series (`sm_120`) não são reconhecidas por builds antigos de
PyTorch/CUDA (ex.: CUDA 11.8/12.4, PyTorch < 2.7), causando erro do tipo
"no kernel image is available". Antes de instalar o ambiente:
- Usar **CUDA 12.8+**.
- Usar **PyTorch 2.7+** (ou build mais recente/nightly se o pip padrão
  ainda não tiver suporte estável a Blackwell).
- Se for usar `faster-whisper`, confirmar que a versão do **CTranslate2**
  por baixo já suporta `sm_120` — pegar sempre a versão mais recente do
  pacote, não seguir versões fixadas em tutoriais antigos.

### Escolha de modelo Whisper (dado 8GB VRAM)
- `medium` com `compute_type="float16"` no `faster-whisper`: uso
  aproximado de ~5GB VRAM, ótima qualidade para português, cabe
  confortável com margem para overhead do sistema. **Ponto de partida
  recomendado.**
- `large-v3` quantizado (`int8_float16` ou `int8`): qualidade um pouco
  melhor, mas aperta a VRAM disponível em 8GB — só migrar para essa
  opção se a qualidade do `medium` não for suficiente nos vídeos reais
  de uso.

## Arquitetura recomendada do pipeline
1. Usuário envia link do YouTube (ou documento).
2. Backend baixa o áudio com `yt-dlp`.
3. Worker transcreve localmente com `faster-whisper` na GPU.
4. Transcrição bruta é **cacheada por `video_id`** antes de ir para a
   LLM — evita reprocessar o mesmo vídeo e permite testar prompts
   diferentes sem rodar o Whisper de novo.
5. Transcrição vai para a LLM, que gera o JSON estruturado (cards, quiz,
   resumos, plano de estudo).
6. Frontend consome o JSON e renderiza a UI.

Como o passo de transcrição pode levar de segundos a minutos, esse
processamento deve ser **assíncrono** (fila simples + tabela de status é
suficiente para o volume de uso de duas pessoas; não precisa de
Celery/Redis). Frontend faz polling ou usa websocket para saber quando o
resultado está pronto.

## Próximos passos
- [ ] Validar ambiente CUDA/PyTorch compatível com a RTX 5050 antes de
      instalar `faster-whisper`.
- [ ] Script de teste: `yt-dlp` (baixar áudio) + `faster-whisper`
      (transcrever) para confirmar que a GPU é reconhecida e o pipeline
      básico funciona.
- [ ] Desenhar o worker assíncrono (download → transcrição → cache →
      LLM → JSON).
- [ ] Definir o schema do JSON que a LLM deve retornar (cards, quiz,
      resumos, plano de estudo) para o frontend consumir.
