//! Formatos, validação e correção de questões do Estudo Inteligente.
use crate::open_feedback::{Assessment, OpenFeedback};
use crate::quiz::figures::QuestionFigure;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

pub(super) const BATCH_SIZE: usize = 6;
pub(super) const ALL_FORMATS: &[&str] = &[
    "single", "multiple", "boolean", "matching", "ordering", "open",
];

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Question {
    pub id: String,
    #[serde(default)]
    pub figure: Option<QuestionFigure>,
    #[serde(flatten)]
    pub content: QuestionContent,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct QuestionContent {
    pub topic: String,
    pub prompt: String,
    pub reference: String,
    pub exercise: Exercise,
    pub explanation: String,
    #[serde(default, deserialize_with = "optional_diagram")]
    pub diagram: Option<Diagram>,
    #[serde(default, skip_serializing, deserialize_with = "optional_visual")]
    pub visual: Option<VisualRequest>,
}

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct VisualRequest {
    pub source_id: String,
    pub page: u8,
    pub mode: VisualMode,
    pub description: String,
}

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) enum VisualMode {
    Original,
    Adapted,
}

fn optional_visual<'de, D: serde::Deserializer<'de>>(
    deserializer: D,
) -> Result<Option<VisualRequest>, D::Error> {
    Ok(serde_json::from_value(serde_json::Value::deserialize(deserializer)?).ok())
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub(super) enum Exercise {
    Single {
        options: Vec<String>,
        correct_index: usize,
        wrong_explanations: Vec<String>,
    },
    Multiple {
        options: Vec<String>,
        correct_indices: Vec<usize>,
    },
    Boolean {
        correct: bool,
    },
    Matching {
        terms: Vec<String>,
        descriptions: Vec<String>,
        correct_pairs: Vec<usize>,
    },
    Ordering {
        items: Vec<String>,
        correct_order: Vec<usize>,
    },
    Open {
        expected_answer: String,
    },
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Diagram {
    layout: DiagramLayout,
    nodes: Vec<DiagramNode>,
    description: String,
}

// A versão textual continua disponível se apenas o diagrama vier malformado.
fn optional_diagram<'de, D: serde::Deserializer<'de>>(
    deserializer: D,
) -> Result<Option<Diagram>, D::Error> {
    Ok(serde_json::from_value(serde_json::Value::deserialize(deserializer)?).ok())
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
enum DiagramLayout {
    Flow,
    Comparison,
}

#[derive(Clone, Deserialize, Serialize)]
struct DiagramNode {
    label: String,
    #[serde(default)]
    detail: String,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(tag = "kind", content = "value", rename_all = "camelCase")]
pub(super) enum Response {
    Single(usize),
    Multiple(Vec<usize>),
    Boolean(bool),
    Matching(Vec<usize>),
    Ordering(Vec<usize>),
    Open(String),
}

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub(super) enum PublicExercise {
    Single {
        options: Vec<String>,
    },
    Multiple {
        options: Vec<String>,
    },
    Boolean,
    Matching {
        terms: Vec<String>,
        descriptions: Vec<String>,
    },
    Ordering {
        items: Vec<String>,
    },
    Open,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct PublicQuestion {
    pub id: String,
    pub topic: String,
    pub prompt: String,
    pub reference: String,
    pub exercise: PublicExercise,
    pub figure: Option<QuestionFigure>,
    pub diagram: Option<Diagram>,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Feedback {
    pub xp: usize,
    pub submitted: Response,
    pub solution: Response,
    pub explanation: String,
    pub selected_explanation: Option<String>,
    pub open_review: Option<OpenFeedback>,
}

impl Question {
    pub fn public(&self, answered: bool) -> PublicQuestion {
        let exercise = match &self.content.exercise {
            Exercise::Single { options, .. } => PublicExercise::Single {
                options: options.clone(),
            },
            Exercise::Multiple { options, .. } => PublicExercise::Multiple {
                options: options.clone(),
            },
            Exercise::Boolean { .. } => PublicExercise::Boolean,
            Exercise::Matching {
                terms,
                descriptions,
                ..
            } => PublicExercise::Matching {
                terms: terms.clone(),
                descriptions: descriptions.clone(),
            },
            Exercise::Ordering { items, .. } => PublicExercise::Ordering {
                items: items.clone(),
            },
            Exercise::Open { .. } => PublicExercise::Open,
        };
        PublicQuestion {
            id: self.id.clone(),
            topic: self.content.topic.clone(),
            prompt: self.content.prompt.clone(),
            reference: self.content.reference.clone(),
            exercise,
            figure: self.figure.clone(),
            diagram: self
                .content
                .diagram
                .as_ref()
                .filter(|diagram| answered || diagram.supports_unanswered(&self.content.exercise))
                .cloned(),
        }
    }

    pub fn grade(
        &self,
        submitted: Response,
        open_review: Option<OpenFeedback>,
    ) -> Result<Feedback, String> {
        let invalid = || "Resposta inválida para esta questão.".to_string();
        let mut selected_explanation = None;
        let (xp, solution) = match (&self.content.exercise, &submitted) {
            (
                Exercise::Single {
                    options,
                    correct_index,
                    wrong_explanations,
                },
                Response::Single(index),
            ) if *index < options.len() => {
                selected_explanation = wrong_explanations
                    .get(*index)
                    .filter(|text| !text.is_empty() && index != correct_index)
                    .cloned();
                (
                    xp_for(*index == *correct_index),
                    Response::Single(*correct_index),
                )
            }
            (
                Exercise::Multiple {
                    options,
                    correct_indices,
                },
                Response::Multiple(indices),
            ) if valid_indices(indices, options.len()) => {
                let xp = if indices.iter().all(|index| correct_indices.contains(index)) {
                    if indices.len() == correct_indices.len() {
                        10
                    } else {
                        5
                    }
                } else {
                    0
                };
                (xp, Response::Multiple(correct_indices.clone()))
            }
            (Exercise::Boolean { correct }, Response::Boolean(value)) => {
                (xp_for(value == correct), Response::Boolean(*correct))
            }
            (
                Exercise::Matching {
                    descriptions,
                    correct_pairs,
                    ..
                },
                Response::Matching(pairs),
            ) if permutation(pairs, descriptions.len()) => (
                positional_xp(pairs, correct_pairs),
                Response::Matching(correct_pairs.clone()),
            ),
            (
                Exercise::Ordering {
                    items,
                    correct_order,
                },
                Response::Ordering(order),
            ) if permutation(order, items.len()) => (
                positional_xp(order, correct_order),
                Response::Ordering(correct_order.clone()),
            ),
            (Exercise::Open { expected_answer }, Response::Open(text))
                if valid_open_response(text) =>
            {
                let review = open_review.as_ref().ok_or_else(invalid)?;
                let xp = match review.assessment {
                    Assessment::Correct => 10,
                    Assessment::Partial => 5,
                    Assessment::Incorrect => 0,
                };
                (xp, Response::Open(expected_answer.clone()))
            }
            _ => return Err(invalid()),
        };
        Ok(Feedback {
            xp,
            submitted,
            solution,
            explanation: self.content.explanation.clone(),
            selected_explanation,
            open_review,
        })
    }
}

pub(super) fn valid_open_response(text: &str) -> bool {
    !text.trim().is_empty() && text.encode_utf16().count() <= 6_000
}

fn xp_for(correct: bool) -> usize {
    if correct {
        10
    } else {
        0
    }
}

fn positional_xp(response: &[usize], solution: &[usize]) -> usize {
    let correct = response
        .iter()
        .zip(solution)
        .filter(|(actual, expected)| actual == expected)
        .count();
    if correct == solution.len() {
        10
    } else if correct * 2 >= solution.len() {
        5
    } else {
        0
    }
}

fn valid_indices(indices: &[usize], count: usize) -> bool {
    !indices.is_empty()
        && indices.iter().all(|index| *index < count)
        && indices.iter().collect::<HashSet<_>>().len() == indices.len()
}

fn permutation(indices: &[usize], count: usize) -> bool {
    indices.len() == count && valid_indices(indices, count)
}

pub(super) fn normalized(text: &str) -> String {
    text.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

fn distinct_text(entries: &[String], min: usize, max: usize) -> bool {
    (min..=max).contains(&entries.len())
        && entries.iter().all(|text| !text.trim().is_empty())
        && entries
            .iter()
            .map(|text| normalized(text))
            .collect::<HashSet<_>>()
            .len()
            == entries.len()
}

impl Exercise {
    pub fn format(&self) -> &'static str {
        match self {
            Self::Single { .. } => "single",
            Self::Multiple { .. } => "multiple",
            Self::Boolean { .. } => "boolean",
            Self::Matching { .. } => "matching",
            Self::Ordering { .. } => "ordering",
            Self::Open { .. } => "open",
        }
    }

    fn valid(&self) -> bool {
        match self {
            Self::Single {
                options,
                correct_index,
                wrong_explanations,
            } => {
                distinct_text(options, 4, 4)
                    && *correct_index < options.len()
                    && wrong_explanations.len() == options.len()
                    && wrong_explanations
                        .iter()
                        .enumerate()
                        .all(|(index, text)| index == *correct_index || !text.trim().is_empty())
            }
            Self::Multiple {
                options,
                correct_indices,
            } => {
                distinct_text(options, 4, 5)
                    && (2..options.len()).contains(&correct_indices.len())
                    && valid_indices(correct_indices, options.len())
            }
            Self::Boolean { .. } => true,
            Self::Matching {
                terms,
                descriptions,
                correct_pairs,
            } => {
                distinct_text(terms, 3, 5)
                    && distinct_text(descriptions, terms.len(), terms.len())
                    && permutation(correct_pairs, terms.len())
            }
            Self::Ordering {
                items,
                correct_order,
            } => distinct_text(items, 4, 6) && permutation(correct_order, items.len()),
            Self::Open { expected_answer } => !expected_answer.trim().is_empty(),
        }
    }

    /// Evita apresentar uma associação alinhada ou uma sequência já resolvida.
    fn avoid_sorted_solution(&mut self) {
        let (choices, solution) = match self {
            Self::Matching {
                descriptions,
                correct_pairs,
                ..
            } => (descriptions, correct_pairs),
            Self::Ordering {
                items,
                correct_order,
            } => (items, correct_order),
            _ => return,
        };
        if solution.iter().copied().eq(0..choices.len()) {
            choices.rotate_left(1);
            let count = choices.len();
            for index in solution {
                *index = (*index + count - 1) % count;
            }
        }
    }
}

impl Diagram {
    /// Quadros comparativos e esquemas que descrevem o gabarito pertencem à correção.
    fn supports_unanswered(&self, exercise: &Exercise) -> bool {
        if !matches!(self.layout, DiagramLayout::Flow) {
            return false;
        }
        match exercise {
            Exercise::Single {
                options,
                correct_index,
                ..
            } => options
                .get(*correct_index)
                .is_some_and(|answer| !self.mentions(answer)),
            Exercise::Multiple {
                options,
                correct_indices,
            } => correct_indices.iter().all(|index| {
                options
                    .get(*index)
                    .is_some_and(|answer| !self.mentions(answer))
            }),
            _ => false,
        }
    }

    fn mentions(&self, answer: &str) -> bool {
        let answer = diagram_words(answer);
        !answer.is_empty()
            && std::iter::once(self.description.as_str())
                .chain(
                    self.nodes
                        .iter()
                        .flat_map(|node| [node.label.as_str(), node.detail.as_str()]),
                )
                .any(|text| {
                    diagram_words(text)
                        .windows(answer.len())
                        .any(|words| words == answer)
                })
    }

    fn valid(&self) -> bool {
        (2..=5).contains(&self.nodes.len())
            && !self.description.trim().is_empty()
            && self.description.chars().count() <= 700
            && self.nodes.iter().all(|node| {
                !node.label.trim().is_empty()
                    && node.label.chars().count() <= 80
                    && node.detail.chars().count() <= 160
            })
    }
}

fn diagram_words(text: &str) -> Vec<String> {
    text.split(|character: char| !character.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .map(str::to_lowercase)
        .collect()
}

#[derive(Deserialize)]
struct GeneratedBatch {
    questions: Vec<QuestionContent>,
}

pub(super) fn parse_batch(
    raw: &str,
    batch_id: &str,
    previous: &HashSet<String>,
) -> Result<Vec<Question>, String> {
    let response = raw.trim();
    let json = response
        .strip_prefix("```json")
        .or_else(|| response.strip_prefix("```"))
        .and_then(|body| body.strip_suffix("```"))
        .unwrap_or(response);
    let generated: GeneratedBatch = serde_json::from_str(json)
        .map_err(|error| format!("A IA não devolveu questões no formato esperado: {error}"))?;
    if generated.questions.len() != BATCH_SIZE {
        return Err("A IA deve devolver exatamente seis questões. Tente novamente.".into());
    }
    let mut prompts = previous.clone();
    let mut has_diagram = false;
    generated
        .questions
        .into_iter()
        .enumerate()
        .map(|(index, mut content)| {
            content.topic = content.topic.trim().to_string();
            content.prompt = content.prompt.trim().to_string();
            if content.topic.is_empty()
                || content.prompt.is_empty()
                || content.explanation.trim().is_empty()
                || !content.exercise.valid()
            {
                return Err(format!(
                    "A questão {} veio incompleta ou com gabarito inválido.",
                    index + 1
                ));
            }
            if !prompts.insert(normalized(&content.prompt)) {
                return Err(format!(
                    "A questão {} repete um enunciado já usado.",
                    index + 1
                ));
            }
            content.exercise.avoid_sorted_solution();
            if content.diagram.as_ref().is_some_and(Diagram::valid) && !has_diagram {
                has_diagram = true;
            } else {
                content.diagram = None;
            }
            Ok(Question {
                id: format!("{batch_id}-q{}", index + 1),
                figure: None,
                content,
            })
        })
        .collect()
}
