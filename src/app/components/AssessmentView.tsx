import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { AssessmentRunner, AssessmentSubmission } from './AssessmentRunner';
import { Clock as CalendarClock, CheckCircle, Clock, ListChecks, Medal as Target } from './brand/icons';
import { Loader, LoaderMark } from './brand/Loader';
import { TraitTestView } from './TraitTestView';
import {
  assessmentStatusKey,
  candidateAssessmentKey,
  useAssessmentStartStatus,
  useCandidateAssessment,
} from '../hooks/useAssessment';
import { axiosPost } from '../lib/api';
import { attemptsLeftText, formatRetakeDate } from '../lib/retake';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';

/**
 * Spec 3: opening this page never starts an attempt. It shows the start page (questions, pass mark,
 * attempts left, next retake date) and the attempt begins only on "Start assessment". An attempt
 * already in progress resumes straight into the runner.
 */
export const AssessmentView: React.FC = () => {
  const { department, skill } = useParams<{ department?: string; skill?: string }>();
  // Spec 7 S4: /assessment/trait/:skill is a trait practice test, taken after its course.
  if (skill) return <TraitTestView skill={skill} />;
  return <DepartmentTestView department={department} />;
};

const DepartmentTestView: React.FC<{ department?: string }> = ({ department }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: status, isLoading: statusLoading, isError: statusIsError, error: statusError, refetch: refetchStatus } =
    useAssessmentStartStatus(department);
  const inProgress = !!status?.in_progress;
  const { data: assessmentData, isLoading: assessmentLoading } = useCandidateAssessment(department, inProgress);

  const handleStart = async () => {
    if (!department) return;
    setStartError(null);
    setStarting(true);
    try {
      await axiosPost(`assessment/candidate/departments/${department}/`, {}, true);
      await queryClient.invalidateQueries({ queryKey: candidateAssessmentKey(department) });
      await refetchStatus();
    } catch (error) {
      setStartError(error instanceof Error ? error.message : 'The test did not start. Try again.');
      void refetchStatus();
    } finally {
      setStarting(false);
    }
  };

  const handleCompleteAssessment = async ({ answers, integrity }: AssessmentSubmission) => {
    if (!user || !assessmentData) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await axiosPost(`assessment/${assessmentData.assessment_id}/submit`, { answers, integrity }, true);
      queryClient.removeQueries({ queryKey: candidateAssessmentKey(department) });
      queryClient.invalidateQueries({ queryKey: assessmentStatusKey(department) });
      queryClient.invalidateQueries({ queryKey: ['candidate-assessments'] });
      navigate('/result', { state: { result } });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Your answers were not sent. Try again.');
      queryClient.invalidateQueries({ queryKey: ['candidate-assessments'] });
    } finally {
      setSubmitting(false);
    }
  };

  if (statusLoading || (inProgress && assessmentLoading)) {
    return <Loader full label="Opening your test" />;
  }

  if (submitError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-6">
        <div className="text-center max-w-md" role="alert">
          <h2 className="font-display font-extrabold text-h4 tracking-display text-foreground">Your answers were not sent.</h2>
          <p className="text-muted-foreground mt-2">{submitError}</p>
          <Button className="mt-6" onClick={() => navigate('/dashboard')}>Back to your dashboard</Button>
        </div>
      </div>
    );
  }

  if (statusIsError || !status) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-6">
        <div className="text-center max-w-md" role="alert">
          <h2 className="font-display font-extrabold text-h4 tracking-display text-foreground">This test did not open.</h2>
          <p className="text-muted-foreground mt-2">{statusError instanceof Error ? statusError.message : 'Please try again.'}</p>
          <Button className="mt-6" onClick={() => navigate('/dashboard/jobs')}>See open jobs</Button>
        </div>
      </div>
    );
  }

  if (inProgress && assessmentData?.questions?.length) {
    return (
      <AssessmentRunner
        attemptId={String(assessmentData.assessment_id)}
        questions={assessmentData.questions}
        department={assessmentData.department_name}
        expiresAt={assessmentData.expires_at}
        serverNow={assessmentData.server_now}
        submitting={submitting}
        onComplete={handleCompleteAssessment}
        onCancel={() => navigate('/dashboard')}
      />
    );
  }

  const { retake } = status;
  const passed = retake.reason === 'passed';
  const blocked = !retake.can_start || !status.ready;
  const firstAttempt = retake.attempts_used === 0;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="max-w-lg w-full shadow-raised">
        <CardContent className="p-8 space-y-6">
          <div>
            <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">Character test</p>
            <h1 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground mt-1">{status.department_name}.</h1>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <li className="rounded-control border border-border bg-card p-3">
              <ListChecks className="w-4 h-4 text-muted-foreground mb-1" aria-hidden />
              <span className="font-semibold text-foreground">{status.question_count} questions</span>
            </li>
            <li className="rounded-control border border-border bg-card p-3">
              <Clock className="w-4 h-4 text-muted-foreground mb-1" aria-hidden />
              <span className="font-semibold text-foreground">About {status.estimated_minutes} min</span>
            </li>
            <li className="rounded-control border border-border bg-card p-3">
              <Target className="w-4 h-4 text-muted-foreground mb-1" aria-hidden />
              <span className="font-semibold text-foreground">Pass mark {status.pass_mark}%</span>
            </li>
          </ul>

          {!passed && (
            <div className="text-sm text-foreground-secondary space-y-2">
              <p>Each question has its own timer and moves on when the time is up. The clock keeps running if you leave the page.</p>
              <p>Stay on this tab while you answer: leaving the tab or window is recorded with your result.</p>
              {!blocked && <p className="font-medium text-foreground">{attemptsLeftText(retake)}</p>}
            </div>
          )}

          {passed ? (
            <div role="status" className="rounded-control border border-border bg-card p-4 flex gap-3">
              <CheckCircle className="w-5 h-5 text-(--wv-status-passed) shrink-0" aria-hidden />
              <p className="text-sm text-foreground">You passed this test. Your result is on record.</p>
            </div>
          ) : !status.ready ? (
            <div role="status" className="rounded-control border border-(--wv-status-waiting) bg-card p-4 text-sm text-foreground">
              This test is not ready yet. Come back later.
            </div>
          ) : retake.reason === 'cooldown' && retake.next_attempt_at ? (
            <div role="status" className="rounded-control border border-(--wv-status-waiting) bg-card p-4 flex gap-3">
              <CalendarClock className="w-5 h-5 text-(--wv-status-waiting) shrink-0" aria-hidden />
              <div className="text-sm text-foreground">
                <p className="font-semibold">You can retake this from {formatRetakeDate(retake.next_attempt_at)}.</p>
                <p className="mt-1">There's a {retake.cooldown_hours}-hour wait between attempts. {attemptsLeftText(retake)}.</p>
              </div>
            </div>
          ) : retake.reason === 'max_attempts' ? (
            <div role="status" className="rounded-control border border-destructive bg-card p-4 text-sm text-foreground">
              You have used all {retake.max_attempts} attempts at this test.
            </div>
          ) : null}

          {startError && (
            <p role="alert" className="text-sm font-medium text-destructive">{startError}</p>
          )}

          <div className="space-y-2">
            {!blocked && (
              <Button size="lg" className="w-full h-12 text-base" onClick={handleStart} disabled={starting} autoFocus>
                {starting ? <LoaderMark /> : firstAttempt ? 'Start the test' : 'Start the retake'}
              </Button>
            )}
            <Button variant={blocked ? 'default' : 'ghost'} className="w-full" onClick={() => navigate('/dashboard')}>
              Back to your dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
