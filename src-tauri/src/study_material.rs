//! Seleciona trechos dos arquivos e do guia para atividades de revisão.
use serde::Deserialize;

#[derive(Deserialize)]
pub(crate) struct StudyMaterial {
    pub(crate) id: Option<String>,
    pub(crate) kind: String,
    pub(crate) name: String,
    pub(crate) text: String,
}

pub(crate) fn build_material(sources: &[StudyMaterial], guide: Option<&str>) -> Option<String> {
    let files: Vec<_> = sources
        .iter()
        .filter(|source| source.kind == "file" && !source.text.trim().is_empty())
        .take(5)
        .collect();
    if files.is_empty() {
        return None;
    }
    let mut material = String::new();
    if let Some(guide) = guide {
        let grounded = guide
            .split("## Complementos sugeridos")
            .next()
            .unwrap_or(guide);
        material.push_str(&format!(
            "Resumo do guia baseado no arquivo (confira os fatos com o material):\n{}\n\n",
            grounded.chars().take(7_000).collect::<String>()
        ));
    }
    let mut remaining = 11_000usize;
    for source in files {
        if remaining == 0 {
            break;
        }
        let excerpt: String = source.text.chars().take(remaining.min(5_000)).collect();
        remaining -= excerpt.chars().count();
        material.push_str(&format!(
            "Arquivo {}:\n{}\n\n",
            source.name.chars().take(120).collect::<String>(),
            excerpt
        ));
    }
    Some(material)
}
