use super::*;
use crate::quiz_questions::{normalized, parse_batch, BATCH_SIZE};
use serde_json::{json, Value};
use std::collections::HashSet;

fn exercises() -> Vec<Value> {
    vec![
        json!({"kind":"single","options":["a","b","c","d"],"correctIndex":1,"wrongExplanations":["erro A","","erro C","erro D"]}),
        json!({"kind":"multiple","options":["a","b","c","d"],"correctIndices":[0,2]}),
        json!({"kind":"boolean","correct":false}),
        json!({"kind":"matching","terms":["a","b","c","d"],"descriptions":["B","A","C","D"],"correctPairs":[1,0,2,3]}),
        json!({"kind":"ordering","items":["b","a","c","d"],"correctOrder":[1,0,2,3]}),
        json!({"kind":"open","expectedAnswer":"Uma resposta de referência"}),
    ]
}

pub(super) fn generated_json() -> Value {
    json!({
        "questions": exercises().into_iter().enumerate().map(|(index, exercise)| json!({
            "topic": "conceito",
            "prompt": format!("Questão {index}"),
            "reference": "Material",
            "explanation": "Motivo",
            "exercise": exercise
        })).collect::<Vec<_>>()
    })
}

fn parsed_questions(id: &str) -> Vec<Question> {
    parse_batch(&generated_json().to_string(), id, &HashSet::new()).unwrap()
}

fn batch(id: &str, level: u8, cursor: usize, xp: &[usize]) -> Batch {
    let questions = parsed_questions(id);
    let answers = xp
        .iter()
        .map(|points| {
            let mut feedback = questions[2].grade(Response::Boolean(false), None).unwrap();
            feedback.xp = *points;
            feedback
        })
        .collect();
    Batch {
        id: id.into(),
        level,
        questions,
        answers,
        cursor,
    }
}

#[test]
fn scores_all_formats_and_rejects_invalid_inputs() {
    let questions = parsed_questions("b1");
    let single = questions[0].grade(Response::Single(0), None).unwrap();
    assert_eq!(single.selected_explanation.as_deref(), Some("erro A"));
    assert_eq!(single.xp, 0);
    assert_eq!(
        questions[0].grade(Response::Single(1), None).unwrap().xp,
        10
    );
    assert_eq!(
        questions[1]
            .grade(Response::Multiple(vec![2, 0]), None)
            .unwrap()
            .xp,
        10
    );
    assert_eq!(
        questions[1]
            .grade(Response::Multiple(vec![0]), None)
            .unwrap()
            .xp,
        5
    );
    assert_eq!(
        questions[1]
            .grade(Response::Multiple(vec![0, 1]), None)
            .unwrap()
            .xp,
        0
    );
    assert!(questions[1]
        .grade(Response::Multiple(vec![0, 0]), None)
        .is_err());
    assert_eq!(
        questions[2]
            .grade(Response::Boolean(false), None)
            .unwrap()
            .xp,
        10
    );
    assert_eq!(
        questions[3]
            .grade(Response::Matching(vec![0, 1, 2, 3]), None)
            .unwrap()
            .xp,
        5
    );
    assert_eq!(
        questions[4]
            .grade(Response::Ordering(vec![1, 0, 2, 3]), None)
            .unwrap()
            .xp,
        10
    );
    assert!(questions[4]
        .grade(Response::Ordering(vec![0, 1, 4, 2]), None)
        .is_err());
    assert!(questions[5]
        .grade(Response::Open("resposta".into()), None)
        .is_err());
    for (assessment, expected) in [("correct", 10), ("partial", 5), ("incorrect", 0)] {
        let review = serde_json::from_value(json!({
            "assessment":assessment, "strengths":"Pontos fortes", "gaps":"Lacunas", "example":"Exemplo"
        })).unwrap();
        assert_eq!(
            questions[5]
                .grade(Response::Open("resposta".into()), Some(review))
                .unwrap()
                .xp,
            expected
        );
    }
}

#[test]
fn validates_batch_and_keeps_only_a_renderable_diagram() {
    let mut raw = generated_json();
    let diagram = json!({"layout":"flow","nodes":[{"label":"A"},{"label":"B"}],"description":"A segue para B"});
    raw["questions"][0]["diagram"] = json!({"layout":"externo","html":"<script>"});
    raw["questions"][2]["diagram"] = diagram.clone();
    raw["questions"][3]["diagram"] = diagram;
    let result = parse_batch(&raw.to_string(), "b1", &HashSet::new()).unwrap();
    let public: Vec<_> = result
        .iter()
        .map(|question| serde_json::to_value(question.public(false)).unwrap())
        .collect();
    assert!(public[0]["diagram"].is_null());
    assert!(public[2]["diagram"].is_null());
    assert_eq!(
        serde_json::to_value(result[2].public(true)).unwrap()["diagram"]["description"],
        "A segue para B"
    );
    assert!(public[3]["diagram"].is_null());
    for (index, secret) in [
        "correctIndex",
        "correctIndices",
        "correct",
        "correctPairs",
        "correctOrder",
        "expectedAnswer",
    ]
    .iter()
    .enumerate()
    {
        assert!(public[index]["exercise"].get(secret).is_none());
        assert!(public[index].get("explanation").is_none());
    }
    assert!(parse_batch(
        &raw.to_string(),
        "b2",
        &HashSet::from([normalized(" QUESTÃO 0 ")])
    )
    .is_err());
    raw["questions"][4]["exercise"]["correctOrder"] = json!([0, 0, 1, 3]);
    assert!(parse_batch(&raw.to_string(), "b2", &HashSet::new()).is_err());
    raw["questions"].as_array_mut().unwrap().pop();
    assert!(parse_batch(&raw.to_string(), "b2", &HashSet::new()).is_err());
}

#[test]
fn preserves_feedback_at_six_and_carries_xp_through_extra_lots() {
    let mut state = QuizState {
        batches: vec![batch("b1", 1, 5, &[10; 6])],
        ..QuizState::default()
    };
    let view = state.view();
    assert!(view.prepare_next);
    assert_eq!((view.level_question, view.xp), (6, 60));
    assert!(state.advance("b1", "b1-q6").is_err());
    assert_eq!(state.level_after(&state.batches[0]), Some(1));

    state.batches.push(batch("b2", 1, 0, &[]));
    assert!(state.view().next_ready);
    state.advance("b1", "b1-q6").unwrap();
    assert_eq!((state.view().level_question, state.view().xp), (7, 60));
    assert!(state.advance("b1", "b1-q6").is_err());

    state.batches[1] = batch("b2", 1, 5, &[10, 10, 0, 0, 0, 0]);
    assert_eq!((state.view().xp, state.view().level_answered), (80, 12));
    assert!(state.view().prepare_next);
    assert_eq!(state.view().next_level, None);

    state.batches[1].cursor = BATCH_SIZE;
    state.batches.push(batch("b3", 1, 5, &[0, 5, 5, 0, 0, 0]));
    assert_eq!((state.view().xp, state.view().next_level), (90, Some(2)));
    state.batches.push(batch("b4", 2, 0, &[]));
    state.advance("b3", "b3-q6").unwrap();
    assert_eq!(
        (
            state.view().level,
            state.view().level_question,
            state.view().xp
        ),
        (2, 1, 0)
    );
}

#[test]
fn advanced_level_finishes_without_another_generation() {
    let mut state = QuizState {
        batches: vec![batch("b1", 3, 6, &[10; 6]), batch("b2", 3, 5, &[10; 6])],
        ..QuizState::default()
    };
    assert!(!state.view().prepare_next);
    assert!(!state.view().completed);
    state.advance("b2", "b2-q6").unwrap();
    assert!(state.view().completed);
    assert_eq!(state.view().xp, 120);
}

#[test]
fn resumes_old_round_and_replaces_history_atomically() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("subject.json");
    let legacy = json!({"rounds":[{"id":"r1","cursor":0,"questions":[{
        "id":"q1","topic":"frações","prompt":"Qual?","options":["a","b","c","d"],
        "correctIndex":1,"correctExplanation":"porque b","wrongExplanations":["a erra","","c erra","d erra"],"reference":"a.pdf"
    }],"answers":[{"questionId":"q1","selectedIndex":0,"correct":false}]}]});
    fs::write(&path, legacy.to_string()).unwrap();
    let mut state = read_state(&path).unwrap();
    assert!(state.view().legacy);
    assert_eq!(
        state
            .view()
            .feedback
            .unwrap()
            .selected_explanation
            .as_deref(),
        Some("a erra")
    );
    state.advance("r1", "q1").unwrap();
    state.batches.push(batch("b1", 1, 0, &[10]));
    write_state(&path, &state).unwrap();

    let restored = read_state(&path).unwrap();
    assert_eq!(restored.view().xp, 10);
    assert!(restored.active_question("b1", "b1-q1").unwrap().1);
    assert_eq!(restored.rounds[0].answers[0].selected_index, 0);
    let other = directory.path().join("other.json");
    write_state(&other, &QuizState::default()).unwrap();
    remove_if_present(&path).unwrap();
    remove_if_present(&path).unwrap();
    assert!(!path.exists());
    assert!(other.exists());
}

#[test]
fn retries_keep_the_first_feedback_and_credit_xp_once() {
    let mut state = QuizState {
        batches: vec![batch("b1", 1, 0, &[])],
        ..QuizState::default()
    };
    let (question, _) = state.active_question("b1", "b1-q1").unwrap();
    let correct = question.grade(Response::Single(1), None).unwrap();
    let incorrect = question.grade(Response::Single(2), None).unwrap();
    assert!(state
        .record_feedback("b1", question.id.clone(), correct)
        .unwrap());
    assert!(!state.record_feedback("b1", question.id, incorrect).unwrap());
    let view = state.view();
    assert_eq!((view.level_answered, view.xp), (1, 10));
    assert!(matches!(
        view.feedback.unwrap().submitted,
        Response::Single(1)
    ));
}

#[test]
fn reveals_answer_diagram_only_after_saving_feedback() {
    let mut state = QuizState {
        batches: vec![batch("b1", 1, 0, &[])],
        ..QuizState::default()
    };
    let mut raw = generated_json();
    raw["questions"][0]["exercise"]["options"][1] = json!("Simetria complexa");
    raw["questions"][0]["diagram"] = json!({
        "layout":"comparison",
        "nodes":[{"label":"Simetria icosaédrica"},{"label":"Simetria complexa","detail":"Formas esféricas"}],
        "description":"Comparação de simetrias"
    });
    state.batches[0].questions = parse_batch(&raw.to_string(), "b1", &HashSet::new()).unwrap();
    assert!(state.view().question.unwrap().diagram.is_none());
    let (question, _) = state.active_question("b1", "b1-q1").unwrap();
    let feedback = question.grade(Response::Single(1), None).unwrap();
    state.record_feedback("b1", question.id, feedback).unwrap();
    assert!(state.view().question.unwrap().diagram.is_some());

    raw["questions"][0]["diagram"]["layout"] = json!("flow");
    let flow = parse_batch(&raw.to_string(), "b2", &HashSet::new()).unwrap();
    assert!(flow[0].public(false).diagram.is_none());
    raw["questions"][0]["diagram"]["nodes"][1]["label"] = json!("Partícula B");
    let safe = parse_batch(&raw.to_string(), "b3", &HashSet::new()).unwrap();
    assert!(safe[0].public(false).diagram.is_some());
}
