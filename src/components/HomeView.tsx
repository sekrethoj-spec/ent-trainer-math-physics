import {
  Atom,
  BookOpen,
  Calculator,
  ChevronRight,
  Clock,
  GraduationCap,
  Landmark,
  Layers,
  Play,
  RotateCcw,
  Shuffle,
  Sigma,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import type {
  ActiveSession,
  AttemptRecord,
  Dataset,
  QuizMode,
  StoredState,
  SubjectFilter,
  SubjectKey,
  VariantFilter,
} from '../types';

interface HomeViewProps {
  dataset: Dataset;
  state: StoredState;
  mode: QuizMode;
  onModeChange: (mode: QuizMode) => void;
  onVariantChange: (variant: VariantFilter) => void;
  onToggleShuffle: () => void;
  onStartQuiz: (subject: SubjectFilter) => void;
  onStartFullEnt: () => void;
  onStartMistakes: () => void;
  onResumeSession: () => void;
  onDiscardSession: () => void;
  onRequestReset: () => void;
}

const SUBJECT_ICON: Record<SubjectKey, typeof Landmark> = {
  history_kz: Landmark,
  reading_literacy: BookOpen,
  math_literacy: Calculator,
  mathematics: Sigma,
  physics: Atom,
};

function formatDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function HomeView({
  dataset,
  state,
  mode,
  onModeChange,
  onVariantChange,
  onToggleShuffle,
  onStartQuiz,
  onStartFullEnt,
  onStartMistakes,
  onResumeSession,
  onDiscardSession,
  onRequestReset,
}: HomeViewProps) {
  const variant = state.prefs.selectedVariant;
  const scopedQuestions =
    variant === 'all'
      ? dataset.questions
      : dataset.questions.filter((q) => q.variant === variant);

  const calcStats = (questionsList: typeof scopedQuestions) => {
    let answered = 0;
    let correct = 0;
    let wrong = 0;
    let earned = 0;
    let maxPoints = 0;

    for (const q of questionsList) {
      maxPoints += q.points;
      const res = state.results[q.id];
      if (res) {
        answered += 1;
        earned += res.earned;
        if (res.correct) correct += 1;
        else wrong += 1;
      }
    }

    const percent =
      questionsList.length > 0
        ? Math.round((correct / questionsList.length) * 100)
        : 0;

    return {
      total: questionsList.length,
      answered,
      correct,
      wrong,
      earned,
      maxPoints,
      percent,
    };
  };

  const overall = calcStats(scopedQuestions);
  const allWrongCount = state.wrongIds.length;
  const activeSession: ActiveSession | null = state.activeSession;
  const hasAnyProgress =
    Object.keys(state.results).length > 0 ||
    state.history.length > 0 ||
    state.wrongIds.length > 0 ||
    Boolean(activeSession);

  const examMinutes = Math.max(10, Math.round((overall.total * 120) / 60));

  return (
    <div className="animate-enter mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      {/* Header */}
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl bg-accent text-sm font-bold text-white">
              Е
            </span>
            <h1 className="text-xl font-bold tracking-tight text-ink">
              ЕНТ Тренажёр
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Математика + Физика • {dataset.meta.total_questions} заданий • локальный прогресс
          </p>
        </div>
      </header>

      {/* Active session resume banner */}
      {activeSession && (
        <section className="mb-4 rounded-2xl border border-accent-border bg-accent-soft p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                Незавершённая сессия
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                {activeSession.title}
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {activeSession.mode === 'exam'
                  ? 'Экзамен'
                  : activeSession.mode === 'mistakes'
                    ? 'Работа над ошибками'
                    : 'Тренировка'}{' '}
                • вопрос {activeSession.currentIndex + 1} из{' '}
                {activeSession.questionIds.length}
              </p>
            </div>
            <button
              type="button"
              onClick={onDiscardSession}
              className="shrink-0 cursor-pointer rounded-lg p-2 text-ink-muted transition hover:bg-white/70 hover:text-err"
              aria-label="Закрыть незавершённую сессию"
              title="Сбросить сессию"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onResumeSession}
            className="mt-3 flex min-h-12 w-full cursor-pointer select-none items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white transition hover:bg-accent-hover active:scale-[0.98]"
          >
            <Play className="size-4 fill-current" />
            Продолжить тест
          </button>
        </section>
      )}

      {/* Prominent Full ENT button (all 5 subjects, authentic Exam mode) */}
      <section className="mb-4">
        <button
          type="button"
          onClick={onStartFullEnt}
          className="flex min-h-18 w-full cursor-pointer select-none items-center justify-between gap-3 rounded-2xl bg-accent px-4 py-3.5 text-left text-white shadow-xs transition hover:bg-accent-hover active:scale-[0.99]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <GraduationCap className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-bold leading-tight">
                Пройти полный ЕНТ
              </p>
              <p className="mt-0.5 text-xs leading-snug text-white/85">
                {variant === 'all'
                  ? 'Все 5 предметов • случайный вариант • 120 вопр. • 4 ч'
                  : `Все 5 предметов • Вариант ${variant} • 120 вопр. • 4 ч`}
              </p>
            </div>
          </div>
          <ChevronRight className="size-5 shrink-0 text-white/85" />
        </button>
      </section>

      {/* Controls Card: Variant + Mode + Shuffle */}
      <section className="mb-4 rounded-2xl border border-line bg-surface p-4">
        <div className="mb-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Вариант
          </p>
          <div className="grid grid-cols-5 gap-1 rounded-xl bg-surface-muted p-1">
            {([1, 2, 3, 4, 'all'] as VariantFilter[]).map((v) => {
              const active = variant === v;
              return (
                <button
                  key={String(v)}
                  type="button"
                  onClick={() => onVariantChange(v)}
                  className={`min-h-11 cursor-pointer select-none rounded-lg px-1 text-xs font-medium transition active:scale-[0.98] sm:text-sm ${
                    active
                      ? 'bg-surface font-semibold text-ink shadow-xs'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {v === 'all' ? 'Все' : `Вар. ${v}`}
                </button>
              );
            })}
          </div>
          {variant === 'all' && (
            <p className="mt-1.5 text-[11px] text-ink-muted">
              Выбраны все 4 варианта ({dataset.meta.total_questions} заданий, {dataset.meta.max_score} баллов).
            </p>
          )}
        </div>

        <div className="mb-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Режим прохождения
          </p>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface-muted p-1">
            <button
              type="button"
              onClick={() => onModeChange('training')}
              className={`flex min-h-11 cursor-pointer select-none items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition active:scale-[0.98] ${
                mode === 'training' || mode === 'mistakes'
                  ? 'bg-surface font-semibold text-accent shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Тренировка
            </button>
            <button
              type="button"
              onClick={() => onModeChange('exam')}
              className={`flex min-h-11 cursor-pointer select-none items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition active:scale-[0.98] ${
                mode === 'exam'
                  ? 'bg-surface font-semibold text-accent shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Clock className="size-4" />
              Экзамен
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
            {mode === 'exam'
              ? 'Таймер, навигация по номерам, проверка и пояснения только после завершения.'
              : 'Ответ проверяется сразу после выбора, с правильным вариантом и пояснением.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleShuffle}
          role="switch"
          aria-checked={state.prefs.shuffle}
          className="flex min-h-12 w-full cursor-pointer select-none items-center justify-between rounded-xl border border-line px-3.5 text-sm font-medium text-ink transition hover:bg-surface-muted active:scale-[0.99]"
        >
          <span className="flex items-center gap-2.5">
            <Shuffle className="size-4 text-ink-secondary" />
            Перемешивать вопросы
          </span>
          <span
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              state.prefs.shuffle ? 'bg-accent' : 'bg-line-strong'
            }`}
          >
            <span
              className={`inline-block size-4.5 rounded-full bg-white shadow-xs transition-transform ${
                state.prefs.shuffle ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </span>
        </button>
      </section>

      {/* Mistakes shortcut */}
      {allWrongCount > 0 && (
        <button
          type="button"
          onClick={onStartMistakes}
          className="mb-4 flex min-h-14 w-full cursor-pointer select-none items-center justify-between rounded-2xl border border-err-border bg-err-soft px-4 py-3 text-left transition hover:bg-red-100/70 active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-err shadow-2xs">
              <AlertCircle className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                Работа над ошибками
              </p>
              <p className="text-xs text-ink-secondary">
                {allWrongCount}{' '}
                {allWrongCount === 1
                  ? 'задание ждёт разбора'
                  : allWrongCount < 5
                    ? 'задания ждут разбора'
                    : 'заданий ждут разбора'}
              </p>
            </div>
          </div>
          <ChevronRight className="size-5 shrink-0 text-err" />
        </button>
      )}

      {/* Full variant CTA card */}
      <section className="mb-4">
        <button
          type="button"
          onClick={() => onStartQuiz('all')}
          className="w-full cursor-pointer select-none rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-accent-border active:scale-[0.99]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Layers className="size-5" />
              </span>
              <div>
                <p className="text-base font-semibold text-ink">
                  {variant === 'all'
                    ? 'Все предметы (все 4 варианта)'
                    : `Все предметы — Вариант ${variant}`}
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {overall.total} заданий • {overall.maxPoints} макс. баллов
                  {mode === 'exam' ? ` • ${examMinutes} мин` : ''}
                </p>
              </div>
            </div>
            <ChevronRight className="mt-2 size-5 shrink-0 text-ink-muted" />
          </div>

          <div className="mt-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-ink-secondary">
                Освоено: <strong className="text-ink">{overall.correct}</strong> из {overall.total}
              </span>
              <span className="font-semibold text-accent">{overall.percent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${overall.percent}%` }}
              />
            </div>
          </div>
        </button>
      </section>

      {/* Subjects list */}
      <section className="mb-6">
        <h2 className="mb-2.5 px-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
          По предметам
        </h2>
        <div className="flex flex-col gap-2.5">
          {dataset.subjects.map((subj) => {
            const list = scopedQuestions.filter((q) => q.subject === subj.key);
            const stats = calcStats(list);
            const Icon = SUBJECT_ICON[subj.key];
            return (
              <button
                key={subj.key}
                type="button"
                onClick={() => onStartQuiz(subj.key)}
                className="flex min-h-16 w-full cursor-pointer select-none flex-col rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-accent-border active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-ink-secondary">
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-snug text-ink">
                        {subj.title}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {stats.total} вопр. • {stats.maxPoints} б.
                        {stats.wrong > 0 && (
                          <span className="ml-1.5 font-medium text-err">
                            • {stats.wrong} ош.
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="text-xs font-semibold text-ink-secondary">
                      {stats.correct}/{stats.total}
                    </span>
                    <ChevronRight className="size-4 text-ink-muted" />
                  </div>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${stats.percent}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent history */}
      {state.history.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2.5 px-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Последние попытки
          </h2>
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {state.history.slice(0, 5).map((item: AttemptRecord) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {item.title}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {item.mode === 'exam'
                      ? 'Экзамен'
                      : item.mode === 'mistakes'
                        ? 'Ошибки'
                        : 'Тренировка'}{' '}
                    • {formatDate(item.finishedAt)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold text-ink">
                    {item.earned}/{item.maxPoints}
                  </p>
                  <p
                    className={`text-xs font-medium ${
                      item.percent >= 70
                        ? 'text-ok'
                        : item.percent >= 40
                          ? 'text-warn'
                          : 'text-err'
                    }`}
                  >
                    {item.percent}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Footer & Reset */}
      <footer className="mt-auto pt-2 text-center">
        <p className="text-xs leading-relaxed text-ink-muted">
          Все данные сохраняются только в вашем браузере (localStorage).
        </p>
        {hasAnyProgress && (
          <button
            type="button"
            onClick={onRequestReset}
            className="mt-3 inline-flex min-h-11 cursor-pointer select-none items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium text-ink-muted transition hover:bg-err-soft hover:text-err active:scale-[0.98]"
          >
            <RotateCcw className="size-3.5" />
            Сбросить мой прогресс
          </button>
        )}
      </footer>
    </div>
  );
}
