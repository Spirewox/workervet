// What a test says about character. Results, training, retakes and
// certificates all work trait by trait, so the rules live in one place.
export const PASS_MARK = 70;

export interface TraitScore { skill_name: string; percentage: number }

/** The pass mark is the department's (spec 3); 70 only when none is known. */
export const passedTraits = (traits?: TraitScore[], passMark = PASS_MARK) => (traits ?? []).filter((t) => t.percentage >= passMark);
export const missedTraits = (traits?: TraitScore[], passMark = PASS_MARK) => (traits ?? []).filter((t) => t.percentage < passMark);

/** "Trust", "Trust and ethics", "Trust, ethics and teamwork" */
export const inWords = (names: string[]) => {
  const words = names.map((n, i) => (i ? n.toLowerCase() : n));
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
};

/**
 * Where a candidate stands on each trait: the score from the latest test that
 * measured it, or the profile's figure when no test gives a breakdown.
 */
export const latestTraits = (
  tests: { submitted_at?: Date | string | null; skills?: TraitScore[] }[] = [],
  profile: { skill_name: string; percentage?: number | null }[] = [],
): TraitScore[] => {
  const latest = new Map<string, TraitScore>();
  profile.forEach((s) => { if (s.percentage != null) latest.set(s.skill_name, { skill_name: s.skill_name, percentage: s.percentage }); });
  [...tests]
    .filter((t) => t.submitted_at && t.skills?.length)
    .sort((a, b) => new Date(a.submitted_at!).getTime() - new Date(b.submitted_at!).getTime())
    .forEach((t) => t.skills!.forEach((s) => latest.set(s.skill_name, s)));
  return [...latest.values()];
};
