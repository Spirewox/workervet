import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { axiosGet, axiosPost } from '../lib/api';
import { CandidateAssessment } from '../hooks/useAssessment';
import { AssessmentRunner, AssessmentSubmission } from './AssessmentRunner';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { ListChecks, Medal as Target } from './brand/icons';
import { LoaderMark } from './brand/Loader';

type TraitAttempt = CandidateAssessment & { skill_name?: string };

/**
 * Spec 7 S4: the practice test on one trait, opened by finishing its course. Like spec 3, nothing
 * starts until "Start" (which also resumes one in progress). Its result never changes a test result,
 * a certificate or eligibility to apply.
 */
export const TraitTestView: React.FC<{ skill: string }> = ({ skill }) => {
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState<TraitAttempt | null>(null);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = decodeURIComponent(skill);

  const start = async () => {
    setError(null);
    setStarting(true);
    try {
      await axiosPost(`assessment/candidate/traits/${encodeURIComponent(name)}`, {}, true);
      setAttempt((await axiosGet(`assessment/trait/${encodeURIComponent(name)}`, true)) as TraitAttempt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The test did not start. Try again.');
    } finally {
      setStarting(false);
    }
  };

  const submit = async ({ answers, integrity }: AssessmentSubmission) => {
    if (!attempt) return;
    setSubmitting(true);
    try {
      const result = await axiosPost(`assessment/${attempt.assessment_id}/submit`, { answers, integrity }, true);
      navigate('/result', { state: { result } });
    } catch (e) {
      setAttempt(null);
      setError(e instanceof Error ? e.message : 'Your answers were not sent. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (attempt?.questions?.length) {
    return (
      <AssessmentRunner
        attemptId={String(attempt.assessment_id)}
        questions={attempt.questions}
        department={attempt.skill_name ?? name}
        expiresAt={attempt.expires_at}
        serverNow={attempt.server_now}
        submitting={submitting}
        onComplete={submit}
        onCancel={() => navigate('/dashboard/training')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="max-w-lg w-full shadow-raised">
        <CardContent className="p-8 space-y-6">
          <div>
            <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">Practice test</p>
            <h1 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground mt-1">{name}.</h1>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <li className="rounded-control border border-border bg-card p-3">
              <ListChecks className="w-4 h-4 text-primary mb-1" aria-hidden />
              <span className="font-semibold text-foreground">Questions on {name.toLowerCase()} only</span>
            </li>
            <li className="rounded-control border border-border bg-card p-3">
              <Target className="w-4 h-4 text-primary mb-1" aria-hidden />
              <span className="font-semibold text-foreground">Practice: your test results stay as they are</span>
            </li>
          </ul>
          <p className="text-sm text-foreground-secondary">
            Each question has its own timer. Stay on this tab while you answer: leaving it is recorded with your result.
          </p>
          {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
          <div className="space-y-2">
            <Button size="lg" className="w-full" onClick={() => void start()} disabled={starting} autoFocus>
              {starting ? <LoaderMark /> : 'Start the practice test'}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => navigate('/dashboard/training')}>Back to training</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
