import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Home,
  MinusCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { CompletedSessionData, Dataset, Question } from '../types';
import { formatAnswerSummary, formatCorrectAnswer } from '../lib/scoring';
import { MathText } from './MathText';

interface ResultsViewProps {
  dataset: Dataset;
  data: CompletedSessionData;
  onRetryMistakes: (wrongQuestionIds: string[]) => void;
  onRetryAll: () => void;
  onGoHome: () => void;
}

type ReviewFilter = 'all' | 'wrong' | 'correct';

const MATH_SUBJECTS = new Set(['mathematics', 'physics', 'math_literacy']);

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s} сек`;
  return `${m} мин ${String(s).padStart(2, '0')} сек`;
}

export function ResultsView({
  dataset,
  data,
  onRetryMistakes,
  onRetryAll,
  onGoHome,
}: ResultsViewProps) {
  const [filter, setFilter] = useState<ReviewFilter>(
    data.record.wrongCount + data.record.partialCount > 0 ? 'wrong' : 'all'
  );

  const questionsMap = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of dataset.questions) map.set(q.id, q);
    return map;
  }, [dataset.questions]);

  const subjectTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of dataset.subjects) map.set(s.key, s.title);
    return map;
  }, [dataset.subjects]);

  const reviewQuestions = useMemo(
    () =>
      data.questionIds
        .map((id) => questionsMap.get(id))
        .filter((q): q is Question => Boolean(q)),
    [data.questionIds, questionsMap]
  );

  const mistakeIds = useMemo(
    () =>
      reviewQuestions
        .filter((q) => !data.evaluations[q.id]?.correct)
        .map((q) => q.id),
    [reviewQuestions, data.evaluations]
  );

  const filteredQuestions = useMemo(() => {
    if (filter === 'wrong') {
      return reviewQuestions.filter((q) => !data.evaluations[q.id]?.correct);
    }
    if (filter === 'correct') {
      return reviewQuestions.filter((q) => data.evaluations[q.id]?.correct);
    }
    return reviewQuestions;
  }, [reviewQuestions, data.evaluations, filter]);

  const { record } = data;
  const accentTone =
    record.percent >= 75
      ? 'text-ok'
      : record.percent >= 45
        ? 'text-warn'
        : 'text-err';

  return (
    <div className="animate-enter mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      {/* Summary Score Card */}
      <section className="mb-4 rounded-2xl border border-line bg-surface p-5 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          {record.mode === 'exam'
            ? 'Итог экзамена'
            : record.mode === 'mistakes'
              ? 'Работа над ошибками'
              : 'Результат тренировки'}
        </p>
        <h1 className="mt-1 text-lg font-bold text-ink">{record.title}</h1>

        <div className="my-4 flex items-baseline justify-center gap-1.5">
          <span className={`text-5xl font-bold tracking-tight ${accentTone}`}>
            {record.earned}
          </span>
          <span className="text-xl font-medium text-ink-muted">
            / {record.maxPoints}
          </span>
        </div>

        <p className="text-sm font-medium text-ink-secondary">
          {record.percent}% от максимума • {formatDuration(record.durationSec)}
        </p>

        {/* Counters */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-surface-muted p-2.5 text-xs">
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-base font-bold text-ok">
              {record.correctCount}
            </span>
            <span className="text-ink-muted">Верно</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 border-x border-line">
            <span className="text-base font-bold text-warn">
              {record.partialCount}
            </span>
            <span className="text-ink-muted">Частично</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-base font-bold text-err">
              {record.wrongCount}
            </span>
            <span className="text-ink-muted">Ошибки</span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          {mistakeIds.length > 0 && (
            <button
              type="button"
              onClick={() => onRetryMistakes(mistakeIds)}
              className="flex min-h-12 w-full cursor-pointer select-none items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white transition hover:bg-accent-hover active:scale-[0.98]"
            >
              <AlertCircle className="size-4" />
              Работа над ошибками ({mistakeIds.length})
            </button>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRetryAll}
              className="flex min-h-12 cursor-pointer select-none items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink transition hover:bg-surface-muted active:scale-[0.98]"
            >
              <RotateCcw className="size-4" />
              Ещё раз
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="flex min-h-12 cursor-pointer select-none items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink transition hover:bg-surface-muted active:scale-[0.98]"
            >
              <Home className="size-4" />
              На главную
            </button>
          </div>
        </div>
      </section>

      {/* Subject breakdown */}
      {record.breakdown.length > 1 && (
        <section className="mb-4 rounded-2xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            По предметам
          </h2>
          <div className="flex flex-col gap-3">
            {record.breakdown.map((b) => {
              const pct =
                b.maxPoints > 0 ? Math.round((b.earned / b.maxPoints) * 100) : 0;
              return (
                <div key={b.subject}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">
                      {subjectTitleMap.get(b.subject) ?? b.subject}
                    </span>
                    <span className="font-semibold text-ink-secondary">
                      {b.earned}/{b.maxPoints} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Detailed review filter tabs */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Разбор заданий
          </h2>
        </div>

        <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl bg-surface-muted p-1">
          {(
            [
              ['wrong', `Ошибки (${mistakeIds.length})`],
              ['all', `Все (${reviewQuestions.length})`],
              ['correct', `Верные (${record.correctCount})`],
            ] as Array<[ReviewFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-10 cursor-pointer select-none rounded-lg px-2 text-xs font-semibold transition ${
                filter === key
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredQuestions.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-muted">
            В этой категории заданий нет.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredQuestions.map((q) => {
              const ev = data.evaluations[q.id];
              const enableMath = MATH_SUBJECTS.has(q.subject);
              const userText = formatAnswerSummary(q, data.answers[q.id]);
              const correctText = formatCorrectAnswer(q);

              return (
                <article
                  key={q.id}
                  className="rounded-2xl border border-line bg-surface p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold">
                      {ev?.correct ? (
                        <CheckCircle2 className="size-4 text-ok" />
                      ) : ev?.partial ? (
                        <MinusCircle className="size-4 text-warn" />
                      ) : (
                        <XCircle className="size-4 text-err" />
                      )}
                      <span
                        className={
                          ev?.correct
                            ? 'text-ok'
                            : ev?.partial
                              ? 'text-warn'
                              : 'text-err'
                        }
                      >
                        {ev?.earned ?? 0} / {q.points} б.
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {q.id}
                    </span>
                  </div>

                  <p className="text-sm font-semibold leading-snug text-ink">
                    <MathText text={q.question} enableMath={enableMath} />
                  </p>

                  <div className="mt-2.5 flex flex-col gap-1 text-xs">
                    <p className="text-ink-secondary">
                      Ваш ответ:{' '}
                      <strong
                        className={ev?.correct ? 'text-ok' : 'text-err'}
                      >
                        {userText}
                      </strong>
                    </p>
                    {!ev?.correct && (
                      <p className="text-ink-secondary">
                        Верный ответ:{' '}
                        <strong className="text-ok">{correctText}</strong>
                      </p>
                    )}
                  </div>

                  <div className="mt-2.5 rounded-xl bg-surface-muted px-3 py-2 text-xs leading-relaxed text-ink-secondary">
                    <MathText text={q.explanation} enableMath={enableMath} />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
