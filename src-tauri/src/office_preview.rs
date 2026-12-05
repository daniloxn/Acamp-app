//! Converte anexos Office locais em PDF temporário para leitura fiel no visualizador.
use base64::Engine;
use std::{fs, process::{Command, Stdio}, thread, time::{Duration, Instant}};

fn run_with_timeout(mut command: Command) -> Result<bool, String> {
    #[cfg(windows)]
    { use std::os::windows::process::CommandExt; command.creation_flags(0x08000000); }
    let mut child = command.stdout(Stdio::null()).stderr(Stdio::null()).spawn()
        .map_err(|error| format!("Não foi possível iniciar o conversor: {error}"))?;
    let deadline = Instant::now() + Duration::from_secs(45);
    loop {
        match child.try_wait() {
            Ok(Some(status)) => return Ok(status.success()),
            Ok(None) if Instant::now() < deadline => thread::sleep(Duration::from_millis(100)),
            Ok(None) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("A prévia demorou mais de 45 segundos para converter.".into());
            }
            Err(error) => return Err(format!("Falha ao aguardar o conversor: {error}")),
        }
    }
}

#[cfg(windows)]
fn convert_with_office(input: &std::path::Path, output: &std::path::Path, extension: &str) -> Result<bool, String> {
    let quoted_input = input.to_string_lossy().replace('\'', "''");
    let quoted_output = output.to_string_lossy().replace('\'', "''");
    let script = if extension == "docx" {
        format!("$ErrorActionPreference='Stop'; $app=New-Object -ComObject Word.Application; $app.Visible=$false; try {{$doc=$app.Documents.Open('{quoted_input}', $false, $true); try {{$doc.ExportAsFixedFormat('{quoted_output}',17)}} finally {{$doc.Close($false)}}}} finally {{$app.Quit()}}")
    } else {
        format!("$ErrorActionPreference='Stop'; $app=New-Object -ComObject PowerPoint.Application; try {{$deck=$app.Presentations.Open('{quoted_input}', $true, $false, $false); try {{$deck.SaveAs('{quoted_output}',32)}} finally {{$deck.Close()}}}} finally {{$app.Quit()}}")
    };
    let mut command = Command::new("powershell.exe");
    command.args(["-NoProfile", "-NonInteractive", "-Command", &script]);
    run_with_timeout(command)
}

#[tauri::command]
pub fn convert_office_preview(data: String, extension: String) -> Result<String, String> {
    if !matches!(extension.as_str(), "docx" | "pptx") { return Err("Formato de prévia inválido.".into()); }
    if data.len() > 21_000_000 { return Err("O arquivo é grande demais para a prévia.".into()); }
    let bytes = base64::engine::general_purpose::STANDARD.decode(data)
        .map_err(|_| "Não foi possível ler o arquivo Office.".to_string())?;
    if bytes.len() > 15 * 1024 * 1024 { return Err("O arquivo ultrapassa 15 MB.".into()); }
    let temporary = tempfile::tempdir().map_err(|error| error.to_string())?;
    let input = temporary.path().join(format!("material.{extension}"));
    let output = temporary.path().join("material.pdf");
    fs::write(&input, bytes).map_err(|error| error.to_string())?;
    #[cfg(windows)]
    let mut converted = convert_with_office(&input, &output, &extension).unwrap_or(false) && output.exists();
    #[cfg(not(windows))]
    let mut converted = false;
    let mut programs = vec![std::path::PathBuf::from("soffice"), std::path::PathBuf::from("libreoffice")];
    #[cfg(target_os = "linux")]
    if let Some(profile) = std::env::var_os("HOME") {
        programs.push(std::path::PathBuf::from(profile).join(".local/bin/soffice"));
    }
    for program in programs {
        if converted { break; }
        let mut command = Command::new(program);
        command.args(["--headless", "--convert-to", "pdf", "--outdir"])
            .arg(temporary.path()).arg(&input);
        if let Ok(success) = run_with_timeout(command) { if success && output.exists() { converted = true; break; } }
    }
    if !converted { return Err("Nenhum conversor Office disponível. Instale o LibreOffice ou, no Windows, o Word/PowerPoint para a prévia formatada.".into()); }
    let pdf = fs::read(output).map_err(|error| error.to_string())?;
    Ok(base64::engine::general_purpose::STANDARD.encode(pdf))
}
