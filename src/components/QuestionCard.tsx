import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  X,
} from 'lucide-react';
import type { Question, UserAnswer } from '../types';
import { evaluateQuestion } from '../lib/scoring';
import { MathText } from './MathText';

interface QuestionCardProps {
  question: Question;
  contextText?: string;
  answer: UserAnswer | undefined;
  /** Whether correctness, correct answer, and explanation are currently revealed */
  revealed: boolean;
  /** Disables changing the answer (e.g. after checked in training mode) */
  locked: boolean;
  onChange: (
    nextAnswer: UserAnswer | ((prev: UserAnswer | undefined) => UserAnswer)
  ) => void;
  /** Optional subject label shown in mixed/mistakes mode */
  subjectLabel?: string;
  /** Whether to collapse context by default on secondary context items */
  defaultContextOpen?: boolean;
}

const MATH_SUBJECTS = new Set(['mathematics', 'physics', 'math_literacy']);

const TYPE_BADGE: Record<Question['type'], string> = {
  single: '1 ответ',
  context: 'Контекст',
  matching: 'Соответствие',
  multiple: 'Несколько ответов',
};

export function QuestionCard({
  question,
  contextText,
  answer,
  revealed,
  locked,
  onChange,
  subjectLabel,
  defaultContextOpen = true,
}: QuestionCardProps) {
  const [contextOpen, setContextOpen] = useState(defaultContextOpen);
  const enableMath = MATH_SUBJECTS.has(question.subject);
  const evaluation = revealed ? evaluateQuestion(question, answer) : null;

  const handleSingleSelect = (key: string) => {
    if (locked) return;
    onChange(key);
  };

  const handleMultipleToggle = (key: string) => {
    if (locked) return;
    onChange((prev) => {
      const current = Array.isArray(prev) ? [...prev] : [];
      const idx = current.indexOf(key);
      if (idx >= 0) current.splice(idx, 1);
      else current.push(key);
      return current.sort();
    });
  };

  const handleMatchingSelect = (leftKey: string, rightKey: string) => {
    if (locked) return;
    onChange((prev) => {
      const current =
        prev && typeof prev === 'object' && !Array.isArray(prev)
          ? { ...prev }
          : {};
      current[leftKey] = rightKey;
      return current;
    });
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Meta row */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {subjectLabel && (
          <span className="rounded-md bg-surface-muted px-2 py-1 font-medium text-ink-secondary">
            {subjectLabel}
          </span>
        )}
        <span className="rounded-md border border-line bg-surface px-2 py-1 font-medium text-ink-secondary">
          {TYPE_BADGE[question.type]}
        </span>
        <span className="rounded-md border border-line bg-surface px-2 py-1 font-medium text-ink-muted">
          {question.points} {question.points === 1 ? 'балл' : 'балла'}
        </span>
        <span className="ml-auto font-mono text-[11px] text-ink-muted">
          {question.id}
        </span>
      </div>

      {/* Shared context passage */}
      {contextText && (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface-muted/70">
          <button
            type="button"
            onClick={() => setContextOpen((v) => !v)}
            className="flex min-h-11 w-full cursor-pointer select-none items-center justify-between px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink-secondary"
          >
            <span>Текст / условие задачи</span>
            {contextOpen ? (
              <ChevronUp className="size-4 text-ink-muted" />
            ) : (
              <ChevronDown className="size-4 text-ink-muted" />
            )}
          </button>
          {contextOpen && (
            <div className="border-t border-line px-4 py-3 text-sm leading-relaxed text-ink">
              <MathText text={contextText} enableMath={enableMath} />
            </div>
          )}
        </div>
      )}

      {/* Question Card */}
      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-[16px] font-semibold leading-snug text-ink sm:text-[17px]">
          <MathText text={question.question} enableMath={enableMath} />
        </h2>

        {/* Single & Context options */}
        {(question.type === 'single' || question.type === 'context') && (
          <div className="mt-4 flex flex-col gap-2.5">
            {Object.entries(question.options).map(([key, label]) => {
              const isSelected = answer === key;
              const isCorrectOption = question.answer === key;

              let style =
                'border-line bg-surface text-ink hover:border-line-strong hover:bg-surface-muted/60';
              let badgeStyle = 'border-line-strong bg-surface-muted text-ink-secondary';

              if (revealed) {
                if (isCorrectOption) {
                  style = 'border-ok-border bg-ok-soft text-ink';
                  badgeStyle = 'border-ok bg-ok text-white';
                } else if (isSelected && !isCorrectOption) {
                  style = 'border-err-border bg-err-soft text-ink';
                  badgeStyle = 'border-err bg-err text-white';
                } else {
                  style = 'border-line bg-surface text-ink-muted opacity-75';
                }
              } else if (isSelected) {
                style = 'border-accent bg-accent-soft text-ink';
                badgeStyle = 'border-accent bg-accent text-white';
              }

              return (
                <button
                  key={key}
                  type="button"
                  disabled={locked}
                  onClick={() => handleSingleSelect(key)}
                  className={`flex min-h-13 w-full select-none items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[15px] leading-snug transition touch-manipulation ${
                    locked ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                  } ${style}`}
                >
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold transition ${badgeStyle}`}
                  >
                    {revealed && isCorrectOption ? (
                      <Check className="size-4" />
                    ) : revealed && isSelected && !isCorrectOption ? (
                      <X className="size-4" />
                    ) : (
                      key
                    )}
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    <MathText text={label} enableMath={enableMath} />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Multiple choice options */}
        {question.type === 'multiple' && (
          <div className="mt-4">
            <p className="mb-2.5 text-xs text-ink-muted">
              Выберите все верные варианты (от 1 до {Object.keys(question.options).length})
            </p>
            <div className="flex flex-col gap-2.5">
              {Object.entries(question.options).map(([key, label]) => {
                const selectedArr = Array.isArray(answer) ? answer : [];
                const isSelected = selectedArr.includes(key);
                const isCorrectOption = question.answer.includes(key);

                let style =
                  'border-line bg-surface text-ink hover:border-line-strong hover:bg-surface-muted/60';
                let boxStyle = 'border-line-strong bg-surface';

                if (revealed) {
                  if (isCorrectOption && isSelected) {
                    style = 'border-ok-border bg-ok-soft text-ink';
                    boxStyle = 'border-ok bg-ok text-white';
                  } else if (isCorrectOption && !isSelected) {
                    style = 'border-warn-border bg-warn-soft text-ink';
                    boxStyle = 'border-warn bg-surface text-warn';
                  } else if (!isCorrectOption && isSelected) {
                    style = 'border-err-border bg-err-soft text-ink';
                    boxStyle = 'border-err bg-err text-white';
                  } else {
                    style = 'border-line bg-surface text-ink-muted opacity-70';
                  }
                } else if (isSelected) {
                  style = 'border-accent bg-accent-soft text-ink';
                  boxStyle = 'border-accent bg-accent text-white';
                }

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={locked}
                    onClick={() => handleMultipleToggle(key)}
                    aria-pressed={isSelected}
                    className={`flex min-h-13 w-full select-none items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[15px] leading-snug transition touch-manipulation ${
                      locked ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                    } ${style}`}
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold transition ${boxStyle}`}
                    >
                      {revealed && !isCorrectOption && isSelected ? (
                        <X className="size-3.5" />
                      ) : isSelected || (revealed && isCorrectOption) ? (
                        <Check className="size-3.5" />
                      ) : null}
                    </span>
                    <span className="text-xs font-bold text-ink-muted">{key}.</span>
                    <span className="min-w-0 flex-1 break-words">
                      <MathText text={label} enableMath={enableMath} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Matching options */}
        {question.type === 'matching' && (
          <div className="mt-4 flex flex-col gap-4">
            {/* Reference legend of right-column options */}
            <div className="rounded-xl border border-line bg-surface-muted/60 p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                Варианты соответствия
              </p>
              <div className="grid grid-cols-1 gap-1.5 text-sm">
                {Object.entries(question.right).map(([rk, rLabel]) => (
                  <div key={rk} className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded bg-surface text-[11px] font-bold text-ink-secondary border border-line">
                      {rk}
                    </span>
                    <span className="min-w-0 flex-1 text-ink">
                      <MathText text={rLabel} enableMath={enableMath} />
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Left items with tap-friendly A/B/C/D selector */}
            <div className="flex flex-col gap-3">
              {Object.entries(question.left).map(([lk, lLabel]) => {
                const map =
                  answer && typeof answer === 'object' && !Array.isArray(answer)
                    ? answer
                    : {};
                const chosen = map[lk];
                const expected = question.answer[lk];
                const isPairRight = revealed && chosen === expected;
                const isPairWrong = revealed && chosen !== expected;

                return (
                  <div
                    key={lk}
                    className={`rounded-xl border p-3.5 transition ${
                      isPairRight
                        ? 'border-ok-border bg-ok-soft'
                        : isPairWrong
                          ? 'border-err-border bg-err-soft'
                          : 'border-line bg-surface'
                    }`}
                  >
                    <div className="mb-2.5 flex items-start gap-2.5">
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-soft text-xs font-bold text-accent">
                        {lk}
                      </span>
                      <span className="min-w-0 flex-1 text-[15px] font-medium text-ink">
                        <MathText text={lLabel} enableMath={enableMath} />
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {Object.keys(question.right).map((rk) => {
                        const isPicked = chosen === rk;
                        const isRightKey = expected === rk;

                        let pillStyle =
                          'border-line bg-surface text-ink-secondary hover:bg-surface-muted';
                        if (revealed) {
                          if (isRightKey) {
                            pillStyle = 'border-ok bg-ok text-white';
                          } else if (isPicked && !isRightKey) {
                            pillStyle = 'border-err bg-err text-white';
                          } else {
                            pillStyle = 'border-line bg-surface/60 text-ink-muted opacity-60';
                          }
                        } else if (isPicked) {
                          pillStyle = 'border-accent bg-accent text-white';
                        }

                        return (
                          <button
                            key={rk}
                            type="button"
                            disabled={locked}
                            onClick={() => handleMatchingSelect(lk, rk)}
                            className={`min-h-12 select-none rounded-xl border text-sm font-bold transition touch-manipulation ${
                              locked ? 'cursor-default' : 'cursor-pointer active:scale-[0.97]'
                            } ${pillStyle}`}
                          >
                            {rk}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Feedback & Explanation */}
      {revealed && evaluation && (
        <div
          className={`animate-enter rounded-2xl border p-4 ${
            evaluation.correct
              ? 'border-ok-border bg-ok-soft'
              : evaluation.partial
                ? 'border-warn-border bg-warn-soft'
                : 'border-err-border bg-err-soft'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Info
                className={`size-4 shrink-0 ${
                  evaluation.correct
                    ? 'text-ok'
                    : evaluation.partial
                      ? 'text-warn'
                      : 'text-err'
                }`}
              />
              <p
                className={`text-sm font-semibold ${
                  evaluation.correct
                    ? 'text-ok'
                    : evaluation.partial
                      ? 'text-warn'
                      : 'text-err'
                }`}
              >
                {evaluation.correct
                  ? 'Верно!'
                  : evaluation.partial
                    ? 'Частично верно'
                    : evaluation.answered
                      ? 'Неверно'
                      : 'Без ответа'}
              </p>
            </div>
            <span className="rounded-md bg-white/80 px-2 py-0.5 text-xs font-semibold text-ink">
              +{evaluation.earned} / {evaluation.maxPoints} б.
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink">
            <MathText text={question.explanation} enableMath={enableMath} />
          </p>
        </div>
      )}
    </div>
  );
}
