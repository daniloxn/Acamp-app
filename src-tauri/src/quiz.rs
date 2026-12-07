//! Sessão de estudo por assunto, com persistência local e geração de lotes em segundo plano.
mod figure_agent;
pub(crate) mod figures;
pub(crate) mod generation;

use crate::guide::{guide_cache_key, versioned_guide_cache_key, GUIDE_LOCK};
use crate::open_feedback::{assess_open_answer, OpenAnswer};
use crate::quiz_questions::{
    valid_open_response, Exercise, Feedback, PublicQuestion, Question, QuestionContent, Response,
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::{Mutex, MutexGuard},
};
use tauri::Manager;

const XP_TARGET: usize = 90;
const MIN_LEVEL_QUESTIONS: usize = 12;
const LAST_LEVEL: u8 = 3;
static QUIZ_LOCK: Mutex<()> = Mutex::new(());

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LegacyQuestion {
    id: String,
    topic: String,
    prompt: String,
    options: Vec<String>,
    correct_index: usize,
    correct_explanation: String,
    wrong_explanations: Vec<String>,
    reference: String,
}

impl LegacyQuestion {
    /// Traduz a questão antiga para a interface atual sem regravar o gabarito original.
    fn as_question(&self) -> Question {
        Question {
            id: self.id.clone(),
            figure: None,
            content: QuestionContent {
                topic: self.topic.clone(),
                prompt: self.prompt.clone(),
                reference: self.reference.clone(),
                explanation: self.correct_explanation.clone(),
                diagram: None,
                visual: None,
                exercise: Exercise::Single {
                    options: self.options.clone(),
                    correct_index: self.correct_index,
                    wrong_explanations: self.wrong_explanations.clone(),
                },
            },
        }
    }
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LegacyAnswer {
    question_id: String,
    selected_index: usize,
    correct: bool,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LegacyRound {
    id: String,
    questions: Vec<LegacyQuestion>,
    answers: Vec<LegacyAnswer>,
    cursor: usize,
}

#[derive(Serialize, Deserialize)]
struct Batch {
    id: String,
    level: u8,
    questions: Vec<Question>,
    answers: Vec<Feedback>,
    cursor: usize,
}

impl Batch {
    fn answered(&self) -> bool {
        self.answers.len() == self.questions.len()
    }
}

#[derive(Default, Serialize, Deserialize)]
struct QuizState {
    #[serde(default)]
    rounds: Vec<LegacyRound>,
    #[serde(default)]
    batches: Vec<Batch>,
}

#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct QuizView {
    batch_id: Option<String>,
    question: Option<PublicQuestion>,
    feedback: Option<Feedback>,
    level: u8,
    xp: usize,
    xp_target: usize,
    minimum_questions: usize,
    level_question: usize,
    level_answered: usize,
    batch_question: usize,
    batch_size: usize,
    legacy: bool,
    completed: bool,
    prepare_next: bool,
    next_ready: bool,
    next_level: Option<u8>,
}

#[derive(Default)]
struct LevelProgress {
    answered: usize,
    xp: usize,
}

impl LevelProgress {
    fn passed(&self) -> bool {
        self.answered >= MIN_LEVEL_QUESTIONS && self.xp >= XP_TARGET
    }
}

impl QuizState {
    fn active_legacy(&self) -> Option<&LegacyRound> {
        self.rounds
            .last()
            .filter(|round| round.cursor < round.questions.len())
    }

    fn active_batch_index(&self) -> Option<usize> {
        self.batches
            .iter()
            .position(|batch| batch.cursor < batch.questions.len())
    }

    fn progress(&self, level: u8) -> LevelProgress {
        self.batches
            .iter()
            .filter(|batch| batch.level == level)
            .fold(LevelProgress::default(), |mut progress, batch| {
                progress.answered += batch.answers.len();
                progress.xp += batch.answers.iter().map(|answer| answer.xp).sum::<usize>();
                progress
            })
    }

    /// Decide a dificuldade com o lote encerrado pelas respostas, mesmo com o feedback ainda visível.
    fn level_after(&self, batch: &Batch) -> Option<u8> {
        if !self.progress(batch.level).passed() {
            return Some(batch.level);
        }
        (batch.level < LAST_LEVEL).then_some(batch.level + 1)
    }

    fn view(&self) -> QuizView {
        if let Some(round) = self.active_legacy() {
            let question = round.questions[round.cursor].as_question();
            let feedback = round
                .answers
                .iter()
                .find(|answer| answer.question_id == question.id)
                .and_then(|answer| {
                    question
                        .grade(Response::Single(answer.selected_index), None)
                        .ok()
                });
            return QuizView {
                batch_id: Some(round.id.clone()),
                question: Some(question.public(feedback.is_some())),
                feedback,
                level_question: round.cursor + 1,
                batch_question: round.cursor + 1,
                batch_size: round.questions.len(),
                legacy: true,
                ..QuizView::default()
            };
        }

        let Some(batch_index) = self.active_batch_index() else {
            let progress = self.progress(LAST_LEVEL);
            return QuizView {
                level: if self.batches.is_empty() {
                    1
                } else {
                    LAST_LEVEL
                },
                xp: progress.xp,
                xp_target: XP_TARGET,
                minimum_questions: MIN_LEVEL_QUESTIONS,
                level_answered: progress.answered,
                completed: !self.batches.is_empty() && progress.passed(),
                ..QuizView::default()
            };
        };

        let batch = &self.batches[batch_index];
        let progress = self.progress(batch.level);
        let earlier_questions: usize = self.batches[..batch_index]
            .iter()
            .filter(|earlier| earlier.level == batch.level)
            .map(|earlier| earlier.questions.len())
            .sum();
        let next_batch = self.batches.get(batch_index + 1);
        let destination = batch.answered().then(|| self.level_after(batch)).flatten();
        let feedback = batch.answers.get(batch.cursor).cloned();
        QuizView {
            batch_id: Some(batch.id.clone()),
            question: Some(batch.questions[batch.cursor].public(feedback.is_some())),
            feedback,
            level: batch.level,
            xp: progress.xp,
            xp_target: XP_TARGET,
            minimum_questions: MIN_LEVEL_QUESTIONS,
            level_question: earlier_questions + batch.cursor + 1,
            level_answered: progress.answered,
            batch_question: batch.cursor + 1,
            batch_size: batch.questions.len(),
            legacy: false,
            completed: false,
            prepare_next: destination.is_some() && next_batch.is_none(),
            next_ready: next_batch.is_some(),
            next_level: destination.filter(|level| *level != batch.level),
        }
    }

    fn active_question(
        &self,
        batch_id: &str,
        question_id: &str,
    ) -> Result<(Question, bool), String> {
        if let Some(round) = self.active_legacy().filter(|round| round.id == batch_id) {
            let question = &round.questions[round.cursor];
            if question.id == question_id {
                let answered = round
                    .answers
                    .iter()
                    .any(|answer| answer.question_id == question_id);
                return Ok((question.as_question(), answered));
            }
        } else if let Some(index) = self.active_batch_index() {
            let batch = &self.batches[index];
            let question = &batch.questions[batch.cursor];
            if batch.id == batch_id && question.id == question_id {
                return Ok((question.clone(), batch.answers.len() > batch.cursor));
            }
        }
        Err("Esta questão não está mais ativa.".into())
    }

    fn advance(&mut self, batch_id: &str, question_id: &str) -> Result<(), String> {
        let (_, answered) = self.active_question(batch_id, question_id)?;
        if !answered {
            return Err("Responda à questão antes de avançar.".into());
        }
        if self.active_legacy().is_some() {
            self.rounds.last_mut().unwrap().cursor += 1;
        } else if let Some(index) = self.active_batch_index() {
            let batch = &self.batches[index];
            if batch.cursor + 1 == batch.questions.len()
                && self.level_after(batch).is_some()
                && self.batches.get(index + 1).is_none()
            {
                return Err("Aguarde a preparação do próximo lote.".into());
            }
            self.batches[index].cursor += 1;
        }
        Ok(())
    }

    fn record_feedback(
        &mut self,
        batch_id: &str,
        question_id: String,
        feedback: Feedback,
    ) -> Result<bool, String> {
        let (_, answered) = self.active_question(batch_id, &question_id)?;
        if answered {
            return Ok(false);
        }
        if self.active_legacy().is_some() {
            if let Response::Single(selected_index) = feedback.submitted {
                self.rounds.last_mut().unwrap().answers.push(LegacyAnswer {
                    question_id,
                    selected_index,
                    correct: feedback.xp == 10,
                });
            }
        } else if let Some(index) = self.active_batch_index() {
            self.batches[index].answers.push(feedback);
        }
        Ok(true)
    }
}

fn quiz_lock() -> Result<MutexGuard<'static, ()>, String> {
    QUIZ_LOCK
        .lock()
        .map_err(|_| "Histórico de estudo indisponível.".to_string())
}

fn quiz_path(app: &tauri::AppHandle, subject_id: &str) -> Result<PathBuf, String> {
    if subject_id.is_empty()
        || subject_id.len() > 80
        || !subject_id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
    {
        return Err("Identificador de assunto inválido.".into());
    }
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Falha ao localizar os dados do aplicativo: {error}"))?
        .join("quizzes")
        .join(format!("{subject_id}.json")))
}

fn remove_if_present(path: &Path) -> Result<(), String> {
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!(
            "Não foi possível apagar {}: {error}",
            path.display()
        )),
    }
}

#[tauri::command]
pub(crate) async fn delete_subject_data(
    app: tauri::AppHandle,
    subject_id: String,
    guide_file_name: Option<String>,
    guide_content: Option<String>,
    delete_guide_cache: bool,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let quiz = quiz_path(&app, &subject_id)?;
        let _quiz_guard = quiz_lock()?;
        let _guide_guard = GUIDE_LOCK
            .lock()
            .map_err(|_| "Armazenamento de guias indisponível.".to_string())?;
        if delete_guide_cache {
            if let (Some(name), Some(content)) = (guide_file_name, guide_content) {
                let dir = app.path().app_data_dir().map_err(|error| {
                    format!("Falha ao localizar os dados do aplicativo: {error}")
                })?;
                let guide_dir = dir.join("guides");
                for key in [
                    guide_cache_key(&name, &content),
                    versioned_guide_cache_key(&name, &content, 1),
                ] {
                    remove_if_present(&guide_dir.join(format!("{key}.md")))?;
                }
            }
        }
        figures::remove_figures(&app, &subject_id)?;
        remove_if_present(&quiz)?;
        generation::cancel_pending(&quiz)
    })
    .await
    .map_err(|error| format!("Falha interna ao apagar a matéria: {error}"))?
}

fn read_state(path: &Path) -> Result<QuizState, String> {
    match fs::read(path) {
        Ok(bytes) => serde_json::from_slice(&bytes)
            .map_err(|error| format!("O histórico de estudo está danificado: {error}")),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(QuizState::default()),
        Err(error) => Err(format!("Falha ao ler o histórico de estudo: {error}")),
    }
}

fn write_state(path: &Path, state: &QuizState) -> Result<(), String> {
    let parent = path.parent().ok_or("Caminho de armazenamento inválido.")?;
    fs::create_dir_all(parent)
        .map_err(|error| format!("Falha ao criar pasta de estudo: {error}"))?;
    let mut file = tempfile::NamedTempFile::new_in(parent)
        .map_err(|error| format!("Falha ao preparar o histórico: {error}"))?;
    serde_json::to_writer(&mut file, state)
        .map_err(|error| format!("Falha ao gravar o histórico: {error}"))?;
    file.flush()
        .and_then(|()| file.as_file().sync_all())
        .map_err(|error| format!("Falha ao gravar o histórico: {error}"))?;
    file.persist(path)
        .map(|_| ())
        .map_err(|error| format!("Falha ao finalizar o histórico: {error}"))
}

#[tauri::command]
pub(crate) async fn load_quiz_state(
    app: tauri::AppHandle,
    subject_id: String,
) -> Result<QuizView, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = quiz_path(&app, &subject_id)?;
        let _guard = quiz_lock()?;
        Ok(read_state(&path)?.view())
    })
    .await
    .map_err(|error| format!("Falha interna ao carregar o estudo: {error}"))?
}

#[tauri::command]
pub(crate) async fn answer_quiz_question(
    app: tauri::AppHandle,
    subject_id: String,
    batch_id: String,
    question_id: String,
    response: Response,
    program: String,
    args: String,
    mascot: Option<String>,
) -> Result<QuizView, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = quiz_path(&app, &subject_id)?;
        let guard = quiz_lock()?;
        let state = read_state(&path)?;
        let (question, answered) = state.active_question(&batch_id, &question_id)?;
        if answered {
            return Ok(state.view());
        }
        // A avaliação aberta não ocupa a trava de escrita durante a chamada ao agente.
        drop(guard);
        let open_review = match (&question.content.exercise, &response) {
            (Exercise::Open { expected_answer }, Response::Open(text))
                if valid_open_response(text) =>
            {
                Some(assess_open_answer(
                    &app,
                    OpenAnswer {
                        prompt: question.content.prompt.clone(),
                        expected_answer: expected_answer.clone(),
                        student_answer: text.clone(),
                    },
                    program,
                    args,
                    mascot.as_deref().unwrap_or("neutro"),
                )?)
            }
            _ => None,
        };
        let feedback = question.grade(response, open_review)?;
        let _guard = quiz_lock()?;
        let mut state = read_state(&path)?;
        if state.record_feedback(&batch_id, question_id, feedback)? {
            write_state(&path, &state)?;
        }
        Ok(state.view())
    })
    .await
    .map_err(|error| format!("Falha interna ao registrar resposta: {error}"))?
}

#[tauri::command]
pub(crate) async fn advance_quiz_question(
    app: tauri::AppHandle,
    subject_id: String,
    batch_id: String,
    question_id: String,
) -> Result<QuizView, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = quiz_path(&app, &subject_id)?;
        let _guard = quiz_lock()?;
        let mut state = read_state(&path)?;
        state.advance(&batch_id, &question_id)?;
        write_state(&path, &state)?;
        Ok(state.view())
    })
    .await
    .map_err(|error| format!("Falha interna ao avançar: {error}"))?
}

#[cfg(test)]
mod tests;
