//! Cliente de inferência NVIDIA. A credencial é lida pelo backend.
use serde_json::{json, Value};
use std::time::Duration;

const CHAT_ENDPOINT: &str = "https://integrate.api.nvidia.com/v1/chat/completions";

const MODELS_ENDPOINT: &str = "https://integrate.api.nvidia.com/v1/models";
const DEFAULT_TEST_MODEL: &str = "mistralai/mistral-large-4-1t-a52b";
const CONNECTION_TEST_MODELS: &[&str] = &[
    DEFAULT_TEST_MODEL,
    "google/gemma-3-4b-it",
    "google/gemma-3-12b-it",
];

fn client(timeout_seconds: u64) -> Result<reqwest::blocking::Client, String> {
    reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(timeout_seconds))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "Falha ao preparar a conexão com a NVIDIA.".into())
}

#[tauri::command]
pub(crate) async fn test_nvidia_connection(
    app: tauri::AppHandle,
    api_key: Option<String>,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let key = match api_key {
            Some(key) => crate::agent_credentials::validate_key(&key)?.to_owned(),
            None => {
                crate::agent_credentials::nvidia_key(&app)?.ok_or("Informe a chave NVIDIA API.")?
            }
        };
        test_connection(&key)
    })
    .await
    .map_err(|_| "Falha interna ao testar a conexão com a NVIDIA.".to_string())?
}

fn test_connection(key: &str) -> Result<Vec<String>, String> {
    let client = client(45)?;
    let catalog = client
        .get(MODELS_ENDPOINT)
        .bearer_auth(key)
        .send()
        .map_err(|_| "Falha ao consultar os modelos da NVIDIA.")?;
    check_connection_status(catalog.status())
        .map_err(|error| format!("Falha ao consultar o catálogo NVIDIA: {error}"))?;
    let models = model_ids(
        &catalog
            .json()
            .map_err(|_| "A NVIDIA devolveu um catálogo em formato desconhecido.")?,
    )?;
    // O catálogo é público e pode listar modelos sem rota de inferência ativa.
    // Confirma a credencial no chat e tenta outro modelo apenas se a rota não existir mais.
    for &model in CONNECTION_TEST_MODELS {
        if !models.iter().any(|id| id == model) {
            continue;
        }
        let probe = client
            .post(CHAT_ENDPOINT)
            .bearer_auth(key)
            .json(&json!({
                "model": model,
                "messages": [{"role": "user", "content": "OK"}],
                "max_tokens": 1,
                "stream": false
            }))
            .send()
            .map_err(|_| format!("Falha ao testar a chave no modelo {model}."))?;
        if matches!(probe.status().as_u16(), 404 | 410) {
            continue;
        }
        check_connection_status(probe.status())
            .map_err(|error| format!("Teste com {model}: {error}"))?;
        return Ok(models);
    }
    Err("Nenhum modelo de teste anunciado no catálogo tem um endpoint de chat disponível na NVIDIA.".into())
}

fn check_connection_status(status: reqwest::StatusCode) -> Result<(), String> {
    match status.as_u16() {
        200 => Ok(()),
        401 | 403 => Err("A NVIDIA recusou a chave ou o acesso ao modelo de teste.".into()),
        429 => Err("Limite de requisições da NVIDIA atingido. Tente novamente mais tarde.".into()),
        code => Err(format!(
            "O teste de conexão com a NVIDIA retornou HTTP {code}."
        )),
    }
}

fn is_model_id(model: &str) -> bool {
    !model.is_empty() && !model.chars().any(char::is_whitespace)
}

fn model_ids(catalog: &Value) -> Result<Vec<String>, String> {
    let entries = catalog["data"]
        .as_array()
        .ok_or("A NVIDIA devolveu um catálogo em formato desconhecido.")?;
    let mut models: Vec<String> = entries
        .iter()
        .filter_map(|entry| entry["id"].as_str())
        .filter(|model| is_model_id(model))
        .map(str::to_owned)
        .collect();
    models.sort_unstable();
    models.dedup();
    if models.is_empty() {
        return Err("A NVIDIA não retornou modelos disponíveis.".into());
    }
    Ok(models)
}

pub(crate) fn configured_key(app: &tauri::AppHandle, model: &str) -> Result<String, String> {
    if !is_model_id(model) {
        return Err("Selecione um modelo NVIDIA em Configurar agente.".into());
    }
    crate::agent_credentials::nvidia_key(app)?
        .ok_or_else(|| "Informe a chave NVIDIA API em Configurar agente.".into())
}

pub(crate) fn complete(
    app: &tauri::AppHandle,
    model: &str,
    transcript: &str,
) -> Result<String, String> {
    let key = configured_key(app, model)?;
    request_completion(&key, model, transcript, 4096)
}

/// Executa a inferência sem depender da janela nem do estado do Tauri.
fn request_completion(
    key: &str,
    model: &str,
    prompt: &str,
    max_tokens: u32,
) -> Result<String, String> {
    let client = client(180)?;
    let response = client
        .post(CHAT_ENDPOINT)
        .bearer_auth(key)
        .json(&json!({
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": max_tokens,
            "stream": false
        }))
        .send()
        .map_err(|error| format!("Falha na conexão com a NVIDIA: {error}"))?;
    match response.status().as_u16() {
        200 => {}
        401 | 403 => return Err("A NVIDIA recusou a credencial ou o acesso ao modelo.".into()),
        404 => {
            return Err("Modelo NVIDIA indisponível. Confira o identificador configurado.".into())
        }
        429 => {
            return Err(
                "Limite de requisições da NVIDIA atingido. Tente novamente mais tarde.".into(),
            )
        }
        status => {
            return Err(format!(
                "A NVIDIA retornou HTTP {status} para o modelo configurado."
            ))
        }
    }
    let completion: Value = response
        .json()
        .map_err(|_| "A NVIDIA devolveu uma resposta em formato desconhecido.".to_string())?;
    completion
        .pointer("/choices/0/message/content")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|answer| !answer.is_empty())
        .map(str::to_owned)
        .ok_or_else(|| "O modelo NVIDIA terminou sem retornar texto.".into())
}

#[cfg(test)]
mod tests {
    use super::{
        check_connection_status, is_model_id, model_ids, request_completion, test_connection,
        DEFAULT_TEST_MODEL,
    };
    use serde_json::json;

    #[test]
    #[ignore = "faz uma chamada real à NVIDIA e precisa de NVIDIA_API_KEY"]
    fn live_nvidia_llm_reply() {
        let key = std::env::var("NVIDIA_API_KEY").expect("Defina NVIDIA_API_KEY no ambiente.");
        let key = crate::agent_credentials::validate_key(&key).expect("Confira NVIDIA_API_KEY.");
        let model =
            std::env::var("NVIDIA_TEST_MODEL").unwrap_or_else(|_| DEFAULT_TEST_MODEL.to_owned());
        assert!(is_model_id(&model), "Confira NVIDIA_TEST_MODEL.");
        let prompt = "Olá! Em uma frase em português, explique por que revisar ajuda a aprender.";
        let reply =
            request_completion(key, &model, prompt, 512).expect("Falha na inferência NVIDIA");
        println!("Modelo: {model}\nMensagem: {prompt}\nResposta: {reply}");
    }

    #[test]
    #[ignore = "faz as chamadas reais do botão e precisa de NVIDIA_API_KEY"]
    fn live_nvidia_connection_button() {
        let key = std::env::var("NVIDIA_API_KEY").expect("Defina NVIDIA_API_KEY no ambiente.");
        let key = crate::agent_credentials::validate_key(&key).expect("Confira NVIDIA_API_KEY.");
        let models = test_connection(key).expect("Falha no fluxo de Testar conexão");
        assert!(!models.is_empty());
        println!("Conexão confirmada. {} modelos retornados.", models.len());
    }

    #[test]
    fn catalog_returns_sorted_unique_model_ids() {
        let catalog = json!({"data": [
            {"id": "vendor/z"}, {"id": "vendor/a"}, {"id": "vendor/z"}, {"id": ""}, {"other": 1}
        ]});
        assert_eq!(model_ids(&catalog).unwrap(), ["vendor/a", "vendor/z"]);
        assert!(model_ids(&json!({"data": []})).is_err());
        assert!(model_ids(&json!({"error": "unexpected"})).is_err());
    }

    #[test]
    fn authentication_probe_requires_a_completed_request() {
        for code in [202, 401, 403, 429, 500] {
            assert!(check_connection_status(reqwest::StatusCode::from_u16(code).unwrap()).is_err());
        }
        assert!(check_connection_status(reqwest::StatusCode::OK).is_ok());
    }
}
