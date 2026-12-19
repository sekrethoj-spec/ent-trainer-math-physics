import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import rawDataset from './data/questions.json';
import type {
  ActiveSession,
  AttemptRecord,
  AttemptSubjectBreakdown,
  CompletedSessionData,
  Dataset,
  EvaluationResult,
  Question,
  QuizMode,
  StoredState,
  SubjectFilter,
  SubjectKey,
  UserAnswer,
  VariantFilter,
} from './types';
import {
  appendHistoryRecord,
  applyQuestionResult,
  clearStoredState,
  loadState,
  saveState,
  setActiveSession,
} from './lib/storage';
import { evaluateQuestion, shuffleArray } from './lib/scoring';
import { HomeView } from './components/HomeView';
import { QuizView } from './components/QuizView';
import { ResultsView } from './components/ResultsView';
import { ConfirmModal } from './components/ConfirmModal';

const dataset = rawDataset as Dataset;

type Screen = 'home' | 'quiz' | 'results';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [state, setState] = useState<StoredState>(() => loadState());
  const [screen, setScreen] = useState<Screen>('home');
  const [selectedMode, setSelectedMode] = useState<QuizMode>('training');
  const [completed, setCompleted] = useState<CompletedSessionData | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const finishingRef = useRef(false);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const questionsById = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of dataset.questions) map.set(q.id, q);
    return map;
  }, []);

  const buildSessionTitle = useCallback(
    (variant: VariantFilter, subject: SubjectFilter, mode: QuizMode): string => {
      if (mode === 'mistakes') return 'Работа над ошибками';
      const variantLabel =
        variant === 'all' ? 'Все варианты' : `Вариант ${variant}`;
      if (subject === 'all') return `Полный тест • ${variantLabel}`;
      const found = dataset.subjects.find((s) => s.key === subject);
      return `${found?.title ?? subject} • ${variantLabel}`;
    },
    []
  );

  const startSessionWithQuestions = useCallback(
    (
      questionsList: Question[],
      mode: QuizMode,
      variant: VariantFilter,
      subject: SubjectFilter,
      customTitle?: string,
      forceNoShuffle = false
    ) => {
      if (questionsList.length === 0) return;

      const ordered =
        !forceNoShuffle && state.prefs.shuffle
          ? shuffleArray(questionsList)
          : questionsList;

      const timeLimitSec = mode === 'exam' ? ordered.length * 120 : null;
      const session: ActiveSession = {
        id: makeId('sess'),
        mode,
        variant,
        subject,
        title: customTitle ?? buildSessionTitle(variant, subject, mode),
        questionIds: ordered.map((q) => q.id),
        currentIndex: 0,
        answers: {},
        checkedIds: [],
        flaggedIds: [],
        startedAt: Date.now(),
        timeLimitSec,
        remainingSec: timeLimitSec,
      };

      finishingRef.current = false;
      setState((prev) => setActiveSession(prev, session));
      setCompleted(null);
      setScreen('quiz');
    },
    [state.prefs.shuffle, buildSessionTitle]
  );

  const handleStartQuiz = useCallback(
    (subject: SubjectFilter) => {
      const variant = state.prefs.selectedVariant;
      const filtered = dataset.questions.filter((q) => {
        const matchVariant = variant === 'all' || q.variant === variant;
        const matchSubject = subject === 'all' || q.subject === subject;
        return matchVariant && matchSubject;
      });
      startSessionWithQuestions(filtered, selectedMode, variant, subject);
    },
    [state.prefs.selectedVariant, selectedMode, startSessionWithQuestions]
  );

  const handleStartFullEnt = useCallback(() => {
    const selected = state.prefs.selectedVariant;
    const targetVariant: 1 | 2 | 3 | 4 =
      selected === 'all'
        ? (([1, 2, 3, 4] as const)[Math.floor(Math.random() * 4)])
        : selected;
    const list = dataset.questions.filter((q) => q.variant === targetVariant);
    // Authentic ENT order: all 5 subjects, Exam mode, 240 min (120 * 120s), no cross-subject shuffle
    startSessionWithQuestions(
      list,
      'exam',
      targetVariant,
      'all',
      `Полный ЕНТ • Вариант ${targetVariant}`,
      true
    );
  }, [state.prefs.selectedVariant, startSessionWithQuestions]);

  const handleStartMistakes = useCallback(() => {
    const wrongQuestions = state.wrongIds
      .map((id) => questionsById.get(id))
      .filter((q): q is Question => Boolean(q));
    if (wrongQuestions.length === 0) return;
    startSessionWithQuestions(
      wrongQuestions,
      'mistakes',
      'all',
      'all',
      `Работа над ошибками (${wrongQuestions.length})`
    );
  }, [state.wrongIds, questionsById, startSessionWithQuestions]);

  const handleRetryMistakesFromResults = useCallback(
    (ids: string[]) => {
      const list = ids
        .map((id) => questionsById.get(id))
        .filter((q): q is Question => Boolean(q));
      if (list.length === 0) return;
      startSessionWithQuestions(
        list,
        'mistakes',
        'all',
        'all',
        `Работа над ошибками (${list.length})`
      );
    },
    [questionsById, startSessionWithQuestions]
  );

  const handleRetryAllFromResults = useCallback(() => {
    if (!completed) return;
    const list = completed.questionIds
      .map((id) => questionsById.get(id))
      .filter((q): q is Question => Boolean(q));
    if (list.length === 0) return;
    const mode: QuizMode =
      completed.record.mode === 'exam' ? 'exam' : completed.record.mode;
    startSessionWithQuestions(
      list,
      mode,
      completed.record.variant,
      completed.record.subject,
      completed.record.title
    );
  }, [completed, questionsById, startSessionWithQuestions]);

  const handleUpdateAnswer = useCallback(
    (
      questionId: string,
      answerOrUpdater: UserAnswer | ((prev: UserAnswer | undefined) => UserAnswer),
      autoCheck: boolean
    ) => {
      setState((prev) => {
        const sess = prev.activeSession;
        if (!sess) return prev;

        const nextAnswer =
          typeof answerOrUpdater === 'function'
            ? answerOrUpdater(sess.answers[questionId])
            : answerOrUpdater;

        const nextAnswers = { ...sess.answers, [questionId]: nextAnswer };
        const checkedSet = new Set(sess.checkedIds);
        let nextState: StoredState = prev;

        if (autoCheck && !checkedSet.has(questionId)) {
          checkedSet.add(questionId);
          const q = questionsById.get(questionId);
          if (q) {
            const ev = evaluateQuestion(q, nextAnswer);
            nextState = applyQuestionResult(nextState, q.id, ev.earned, ev.maxPoints);
          }
        }

        return {
          ...nextState,
          activeSession: {
            ...sess,
            answers: nextAnswers,
            checkedIds: Array.from(checkedSet),
          },
        };
      });
    },
    [questionsById]
  );

  const handleCheckCurrent = useCallback(
    (questionId: string) => {
      setState((prev) => {
        const sess = prev.activeSession;
        if (!sess) return prev;
        if (sess.checkedIds.includes(questionId)) return prev;

        const q = questionsById.get(questionId);
        let nextState = prev;
        if (q) {
          const ev = evaluateQuestion(q, sess.answers[questionId]);
          nextState = applyQuestionResult(nextState, q.id, ev.earned, ev.maxPoints);
        }

        return {
          ...nextState,
          activeSession: {
            ...sess,
            checkedIds: [...sess.checkedIds, questionId],
          },
        };
      });
    },
    [questionsById]
  );

  const handleNavigate = useCallback((nextIndex: number) => {
    setState((prev) => {
      const sess = prev.activeSession;
      if (!sess) return prev;
      const clamped = Math.max(0, Math.min(sess.questionIds.length - 1, nextIndex));
      return {
        ...prev,
        activeSession: {
          ...sess,
          currentIndex: clamped,
        },
      };
    });
  }, []);

  const handleToggleFlag = useCallback((questionId: string) => {
    setState((prev) => {
      const sess = prev.activeSession;
      if (!sess) return prev;
      const set = new Set(sess.flaggedIds);
      if (set.has(questionId)) set.delete(questionId);
      else set.add(questionId);
      return {
        ...prev,
        activeSession: {
          ...sess,
          flaggedIds: Array.from(set),
        },
      };
    });
  }, []);

  const handleTickTimer = useCallback(() => {
    setState((prev) => {
      const sess = prev.activeSession;
      if (!sess || sess.mode !== 'exam' || sess.remainingSec === null) return prev;
      return {
        ...prev,
        activeSession: {
          ...sess,
          remainingSec: Math.max(0, sess.remainingSec - 1),
        },
      };
    });
  }, []);

  const handleFinishSession = useCallback(() => {
    if (finishingRef.current) return;
    finishingRef.current = true;

    const sess = state.activeSession;
    if (!sess) {
      setScreen('home');
      return;
    }

    const evaluations: Record<string, EvaluationResult> = {};
    const breakdownMap = new Map<SubjectKey, AttemptSubjectBreakdown>();

    let earned = 0;
    let maxPoints = 0;
    let correctCount = 0;
    let partialCount = 0;
    let wrongCount = 0;

    let nextState = state;
    const now = Date.now();

    for (const qId of sess.questionIds) {
      const q = questionsById.get(qId);
      if (!q) continue;

      const ev = evaluateQuestion(q, sess.answers[qId]);
      evaluations[qId] = ev;

      earned += ev.earned;
      maxPoints += ev.maxPoints;
      if (ev.correct) correctCount += 1;
      else if (ev.partial) partialCount += 1;
      else wrongCount += 1;

      // Update per-question stored progress for exam mode or any unchecked item
      if (sess.mode === 'exam' || !sess.checkedIds.includes(qId)) {
        if (sess.mode === 'exam' || ev.answered) {
          nextState = applyQuestionResult(nextState, qId, ev.earned, ev.maxPoints, now);
        }
      }

      const prevB = breakdownMap.get(q.subject) ?? {
        subject: q.subject,
        earned: 0,
        maxPoints: 0,
        correctCount: 0,
        totalCount: 0,
      };
      prevB.earned += ev.earned;
      prevB.maxPoints += ev.maxPoints;
      if (ev.correct) prevB.correctCount += 1;
      prevB.totalCount += 1;
      breakdownMap.set(q.subject, prevB);
    }

    const durationSec = Math.max(1, Math.round((now - sess.startedAt) / 1000));
    const percent = maxPoints > 0 ? Math.round((earned / maxPoints) * 100) : 0;

    const record: AttemptRecord = {
      id: makeId('att'),
      mode: sess.mode,
      variant: sess.variant,
      subject: sess.subject,
      title: sess.title,
      earned,
      maxPoints,
      percent,
      correctCount,
      partialCount,
      wrongCount,
      totalCount: sess.questionIds.length,
      durationSec,
      finishedAt: now,
      breakdown: dataset.subjects
        .map((s) => breakdownMap.get(s.key))
        .filter((b): b is AttemptSubjectBreakdown => Boolean(b)),
    };

    nextState = appendHistoryRecord(nextState, record);
    nextState = setActiveSession(nextState, null);

    setState(nextState);
    setCompleted({
      record,
      questionIds: sess.questionIds,
      answers: sess.answers,
      evaluations,
    });
    setScreen('results');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [state, questionsById]);

  const handleConfirmReset = useCallback(() => {
    const empty = clearStoredState();
    setState(empty);
    setCompleted(null);
    setScreen('home');
    setResetOpen(false);
  }, []);

  return (
    <>
      {screen === 'home' && (
        <HomeView
          dataset={dataset}
          state={state}
          mode={selectedMode}
          onModeChange={setSelectedMode}
          onVariantChange={(v) =>
            setState((prev) => ({
              ...prev,
              prefs: { ...prev.prefs, selectedVariant: v },
            }))
          }
          onToggleShuffle={() =>
            setState((prev) => ({
              ...prev,
              prefs: { ...prev.prefs, shuffle: !prev.prefs.shuffle },
            }))
          }
          onStartQuiz={handleStartQuiz}
          onStartFullEnt={handleStartFullEnt}
          onStartMistakes={handleStartMistakes}
          onResumeSession={() => {
            if (state.activeSession) {
              finishingRef.current = false;
              setScreen('quiz');
            }
          }}
          onDiscardSession={() =>
            setState((prev) => setActiveSession(prev, null))
          }
          onRequestReset={() => setResetOpen(true)}
        />
      )}

      {screen === 'quiz' && state.activeSession && (
        <QuizView
          dataset={dataset}
          session={state.activeSession}
          onUpdateAnswer={handleUpdateAnswer}
          onCheckCurrent={handleCheckCurrent}
          onNavigate={handleNavigate}
          onToggleFlag={handleToggleFlag}
          onTickTimer={handleTickTimer}
          onFinish={handleFinishSession}
          onExitHome={() => setScreen('home')}
        />
      )}

      {screen === 'results' && completed && (
        <ResultsView
          dataset={dataset}
          data={completed}
          onRetryMistakes={handleRetryMistakesFromResults}
          onRetryAll={handleRetryAllFromResults}
          onGoHome={() => setScreen('home')}
        />
      )}

      <ConfirmModal
        open={resetOpen}
        title="Сбросить весь прогресс?"
        description="Вся статистика, список ошибок, история попыток и незавершённая сессия будут удалены из этого браузера без возможности восстановления."
        confirmLabel="Сбросить"
        danger
        onConfirm={handleConfirmReset}
        onCancel={() => setResetOpen(false)}
      />
    </>
  );
}
