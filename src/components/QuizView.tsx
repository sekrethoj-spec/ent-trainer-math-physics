import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  LayoutGrid,
  CheckCircle2,
} from 'lucide-react';
import type { ActiveSession, Dataset, Question, UserAnswer } from '../types';
import { isAnswerComplete } from '../lib/scoring';
import { QuestionCard } from './QuestionCard';
import { NavigatorSheet } from './NavigatorSheet';
import { ConfirmModal } from './ConfirmModal';

interface QuizViewProps {
  dataset: Dataset;
  session: ActiveSession;
  onUpdateAnswer: (
    questionId: string,
    answer: UserAnswer | ((prev: UserAnswer | undefined) => UserAnswer),
    autoCheck: boolean
  ) => void;
  onCheckCurrent: (questionId: string) => void;
  onNavigate: (nextIndex: number) => void;
  onToggleFlag: (questionId: string) => void;
  onTickTimer: () => void;
  onFinish: () => void;
  onExitHome: () => void;
}

function formatTimer(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function QuizView({
  dataset,
  session,
  onUpdateAnswer,
  onCheckCurrent,
  onNavigate,
  onToggleFlag,
  onTickTimer,
  onFinish,
  onExitHome,
}: QuizViewProps) {
  const [navOpen, setNavOpen] = useState(false);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);

  const questionsMap = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of dataset.questions) map.set(q.id, q);
    return map;
  }, [dataset.questions]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of dataset.subjects) map.set(s.key, s.shortTitle);
    return map;
  }, [dataset.subjects]);

  const sessionQuestions = useMemo(
    () =>
      session.questionIds
        .map((id) => questionsMap.get(id))
        .filter((q): q is Question => Boolean(q)),
    [session.questionIds, questionsMap]
  );

  const currentQuestion = sessionQuestions[session.currentIndex];
  const checkedSet = useMemo(
    () => new Set(session.checkedIds),
    [session.checkedIds]
  );
  const flaggedSet = useMemo(
    () => new Set(session.flaggedIds),
    [session.flaggedIds]
  );

  // Scroll to top when moving between questions
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [session.currentIndex]);

  // Exam countdown timer
  const timerActive = session.mode === 'exam' && session.remainingSec !== null;
  const timerExpired = timerActive && session.remainingSec === 0;

  useEffect(() => {
    if (!timerActive || timerExpired) return;
    const timer = window.setInterval(() => {
      onTickTimer();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timerActive, timerExpired, onTickTimer]);

  useEffect(() => {
    if (timerExpired) {
      onFinish();
    }
  }, [timerExpired, onFinish]);

  if (!currentQuestion) {
    return null;
  }

  const total = sessionQuestions.length;
  const currentAnswer = session.answers[currentQuestion.id];
  const isChecked = checkedSet.has(currentQuestion.id);
  const isFlagged = flaggedSet.has(currentQuestion.id);
  const isComplete = isAnswerComplete(currentQuestion, currentAnswer);
  const isExam = session.mode === 'exam';
  const isLast = session.currentIndex === total - 1;
  const progressPct = Math.round(((session.currentIndex + 1) / total) * 100);

  const answeredCount = sessionQuestions.filter((q) =>
    isAnswerComplete(q, session.answers[q.id])
  ).length;
  const unansweredCount = total - answeredCount;

  const contextText = currentQuestion.context_id
    ? dataset.contexts[currentQuestion.context_id]
    : undefined;

  const needsExplicitCheck =
    !isExam &&
    !isChecked &&
    (currentQuestion.type === 'multiple' || currentQuestion.type === 'matching');

  const handleAnswerChange = (
    val: UserAnswer | ((prev: UserAnswer | undefined) => UserAnswer)
  ) => {
    const autoCheck =
      !isExam &&
      (currentQuestion.type === 'single' || currentQuestion.type === 'context');
    onUpdateAnswer(currentQuestion.id, val, autoCheck);
  };

  const handleFinishClick = () => {
    if (isExam && unansweredCount > 0) {
      setConfirmFinishOpen(true);
    } else if (isExam) {
      setConfirmFinishOpen(true);
    } else {
      onFinish();
    }
  };

  const timerLow =
    isExam && session.remainingSec !== null && session.remainingSec <= 300;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="flex min-h-14 items-center justify-between gap-2 px-3">
          <button
            type="button"
            onClick={onExitHome}
            className="flex min-h-11 shrink-0 cursor-pointer select-none items-center gap-1 rounded-xl px-2.5 text-sm font-medium text-ink-secondary transition hover:bg-surface-muted hover:text-ink active:scale-95"
            aria-label="Вернуться на главную"
          >
            <ChevronLeft className="size-5" />
            <span className="hidden xs:inline">Меню</span>
          </button>

          <div className="flex min-w-0 flex-1 flex-col items-center">
            <span className="text-xs font-semibold text-ink">
              {session.currentIndex + 1} / {total}
            </span>
            <span className="truncate text-[11px] text-ink-muted">
              {isExam
                ? 'Экзамен'
                : session.mode === 'mistakes'
                  ? 'Работа над ошибками'
                  : 'Тренировка'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {isExam && session.remainingSec !== null && (
              <span
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold tabular-nums ${
                  timerLow
                    ? 'bg-err-soft text-err'
                    : 'bg-surface border border-line text-ink'
                }`}
                aria-label="Оставшееся время"
              >
                <Clock className="size-3.5" />
                {formatTimer(session.remainingSec)}
              </span>
            )}
            {isExam && (
              <button
                type="button"
                onClick={() => onToggleFlag(currentQuestion.id)}
                className={`flex size-10 cursor-pointer items-center justify-center rounded-xl transition active:scale-95 ${
                  isFlagged
                    ? 'bg-warn-soft text-warn'
                    : 'text-ink-secondary hover:bg-surface-muted'
                }`}
                aria-label={isFlagged ? 'Снять отметку' : 'Отметить вопрос'}
                title="Отметить для проверки"
              >
                <Flag className={`size-4 ${isFlagged ? 'fill-current' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              className="flex size-10 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition hover:bg-surface-muted hover:text-ink active:scale-95"
              aria-label="Открыть навигацию по вопросам"
              title="Все вопросы"
            >
              <LayoutGrid className="size-5" />
            </button>
          </div>
        </div>

        {/* Thin progress bar */}
        <div className="h-1 w-full bg-surface-muted">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Main Question Body */}
      <main className="animate-enter flex-1 px-4 py-4" key={currentQuestion.id}>
        <QuestionCard
          question={currentQuestion}
          contextText={contextText}
          answer={currentAnswer}
          revealed={!isExam && isChecked}
          locked={!isExam && isChecked}
          onChange={handleAnswerChange}
          subjectLabel={
            session.subject === 'all' || session.mode === 'mistakes'
              ? subjectMap.get(currentQuestion.subject)
              : undefined
          }
          defaultContextOpen={true}
        />
      </main>

      {/* Sticky Bottom Thumb-Zone Navigation */}
      <footer className="sticky bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={session.currentIndex === 0}
            onClick={() => onNavigate(session.currentIndex - 1)}
            className="flex min-h-12 w-14 shrink-0 cursor-pointer select-none items-center justify-center rounded-xl border border-line bg-surface text-ink transition hover:bg-surface-muted active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Предыдущий вопрос"
          >
            <ChevronLeft className="size-5" />
          </button>

          {needsExplicitCheck ? (
            <button
              type="button"
              disabled={!isComplete}
              onClick={() => onCheckCurrent(currentQuestion.id)}
              className="flex min-h-12 flex-1 cursor-pointer select-none items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white transition hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-ink-muted"
            >
              <CheckCircle2 className="size-4" />
              Проверить ответ
            </button>
          ) : isLast ? (
            <button
              type="button"
              onClick={handleFinishClick}
              className="flex min-h-12 flex-1 cursor-pointer select-none items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white transition hover:bg-accent-hover active:scale-[0.98]"
            >
              Завершить тест
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate(session.currentIndex + 1)}
              className={`flex min-h-12 flex-1 cursor-pointer select-none items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.98] ${
                isChecked || isComplete
                  ? 'bg-accent text-white hover:bg-accent-hover'
                  : 'border border-line-strong bg-surface text-ink hover:bg-surface-muted'
              }`}
            >
              Далее
              <ChevronRight className="size-4" />
            </button>
          )}
        </div>
      </footer>

      {/* Navigator Bottom Sheet */}
      <NavigatorSheet
        open={navOpen}
        mode={session.mode}
        questions={sessionQuestions}
        currentIndex={session.currentIndex}
        answers={session.answers}
        checkedIds={checkedSet}
        flaggedIds={flaggedSet}
        onSelectIndex={onNavigate}
        onFinish={handleFinishClick}
        onClose={() => setNavOpen(false)}
      />

      {/* Confirm finish modal for Exam mode */}
      <ConfirmModal
        open={confirmFinishOpen}
        title="Завершить экзамен?"
        description={
          unansweredCount > 0
            ? `Отвечено ${answeredCount} из ${total}. Без ответа осталось ${unansweredCount} ${
                unansweredCount === 1
                  ? 'задание'
                  : unansweredCount < 5
                    ? 'задания'
                    : 'заданий'
              }. После завершения вы увидите итоговый балл и разбор.`
            : `Вы ответили на все ${total} вопросов. Завершить тест и посмотреть результат?`
        }
        confirmLabel="Завершить и проверить"
        cancelLabel="Вернуться к тесту"
        onConfirm={() => {
          setConfirmFinishOpen(false);
          onFinish();
        }}
        onCancel={() => setConfirmFinishOpen(false)}
      />
    </div>
  );
}
