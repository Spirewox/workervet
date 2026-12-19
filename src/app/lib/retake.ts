/** Spec 3: the retake policy as the API reports it, and how the candidate app words it. */
export interface RetakeStatus {
  can_start: boolean;
  reason: 'passed' | 'in_progress' | 'max_attempts' | 'cooldown' | null;
  message: string | null;
  attempts_used: number;
  attempts_left: number;
  max_attempts: number;
  cooldown_hours: number;
  next_attempt_at: string | null;
}

/** "Mon 22 Dec 2026, 14:00" in the candidate's own time zone. */
export function formatRetakeDate(value: string | Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function attemptsLeftText(retake: Pick<RetakeStatus, 'attempts_left' | 'max_attempts'>): string {
  const n = retake.attempts_left;
  return `${n} of ${retake.max_attempts} attempt${retake.max_attempts === 1 ? '' : 's'} left`;
}

/** One line for a failed candidate: when they can retake, or why they can't. */
export function retakeLine(retake?: RetakeStatus | null): string | null {
  if (!retake) return null;
  if (retake.reason === 'cooldown' && retake.next_attempt_at) {
    return `You can retake from ${formatRetakeDate(retake.next_attempt_at)} · ${attemptsLeftText(retake)}`;
  }
  if (retake.reason === 'max_attempts') return `You have used all ${retake.max_attempts} attempts for this assessment.`;
  if (retake.can_start && retake.reason !== 'in_progress') return `Retake available now · ${attemptsLeftText(retake)}`;
  return null;
}
