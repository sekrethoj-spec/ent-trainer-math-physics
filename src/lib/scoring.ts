import type { Question, UserAnswer, EvaluationResult } from '../types';

export function isAnswerComplete(question: Question, answer: UserAnswer | undefined): boolean {
  if (answer === undefined) return false;

  if (question.type === 'single' || question.type === 'context') {
    return typeof answer === 'string' && answer.length > 0;
  }

  if (question.type === 'multiple') {
    return Array.isArray(answer) && answer.length > 0;
  }

  if (question.type === 'matching') {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return false;
    const keys = Object.keys(question.left);
    return keys.every((k) => Boolean(answer[k]));
  }

  return false;
}

export function evaluateQuestion(
  question: Question,
  answer: UserAnswer | undefined
): EvaluationResult {
  const maxPoints = question.points;

  if (answer === undefined || !isAnswerComplete(question, answer)) {
    return {
      questionId: question.id,
      earned: 0,
      maxPoints,
      correct: false,
      partial: false,
      answered: false,
    };
  }

  if (question.type === 'single' || question.type === 'context') {
    const isOk = answer === question.answer;
    return {
      questionId: question.id,
      earned: isOk ? maxPoints : 0,
      maxPoints,
      correct: isOk,
      partial: false,
      answered: true,
    };
  }

  if (question.type === 'multiple') {
    const selected = new Set(Array.isArray(answer) ? answer : []);
    const expected = new Set(question.answer);

    let errors = 0;
    for (const k of expected) {
      if (!selected.has(k)) errors += 1;
    }
    for (const k of selected) {
      if (!expected.has(k)) errors += 1;
    }

    let earned = 0;
    if (errors === 0) earned = maxPoints;
    else if (errors === 1 && maxPoints === 2) earned = 1;

    return {
      questionId: question.id,
      earned,
      maxPoints,
      correct: earned === maxPoints,
      partial: earned > 0 && earned < maxPoints,
      answered: true,
    };
  }

  // Matching (2 pairs = 2 pts; 1 right = 1 pt; 0 right = 0 pts)
  const map = answer as Record<string, string>;
  const expectedEntries = Object.entries(question.answer);
  let hits = 0;
  for (const [leftKey, rightKey] of expectedEntries) {
    if (map[leftKey] === rightKey) hits += 1;
  }

  const earned =
    hits === expectedEntries.length
      ? maxPoints
      : Math.min(maxPoints - 1, hits);

  return {
    questionId: question.id,
    earned,
    maxPoints,
    correct: earned === maxPoints,
    partial: earned > 0 && earned < maxPoints,
    answered: true,
  };
}

export function formatAnswerSummary(question: Question, answer: UserAnswer | undefined): string {
  if (!answer) return 'Нет ответа';

  if (question.type === 'single' || question.type === 'context') {
    return typeof answer === 'string' ? answer : 'Нет ответа';
  }

  if (question.type === 'multiple') {
    if (!Array.isArray(answer) || answer.length === 0) return 'Нет ответа';
    return [...answer].sort().join(', ');
  }

  if (question.type === 'matching' && typeof answer === 'object' && !Array.isArray(answer)) {
    const parts = Object.keys(question.left)
      .sort()
      .map((k) => `${k} → ${answer[k] || '—'}`);
    return parts.join(', ');
  }

  return 'Нет ответа';
}

export function formatCorrectAnswer(question: Question): string {
  if (question.type === 'single' || question.type === 'context') {
    return question.answer;
  }
  if (question.type === 'multiple') {
    return [...question.answer].sort().join(', ');
  }
  return Object.entries(question.answer)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([lk, rk]) => `${lk} → ${rk}`)
    .join(', ');
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
