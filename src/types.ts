export type SubjectKey =
  | 'history_kz'
  | 'reading_literacy'
  | 'math_literacy'
  | 'mathematics'
  | 'physics';

export type QuestionType = 'single' | 'context' | 'matching' | 'multiple';

export type QuizMode = 'training' | 'exam' | 'mistakes';

export type VariantFilter = 1 | 2 | 3 | 4 | 'all';

export type SubjectFilter = SubjectKey | 'all';

export interface SubjectMeta {
  key: SubjectKey;
  title: string;
  shortTitle: string;
  description: string;
}

export interface VariantMeta {
  variant: 1 | 2 | 3 | 4;
  title: string;
  fullTitle: string;
  total_questions: number;
  max_score: number;
  structure: Record<SubjectKey, { questions: number; max_score: number }>;
}

export interface BaseQuestion {
  id: string;
  variant: 1 | 2 | 3 | 4;
  subject: SubjectKey;
  type: QuestionType;
  points: 1 | 2;
  context_id?: string;
  question: string;
  explanation: string;
}

export interface ChoiceQuestion extends BaseQuestion {
  type: 'single' | 'context';
  options: Record<string, string>;
  answer: string;
}

export interface MultipleQuestion extends BaseQuestion {
  type: 'multiple';
  options: Record<string, string>;
  answer: string[];
}

export interface MatchingQuestion extends BaseQuestion {
  type: 'matching';
  left: Record<string, string>;
  right: Record<string, string>;
  answer: Record<string, string>;
}

export type Question = ChoiceQuestion | MultipleQuestion | MatchingQuestion;

export interface Dataset {
  meta: {
    title: string;
    total_questions: number;
    max_score: number;
    variants: VariantMeta[];
  };
  subjects: SubjectMeta[];
  contexts: Record<string, string>;
  questions: Question[];
}

/** User answer representation per question type */
export type UserAnswer = string | string[] | Record<string, string>;

export interface EvaluationResult {
  questionId: string;
  earned: number;
  maxPoints: number;
  correct: boolean; // earned === maxPoints
  partial: boolean; // 0 < earned < maxPoints
  answered: boolean;
}

export interface QuestionProgress {
  earned: number;
  maxPoints: number;
  correct: boolean;
  attempts: number;
  lastAttemptAt: number;
}

export interface AttemptSubjectBreakdown {
  subject: SubjectKey;
  earned: number;
  maxPoints: number;
  correctCount: number;
  totalCount: number;
}

export interface AttemptRecord {
  id: string;
  mode: QuizMode;
  variant: VariantFilter;
  subject: SubjectFilter;
  title: string;
  earned: number;
  maxPoints: number;
  percent: number;
  correctCount: number;
  partialCount: number;
  wrongCount: number;
  totalCount: number;
  durationSec: number;
  finishedAt: number;
  breakdown: AttemptSubjectBreakdown[];
}

export interface ActiveSession {
  id: string;
  mode: QuizMode;
  variant: VariantFilter;
  subject: SubjectFilter;
  title: string;
  questionIds: string[];
  currentIndex: number;
  answers: Record<string, UserAnswer>;
  /** Question IDs explicitly checked (used in training / mistakes modes) */
  checkedIds: string[];
  /** Bookmarked questions in exam mode */
  flaggedIds: string[];
  startedAt: number;
  /** Total allowed seconds in exam mode (null for untimed modes) */
  timeLimitSec: number | null;
  /** Remaining seconds persisted periodically for exam mode */
  remainingSec: number | null;
}

export interface StoredState {
  version: 1;
  results: Record<string, QuestionProgress>;
  wrongIds: string[];
  history: AttemptRecord[];
  prefs: {
    selectedVariant: VariantFilter;
    shuffle: boolean;
  };
  activeSession: ActiveSession | null;
}

export interface CompletedSessionData {
  record: AttemptRecord;
  questionIds: string[];
  answers: Record<string, UserAnswer>;
  evaluations: Record<string, EvaluationResult>;
}
