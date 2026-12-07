//! Text-to-speech local via Piper, executado como sidecar do Tauri.
//!
//! O binário piper e o modelo de voz ficam em `src-tauri/binaries/`
//! e são empacotados pelo Tauri como recursos no build de produção.
//!
//! Layout esperado:
//!   binaries/piper{.exe}
//!   binaries/voices/pt_BR-faber-medium.onnx
//!   binaries/voices/pt_BR-faber-medium.onnx.json
//!   binaries/espeak-ng-data/phontab (e demais dados de fonetização)
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use tauri::Manager;

const VOICE_MODEL: &str = "pt_BR-faber-medium.onnx";

// A taxa do áudio pertence ao modelo. Um valor fixo altera velocidade e tom
// quando a voz é substituída por outra com amostragem diferente.
#[derive(serde::Deserialize)]
struct PiperVoiceConfig {
    audio: PiperAudioConfig,
}

#[derive(serde::Deserialize)]
struct PiperAudioConfig {
    sample_rate: u32,
}

fn voice_sample_rate(model: &Path) -> Result<u32, String> {
    let config_path = model.with_extension("onnx.json");
    let config_bytes = std::fs::read(&config_path).map_err(|e| {
        format!(
            "Não foi possível ler a configuração da voz {}: {e}",
            config_path.display()
        )
    })?;
    let config: PiperVoiceConfig = serde_json::from_slice(&config_bytes).map_err(|e| {
        format!(
            "Configuração da voz inválida em {}: {e}",
            config_path.display()
        )
    })?;
    if !(8_000..=192_000).contains(&config.audio.sample_rate) {
        return Err(format!(
            "Taxa de amostragem inválida em {}.",
            config_path.display()
        ));
    }
    Ok(config.audio.sample_rate)
}

/// Procura um pacote completo no resource_dir (produção) e no src-tauri/ (dev).
fn binaries_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let candidates = [
        app.path().resource_dir().ok().map(|d| d.join("binaries")),
        // Dev mode: o executável fica em target/debug/, subimos até src-tauri/binaries/
        std::env::current_exe()
            .ok()
            .and_then(|exe| exe.parent()?.parent()?.parent().map(|p| p.join("binaries"))),
        // Fallback: relativo ao diretório de trabalho (típico de `cargo tauri dev`)
        Some(PathBuf::from("binaries")),
        // Fallback explícito para a estrutura do projeto
        Some(PathBuf::from("src-tauri/binaries")),
    ];
    let piper_name = if cfg!(windows) { "piper.exe" } else { "piper" };
    for candidate in candidates.into_iter().flatten() {
        // Um pacote parcial (como uma cópia antiga do target/debug) não pode
        // ser escolhido só porque contém o executável: o Piper precisa do phontab.
        if candidate.join(piper_name).is_file()
            && candidate.join("espeak-ng-data").join("phontab").is_file()
        {
            return Ok(candidate);
        }
    }
    Err("Piper ou dados do eSpeak NG ausentes (espeak-ng-data/phontab). Reinstale o pacote de voz do ACAMP.".into())
}

fn piper_binary(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = binaries_dir(app)?;
    let name = if cfg!(windows) { "piper.exe" } else { "piper" };
    Ok(dir.join(name))
}

fn voice_model(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = binaries_dir(app)?;
    let model = dir.join("voices").join(VOICE_MODEL);
    if !model.is_file() || !model.with_extension("onnx.json").is_file() {
        return Err(format!(
            "Modelo de voz não encontrado em {}. Baixe em https://huggingface.co/rhasspy/piper-voices e coloque o par .onnx/.onnx.json em src-tauri/binaries/voices/.",
            model.display()
        ));
    }
    Ok(model)
}

/// Gera áudio WAV a partir de texto usando o Piper TTS local.
/// Retorna os bytes WAV brutos para o frontend reproduzir.
#[tauri::command]
pub(crate) async fn tts_speak(app: tauri::AppHandle, text: String) -> Result<Vec<u8>, String> {
    tauri::async_runtime::spawn_blocking(move || synthesize(&app, &text))
        .await
        .map_err(|e| format!("Falha interna no TTS: {e}"))?
}

fn synthesize(app: &tauri::AppHandle, text: &str) -> Result<Vec<u8>, String> {
    let text = text.trim();
    if text.is_empty() {
        return Err("Nenhum texto para sintetizar.".into());
    }
    let text: String = text.chars().take(2000).collect();

    let piper = piper_binary(app)?;
    let model = voice_model(app)?;
    let sample_rate = voice_sample_rate(&model)?;

    let bin_dir = piper.parent().unwrap_or(std::path::Path::new("."));
    let bin_dir = std::fs::canonicalize(bin_dir).unwrap_or_else(|_| bin_dir.to_path_buf());
    let mut cmd = Command::new(&piper);
    let espeak_data = bin_dir.join("espeak-ng-data");
    cmd.args([
        "--model",
        &model.to_string_lossy(),
        "--output-raw",
        "--espeak_data",
    ])
    .arg(&espeak_data)
    .stdin(Stdio::piped())
    .stdout(Stdio::piped())
    .stderr(Stdio::piped());
    cmd.env("ESPEAK_DATA_PATH", &espeak_data);
    #[cfg(unix)]
    {
        cmd.env("LD_LIBRARY_PATH", bin_dir);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }
    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Não foi possível iniciar o Piper: {e}"))?;

    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(text.as_bytes());
    }

    let output = child
        .wait_with_output()
        .map_err(|e| format!("Falha ao aguardar o Piper: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("O Piper terminou com erro: {stderr}"));
    }

    if output.stdout.is_empty() {
        return Err("O Piper não gerou áudio.".into());
    }

    Ok(pcm_to_wav(&output.stdout, sample_rate, 1, 16))
}

fn pcm_to_wav(pcm: &[u8], sample_rate: u32, channels: u16, bits_per_sample: u16) -> Vec<u8> {
    let byte_rate = sample_rate * channels as u32 * bits_per_sample as u32 / 8;
    let block_align = channels * bits_per_sample / 8;
    let data_size = pcm.len() as u32;
    let file_size = 36 + data_size;

    let mut wav = Vec::with_capacity(44 + pcm.len());
    wav.extend_from_slice(b"RIFF");
    wav.extend_from_slice(&file_size.to_le_bytes());
    wav.extend_from_slice(b"WAVE");
    wav.extend_from_slice(b"fmt ");
    wav.extend_from_slice(&16u32.to_le_bytes());
    wav.extend_from_slice(&1u16.to_le_bytes());
    wav.extend_from_slice(&channels.to_le_bytes());
    wav.extend_from_slice(&sample_rate.to_le_bytes());
    wav.extend_from_slice(&byte_rate.to_le_bytes());
    wav.extend_from_slice(&block_align.to_le_bytes());
    wav.extend_from_slice(&bits_per_sample.to_le_bytes());
    wav.extend_from_slice(b"data");
    wav.extend_from_slice(&data_size.to_le_bytes());
    wav.extend_from_slice(pcm);
    wav
}

#[tauri::command]
pub(crate) async fn tts_available(app: tauri::AppHandle) -> Result<bool, String> {
    Ok(voice_model(&app)
        .and_then(|model| voice_sample_rate(&model))
        .is_ok())
}

#[cfg(test)]
mod tests {
    use super::{pcm_to_wav, voice_sample_rate, VOICE_MODEL};

    #[test]
    fn wav_uses_the_selected_voices_sample_rate() {
        // A voz Faber usa 22.050 Hz; rotular o PCM como 16.000 Hz
        // tornaria a fala lenta e grave mesmo com síntese correta.
        let model = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("binaries/voices")
            .join(VOICE_MODEL);
        let sample_rate = voice_sample_rate(&model).expect("configuração da voz");
        assert_eq!(sample_rate, 22_050);

        let wav = pcm_to_wav(&[0, 0, 1, 0], sample_rate, 1, 16);
        assert_eq!(
            u32::from_le_bytes(wav[24..28].try_into().unwrap()),
            sample_rate
        );
    }
}
