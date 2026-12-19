import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { AssessmentRunner, AssessmentSubmission } from './AssessmentRunner';
import { CalendarClock, CheckCircle, Clock, ListChecks, Loader2, Target } from 'lucide-react';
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
  const { department } = useParams<{ department: string }>();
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
      setStartError(error instanceof Error ? error.message : 'Unable to start the assessment');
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
      setSubmitError(error instanceof Error ? error.message : 'Failed to submit the assessment');
      queryClient.invalidateQueries({ queryKey: ['candidate-assessments'] });
    } finally {
      setSubmitting(false);
    }
  };

  if (statusLoading || (inProgress && assessmentLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center" role="status">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-600 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900">Loading assessment...</h2>
        </div>
      </div>
    );
  }

  if (submitError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-6">
        <div className="text-center max-w-md" role="alert">
          <h2 className="text-xl font-semibold text-slate-900">Your answers couldn't be submitted</h2>
          <p className="text-slate-500 mt-2">{submitError}</p>
          <Button className="mt-6" onClick={() => navigate('/dashboard')}>Go to dashboard</Button>
        </div>
      </div>
    );
  }

  if (statusIsError || !status) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-6">
        <div className="text-center max-w-md" role="alert">
          <h2 className="text-xl font-semibold text-slate-900">Unable to open this assessment</h2>
          <p className="text-slate-500 mt-2">{statusError instanceof Error ? statusError.message : 'Please try again.'}</p>
          <Button className="mt-6" onClick={() => navigate('/dashboard/jobs')}>Back to jobs</Button>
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
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <Card className="max-w-lg w-full shadow-xl">
        <CardContent className="p-8 space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Skill assessment</p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">{status.department_name}</h1>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <ListChecks className="w-4 h-4 text-slate-500 mb-1" aria-hidden />
              <span className="font-semibold text-slate-900">{status.question_count} questions</span>
            </li>
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <Clock className="w-4 h-4 text-slate-500 mb-1" aria-hidden />
              <span className="font-semibold text-slate-900">About {status.estimated_minutes} min</span>
            </li>
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <Target className="w-4 h-4 text-slate-500 mb-1" aria-hidden />
              <span className="font-semibold text-slate-900">Pass mark {status.pass_mark}%</span>
            </li>
          </ul>

          {!passed && (
            <div className="text-sm text-slate-600 space-y-2">
              <p>Each question has its own timer and moves on when the time is up. The clock keeps running if you leave the page.</p>
              <p>Stay on this tab while you answer: leaving the tab or window is recorded with your result.</p>
              {!blocked && <p className="font-medium text-slate-800">{attemptsLeftText(retake)}</p>}
            </div>
          )}

          {passed ? (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex gap-3">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden />
              <p className="text-sm text-emerald-900">You've already passed this assessment.</p>
            </div>
          ) : !status.ready ? (
            <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              This assessment isn't available yet. Please check back later.
            </div>
          ) : retake.reason === 'cooldown' && retake.next_attempt_at ? (
            <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex gap-3">
              <CalendarClock className="w-5 h-5 text-amber-700 shrink-0" aria-hidden />
              <div className="text-sm text-amber-900">
                <p className="font-semibold">You can retake this from {formatRetakeDate(retake.next_attempt_at)}.</p>
                <p className="mt-1">There's a {retake.cooldown_hours}-hour wait between attempts. {attemptsLeftText(retake)}.</p>
              </div>
            </div>
          ) : retake.reason === 'max_attempts' ? (
            <div role="status" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              You've used all {retake.max_attempts} attempts for this assessment.
            </div>
          ) : null}

          {startError && (
            <p role="alert" className="text-sm font-medium text-red-700">{startError}</p>
          )}

          <div className="space-y-2">
            {!blocked && (
              <Button size="lg" className="w-full h-12 text-base" onClick={handleStart} disabled={starting} autoFocus>
                {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : firstAttempt ? 'Start assessment' : 'Start retake'}
              </Button>
            )}
            <Button variant={blocked ? 'default' : 'ghost'} className="w-full" onClick={() => navigate('/dashboard')}>
              Back to dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
