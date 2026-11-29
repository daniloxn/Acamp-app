//! Armazena credenciais dos provedores da API sem expor seus valores ao frontend.
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager};

fn nvidia_key_path(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|directory| directory.join("nvidia-api-key"))
        .map_err(|_| "Não foi possível localizar o armazenamento da chave NVIDIA.".into())
}

fn read_saved_key(path: &Path) -> Result<Option<String>, String> {
    match fs::read_to_string(path) {
        Ok(key) => Ok(Some(key.trim().to_owned()).filter(|key| !key.is_empty())),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(_) => Err("Não foi possível ler a chave NVIDIA salva.".into()),
    }
}

pub(crate) fn nvidia_key(app: &AppHandle) -> Result<Option<String>, String> {
    let saved_key = read_saved_key(&nvidia_key_path(app)?)?;
    Ok(saved_key.or_else(|| {
        std::env::var("NVIDIA_API_KEY")
            .ok()
            .map(|key| key.trim().to_owned())
            .filter(|key| !key.is_empty())
    }))
}

#[tauri::command]
pub(crate) async fn has_nvidia_api_key(app: AppHandle) -> Result<bool, String> {
    Ok(nvidia_key(&app)?.is_some())
}

#[tauri::command]
pub(crate) async fn save_nvidia_api_key(app: AppHandle, api_key: String) -> Result<(), String> {
    write_key(&nvidia_key_path(&app)?, &api_key)
}

pub(crate) fn validate_key(api_key: &str) -> Result<&str, String> {
    let key = api_key.trim();
    if key.is_empty() || !key.bytes().all(|byte| byte.is_ascii_graphic()) {
        return Err("Informe uma chave NVIDIA válida, sem espaços.".into());
    }
    Ok(key)
}

fn write_key(path: &Path, api_key: &str) -> Result<(), String> {
    let key = validate_key(api_key)?;
    let directory = path.parent().ok_or("Pasta da chave NVIDIA indisponível.")?;
    fs::create_dir_all(directory)
        .map_err(|_| "Não foi possível preparar o armazenamento da chave NVIDIA.")?;
    // O arquivo temporário começa com acesso restrito (0600 no Unix).
    // A substituição atômica preserva a chave anterior se a gravação falhar.
    let mut pending_key = tempfile::NamedTempFile::new_in(directory)
        .map_err(|_| "Não foi possível preparar o arquivo da chave NVIDIA.")?;
    pending_key
        .write_all(key.as_bytes())
        .and_then(|()| pending_key.as_file().sync_all())
        .map_err(|_| "Não foi possível gravar a chave NVIDIA.")?;
    pending_key
        .persist(path)
        .map_err(|_| "Não foi possível finalizar o salvamento da chave NVIDIA.")?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{read_saved_key, write_key};

    #[test]
    fn persists_and_replaces_nvidia_key_without_overwriting_on_invalid_input() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("profile").join("nvidia-api-key");
        assert_eq!(read_saved_key(&path).unwrap(), None);
        write_key(&path, "  fixture-first  ").unwrap();
        assert_eq!(
            read_saved_key(&path).unwrap().as_deref(),
            Some("fixture-first")
        );
        write_key(&path, "fixture-next").unwrap();
        assert!(write_key(&path, "invalid key").is_err());
        assert_eq!(
            read_saved_key(&path).unwrap().as_deref(),
            Some("fixture-next")
        );

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            assert_eq!(path.metadata().unwrap().permissions().mode() & 0o777, 0o600);
        }
    }
}
