/**
 * Remembers which job sent the candidate to an assessment, so the result page can offer
 * "Continue to apply" for that job. Kept in sessionStorage (this tab only).
 */
export interface AssessmentJobContext {
  jobId: string;
  departmentId: string;
  departmentName?: string;
}

const KEY = "workervet.assessmentJob";

export function rememberAssessmentJob(context: AssessmentJobContext | null) {
  try {
    if (context) sessionStorage.setItem(KEY, JSON.stringify(context));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage unavailable: the result page falls back to "browse open roles".
  }
}

/** The remembered job, if it was for this department (matched by name, as results carry only that). */
export function assessmentJobFor(departmentName: string | undefined): AssessmentJobContext | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const context = JSON.parse(raw) as AssessmentJobContext;
    if (!context?.jobId) return null;
    if (context.departmentName && departmentName && context.departmentName !== departmentName) return null;
    return context;
  } catch {
    return null;
  }
}
