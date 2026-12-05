// Lifestyle quiz. Each answer is stored as 0, 1 or 2 so the server can score
// how close two people are (see public.compatibility in the migration).
export type QuizQuestion = { key: string; label: string; options: [string, string, string] };

export const QUIZ: QuizQuestion[] = [
  { key: 'sleep', label: 'Sleep schedule', options: ['Early bird', 'Flexible', 'Night owl'] },
  { key: 'cleanliness', label: 'Cleanliness', options: ['Relaxed', 'Tidy', 'Spotless'] },
  { key: 'smoking', label: 'Smoking', options: ['Never', 'Outside only', 'Yes'] },
  { key: 'drinking', label: 'Drinking', options: ['Never', 'Occasionally', 'Regularly'] },
  { key: 'food', label: 'Food at home', options: ['Veg only', 'Eggs OK', 'Non-veg OK'] },
  { key: 'guests', label: 'Guests over', options: ['Rarely', 'Sometimes', 'Often'] },
  { key: 'noise', label: 'Home vibe', options: ['Quiet', 'Moderate', 'Lively'] },
  { key: 'wfh', label: 'Work/study from home', options: ['Rarely', 'Sometimes', 'Mostly'] },
  { key: 'pets', label: 'Pets', options: ['No pets', 'Fine with pets', 'I have a pet'] },
  { key: 'cooking', label: 'Cooking', options: ['Rarely', 'Sometimes', 'Daily'] },
];

export const QUIZ_BY_KEY = Object.fromEntries(QUIZ.map((q) => [q.key, q]));

/** Short human reasons for a match: what you agree on and where you differ most. */
export function explainMatch(mine: Record<string, number>, theirs: Record<string, number>) {
  const same: string[] = [];
  const clash: string[] = [];
  for (const q of QUIZ) {
    const a = mine[q.key];
    const b = theirs[q.key];
    if (a === undefined || b === undefined) continue;
    if (a === b) same.push(`${q.label}: ${q.options[a]}`);
    else if (Math.abs(a - b) === 2) clash.push(`${q.label}: you ${q.options[a].toLowerCase()}, they ${q.options[b].toLowerCase()}`);
  }
  return { same, clash };
}
