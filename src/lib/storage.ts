import type { StoredState, ActiveSession, AttemptRecord, QuestionProgress } from '../types';

export const STORAGE_KEY = 'ent-trainer:state:v1';

export function createEmptyState(): StoredState {
  return {
    version: 1,
    results: {},
    wrongIds: [],
    history: [],
    prefs: {
      selectedVariant: 1,
      shuffle: false,
    },
    activeSession: null,
  };
}

export function loadState(): StoredState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    if (parsed.version !== 1) return createEmptyState();
    return {
      version: 1,
      results: parsed.results && typeof parsed.results === 'object' ? parsed.results : {},
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : [],
      prefs: {
        selectedVariant:
          parsed.prefs?.selectedVariant === 1 ||
          parsed.prefs?.selectedVariant === 2 ||
          parsed.prefs?.selectedVariant === 3 ||
          parsed.prefs?.selectedVariant === 4 ||
          parsed.prefs?.selectedVariant === 'all'
            ? parsed.prefs.selectedVariant
            : 1,
        shuffle: Boolean(parsed.prefs?.shuffle),
      },
      activeSession: parsed.activeSession ?? null,
    };
  } catch {
    return createEmptyState();
  }
}

export function saveState(state: StoredState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully ignore storage errors (private mode / quota)
  }
}

export function clearStoredState(): StoredState {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return createEmptyState();
}

export function applyQuestionResult(
  prev: StoredState,
  questionId: string,
  earned: number,
  maxPoints: number,
  timestamp = Date.now()
): StoredState {
  const correct = earned === maxPoints;
  const existing: QuestionProgress | undefined = prev.results[questionId];
  const nextResults: Record<string, QuestionProgress> = {
    ...prev.results,
    [questionId]: {
      earned,
      maxPoints,
      correct,
      attempts: (existing?.attempts ?? 0) + 1,
      lastAttemptAt: timestamp,
    },
  };

  const wrongSet = new Set(prev.wrongIds);
  if (correct) {
    wrongSet.delete(questionId);
  } else {
    wrongSet.add(questionId);
  }

  return {
    ...prev,
    results: nextResults,
    wrongIds: Array.from(wrongSet),
  };
}

export function appendHistoryRecord(
  prev: StoredState,
  record: AttemptRecord
): StoredState {
  return {
    ...prev,
    history: [record, ...prev.history].slice(0, 30),
  };
}

export function setActiveSession(
  prev: StoredState,
  session: ActiveSession | null
): StoredState {
  return {
    ...prev,
    activeSession: session,
  };
}
