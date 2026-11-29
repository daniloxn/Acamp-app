//! Execução por solicitação para os CLIs Codex e Claude Code.
use crate::cli::AgentKind;
use serde_json::Value;
use std::io::Write;
use std::process::{Command, Stdio};

pub(crate) fn complete(
    executable: &str,
    kind: AgentKind,
    options: &[String],
    transcript: &str,
) -> Result<String, String> {
    let mut command = Command::new(executable);
    if kind == AgentKind::Codex {
        command.args([
            "-a",
            "never",
            "exec",
            "--skip-git-repo-check",
            "--ephemeral",
        ]);
        command
            .args(options)
            .args(["--sandbox", "read-only", "--json", "-"]);
    } else {
        command.args(["--print", "--no-session-persistence", "--strict-mcp-config"]);
        command
            .args(options)
            .args(["--tools", "", "--output-format", "text"]);
    }
    let mut child = command
        .env_remove("NVIDIA_API_KEY")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|error| format!("Não foi possível iniciar '{executable}': {error}"))?;
    let mut input = child.stdin.take().expect("stdin configurado como pipe");
    // Drena a saída enquanto envia materiais grandes para evitar bloquear os dois pipes.
    let (output, input_result) = std::thread::scope(|scope| {
        let writer = scope.spawn(move || input.write_all(transcript.as_bytes()));
        (child.wait_with_output(), writer.join())
    });
    let output = output.map_err(|error| format!("Falha ao aguardar '{executable}': {error}"))?;
    if !output.status.success() {
        let diagnostics = String::from_utf8_lossy(&output.stderr);
        let stdout = String::from_utf8_lossy(&output.stdout);
        let detail = if diagnostics.trim().is_empty() {
            stdout.trim()
        } else {
            diagnostics.trim()
        };
        return Err(format!(
            "'{executable}' terminou com erro ({}). {}",
            output.status,
            detail.chars().take(2000).collect::<String>()
        ));
    }
    input_result
        .map_err(|_| "Falha interna ao enviar o contexto ao agente.".to_string())?
        .map_err(|error| format!("Falha ao enviar o contexto ao agente: {error}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let answer = if kind == AgentKind::Codex {
        codex_answer(&stdout)
    } else {
        stdout.trim().to_owned()
    };
    if answer.is_empty() {
        return Err(format!(
            "'{executable}' terminou sem retornar uma resposta de texto."
        ));
    }
    Ok(answer)
}

/// Extrai a mensagem final sem misturar progresso ou saídas de ferramentas ao texto.
fn codex_answer(stdout: &str) -> String {
    stdout
        .lines()
        .filter_map(|line| serde_json::from_str::<Value>(line).ok())
        .filter(|event| {
            event["type"] == "item.completed" && event["item"]["type"] == "agent_message"
        })
        .filter_map(|event| {
            event["item"]["text"]
                .as_str()
                .map(|text| text.trim().to_owned())
        })
        .filter(|text| !text.is_empty())
        .last()
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::codex_answer;

    #[test]
    fn extracts_final_codex_message_from_json_events() {
        let events = r##"{"type":"thread.started"}
{"type":"item.completed","item":{"type":"agent_message","text":"Vou analisar."}}
{"type":"item.completed","item":{"type":"command_execution","aggregated_output":"saída do comando"}}
{"type":"item.completed","item":{"type":"agent_message","text":"# Guia de estudo"}}
{"type":"turn.completed"}"##;
        assert_eq!(codex_answer(events), "# Guia de estudo");
        assert!(codex_answer(r#"{"type":"turn.completed"}"#).is_empty());
    }
}
