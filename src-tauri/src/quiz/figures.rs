//! Armazena figuras por assunto e associa somente arquivos locais validados às questões.
use super::{generation::ensure_subject_available, quiz_lock, quiz_path};
use crate::study_material::StudyMaterial;
use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
};
use tauri::Manager;

const MAX_IMAGE: usize = 3_000_000;
const MAX_PDF_FIGURES: usize = 10;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PdfFigureSource {
    source_id: String,
    figures: Vec<PdfFigure>,
}

#[derive(Deserialize)]
struct PdfFigure {
    page: u8,
    jpeg: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct FigureCandidate {
    pub source_id: String,
    pub page: u8,
    pub file: String,
    pub context: String,
    #[serde(skip)]
    pub path: PathBuf,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct QuestionFigure {
    pub source_id: String,
    pub page: u8,
    pub adaptation_id: Option<String>,
    pub description: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LoadedFigure {
    data_url: String,
    adapted: bool,
}

pub(super) fn figure_dir(app: &tauri::AppHandle, subject_id: &str) -> Result<PathBuf, String> {
    quiz_path(app, subject_id)?;
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Falha ao localizar as figuras: {error}"))?
        .join("quiz-figures")
        .join(subject_id))
}

fn valid_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 80
        && id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
}

fn original_path(root: &Path, source_id: &str, page: u8) -> Option<PathBuf> {
    (valid_id(source_id) && (1..=80).contains(&page))
        .then(|| root.join("pdf").join(source_id).join(format!("{page}.jpg")))
}

fn adaptation_path(root: &Path, id: &str) -> Option<PathBuf> {
    valid_id(id).then(|| root.join("adapted").join(format!("{id}.img")))
}

pub(super) fn image_mime(bytes: &[u8]) -> Option<&'static str> {
    if bytes.len() > MAX_IMAGE {
        return None;
    }
    if bytes.starts_with(&[0xff, 0xd8, 0xff]) && bytes.ends_with(&[0xff, 0xd9]) {
        return Some("image/jpeg");
    }
    bytes
        .starts_with(b"\x89PNG\r\n\x1a\n")
        .then_some("image/png")
}

pub(super) fn read_image(path: &Path) -> Option<Vec<u8>> {
    let metadata = fs::metadata(path).ok()?;
    if !metadata.is_file() || metadata.len() > MAX_IMAGE as u64 {
        return None;
    }
    let bytes = fs::read(path).ok()?;
    image_mime(&bytes)?;
    Some(bytes)
}

fn store_image(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let directory = path.parent().ok_or("Pasta de figuras inválida.")?;
    fs::create_dir_all(directory)
        .map_err(|error| format!("Falha ao criar a pasta de figuras: {error}"))?;
    let mut pending = tempfile::NamedTempFile::new_in(directory)
        .map_err(|error| format!("Falha ao preparar a figura: {error}"))?;
    pending
        .write_all(bytes)
        .map_err(|error| format!("Falha ao gravar a figura: {error}"))?;
    pending
        .persist(path)
        .map(|_| ())
        .map_err(|error| format!("Falha ao salvar a figura: {error}"))
}

pub(super) fn store_adaptation(root: &Path, id: &str, bytes: &[u8]) -> Result<(), String> {
    let path = adaptation_path(root, id).ok_or("Identificador da figura inválido.")?;
    store_image(&path, bytes)
}

pub(super) fn remove_figures(app: &tauri::AppHandle, subject_id: &str) -> Result<(), String> {
    match fs::remove_dir_all(figure_dir(app, subject_id)?) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Não foi possível excluir as figuras: {error}")),
    }
}

#[tauri::command]
pub(crate) async fn store_pdf_figures(
    app: tauri::AppHandle,
    subject_id: String,
    source: PdfFigureSource,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = figure_dir(&app, &subject_id)?;
        let _guard = quiz_lock()?;
        ensure_subject_available(&quiz_path(&app, &subject_id)?)?;
        if source.figures.len() > MAX_PDF_FIGURES {
            return Err("Limite de figuras do PDF excedido.".into());
        }
        for figure in source.figures {
            let path = original_path(&root, &source.source_id, figure.page)
                .ok_or("Identificador de figura inválido.")?;
            if figure.jpeg.len() > 1_600_000 {
                return Err("A figura do PDF ultrapassa o limite de tamanho.".into());
            }
            let bytes = STANDARD
                .decode(figure.jpeg)
                .map_err(|_| "Figura do PDF inválida.")?;
            if image_mime(&bytes) != Some("image/jpeg") {
                return Err("Figura JPEG do PDF inválida.".into());
            }
            // As questões salvas continuam apontando para a versão original do recorte.
            if !path.is_file() {
                store_image(&path, &bytes)?;
            }
        }
        Ok(())
    })
    .await
    .map_err(|error| format!("Falha interna ao salvar figuras: {error}"))?
}

#[tauri::command]
pub(crate) async fn load_quiz_figure(
    app: tauri::AppHandle,
    subject_id: String,
    batch_id: String,
    question_id: String,
    original: Option<bool>,
) -> Result<LoadedFigure, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = figure_dir(&app, &subject_id)?;
        let _guard = quiz_lock()?;
        let state = super::read_state(&quiz_path(&app, &subject_id)?)?;
        let (question, _) = state.active_question(&batch_id, &question_id)?;
        let figure = question.figure.ok_or("Esta questão não tem uma figura.")?;
        load_figure(&root, &figure, original.unwrap_or(false))
    })
    .await
    .map_err(|error| format!("Falha interna ao abrir figura: {error}"))?
}

fn load_figure(
    root: &Path,
    figure: &QuestionFigure,
    original: bool,
) -> Result<LoadedFigure, String> {
    let adapted = figure
        .adaptation_id
        .as_deref()
        .filter(|_| !original)
        .and_then(|id| adaptation_path(root, id))
        .and_then(|path| read_image(&path));
    let was_adapted = adapted.is_some();
    let bytes = adapted
        .or_else(|| {
            original_path(root, &figure.source_id, figure.page).and_then(|path| read_image(&path))
        })
        .ok_or("A figura local desta questão não está disponível.")?;
    let mime = image_mime(&bytes).ok_or("O formato da figura não é compatível.")?;
    Ok(LoadedFigure {
        data_url: format!("data:{mime};base64,{}", STANDARD.encode(bytes)),
        adapted: was_adapted,
    })
}

/// Usa apenas fontes atualmente anexadas e acompanha o recorte com o texto da mesma página.
pub(super) fn catalog(root: &Path, sources: &[StudyMaterial]) -> Vec<FigureCandidate> {
    sources
        .iter()
        .filter(|source| source.kind == "file" && source.name.to_lowercase().ends_with(".pdf"))
        .filter_map(|source| Some((source.id.as_deref()?, source)))
        .filter(|(id, _)| valid_id(id))
        .flat_map(|(id, source)| {
            source
                .text
                .split("[Página ")
                .skip(1)
                .filter_map(move |page_text| {
                    let (page, text) = page_text.split_once(']')?;
                    let page = page.parse::<u8>().ok()?;
                    let path = original_path(root, id, page)?;
                    if !path.is_file() {
                        return None;
                    }
                    Some(FigureCandidate {
                        source_id: id.to_owned(),
                        page,
                        file: source.name.chars().take(120).collect(),
                        context: text.trim().chars().take(520).collect(),
                        path,
                    })
                })
        })
        .take(20)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_original_when_adaptation_is_unavailable_and_rejects_escaped_paths() {
        let directory = tempfile::tempdir().unwrap();
        let root = directory.path();
        let original = original_path(root, "pdf-1", 2).unwrap();
        let jpeg = &[0xff, 0xd8, 0xff, 0xff, 0xd9];
        store_image(&original, jpeg).unwrap();
        let figure = QuestionFigure {
            source_id: "pdf-1".into(),
            page: 2,
            adaptation_id: Some("b1-q1".into()),
            description: "Figura".into(),
        };
        assert!(!load_figure(root, &figure, false).unwrap().adapted);
        store_adaptation(root, "b1-q1", jpeg).unwrap();
        assert!(load_figure(root, &figure, false).unwrap().adapted);
        assert!(!load_figure(root, &figure, true).unwrap().adapted);
        assert!(original_path(root, "../no", 2).is_none());
        assert!(adaptation_path(root, "../../no").is_none());
    }
}
