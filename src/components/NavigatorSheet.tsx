import { useEffect } from 'react';
import { Flag, X } from 'lucide-react';
import type { Question, QuizMode, UserAnswer } from '../types';
import { evaluateQuestion, isAnswerComplete } from '../lib/scoring';

interface NavigatorSheetProps {
  open: boolean;
  mode: QuizMode;
  questions: Question[];
  currentIndex: number;
  answers: Record<string, UserAnswer>;
  checkedIds: Set<string>;
  flaggedIds: Set<string>;
  onSelectIndex: (index: number) => void;
  onFinish: () => void;
  onClose: () => void;
}

export function NavigatorSheet({
  open,
  mode,
  questions,
  currentIndex,
  answers,
  checkedIds,
  flaggedIds,
  onSelectIndex,
  onFinish,
  onClose,
}: NavigatorSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const answeredCount = questions.filter((q) =>
    isAnswerComplete(q, answers[q.id])
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Навигация по вопросам"
      onClick={onClose}
    >
      <div
        className="animate-enter flex max-h-[82dvh] w-full max-w-lg flex-col rounded-t-3xl border border-line bg-surface shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Навигация по вопросам
            </h3>
            <p className="text-xs text-ink-muted">
              Отвечено: {answeredCount} из {questions.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-10 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition hover:bg-surface-muted"
            aria-label="Закрыть навигацию"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="sheet-scroll flex-1 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = isAnswerComplete(q, answers[q.id]);
              const isChecked = checkedIds.has(q.id);
              const isFlagged = flaggedIds.has(q.id);

              let cls =
                'border-line bg-surface text-ink-secondary hover:bg-surface-muted';

              if (mode !== 'exam' && isChecked) {
                const res = evaluateQuestion(q, answers[q.id]);
                if (res.correct) {
                  cls = 'border-ok-border bg-ok-soft text-ok';
                } else if (res.partial) {
                  cls = 'border-warn-border bg-warn-soft text-warn';
                } else {
                  cls = 'border-err-border bg-err-soft text-err';
                }
              } else if (isAnswered) {
                cls = 'border-accent-border bg-accent-soft text-accent';
              }

              if (isCurrent) {
                cls = `${cls} ring-2 ring-accent ring-offset-1`;
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    onSelectIndex(idx);
                    onClose();
                  }}
                  className={`relative flex min-h-12 cursor-pointer select-none items-center justify-center rounded-xl border text-sm font-semibold transition active:scale-95 ${cls}`}
                >
                  {idx + 1}
                  {isFlagged && (
                    <Flag className="absolute top-1 right-1 size-3 fill-warn text-warn" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-line px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onFinish();
            }}
            className="min-h-12 w-full cursor-pointer select-none rounded-xl bg-accent px-4 text-sm font-semibold text-white transition hover:bg-accent-hover active:scale-[0.98]"
          >
            Завершить тест
          </button>
        </div>
      </div>
    </div>
  );
}
