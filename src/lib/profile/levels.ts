export const SKILL_LEVELS = [
  { key: 'beginner', label: 'Beginner', description: 'Learning the basics' },
  { key: 'intermediate', label: 'Intermediate', description: 'Playing regularly' },
  { key: 'advanced', label: 'Advanced', description: 'Playing competitively' },
] as const;

export type SkillLevel = (typeof SKILL_LEVELS)[number]['key'];

// Keep profiles saved with older levels readable without changing the database.
export function normalizeSkillLevel(value: unknown): SkillLevel {
  if (value === 'beginner' || value === 'amateur') return 'beginner';
  if (value === 'advanced' || value === 'professional') return 'advanced';
  return 'intermediate';
}
