import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { useJobs } from '../hooks/useJobs';
import { MY_APPLICATIONS_KEY, useMyApplications } from '../hooks/useMyApplications';
import { assessmentJobFor } from '../lib/assessmentJob';
import { attemptsLeftText, formatRetakeDate } from '../lib/retake';
import { axiosPost } from '../lib/api';
import { MY_APPLICATIONS_PATH } from './candidate/MyApplications';
import { AssessmentResult } from '../types';
import { Department } from '../interface/settings.interface';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { ArrowRight, XCircle } from './brand/icons';
import { LoaderMark } from './brand/Loader';
import { TestNextSteps, TraitMarks } from './candidate/TestOutcome';
import { passedTraits } from '../lib/traits';

type Action = { label: string; to?: string; onClick?: () => void; busy?: boolean };
type NextStep = { title: string; body: string; primary: Action; secondary?: Action };

const SUGGESTED_ROLES = 3;

export const ResultView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const result = location.state?.result as AssessmentResult | undefined;
  const { user } = useAuth();
  const [applying, setApplying] = useState(false);
  const [appliedNow, setAppliedNow] = useState(false);
  // Spec 7 S4: a trait practice test, taken after its course. It never changes a result or a certificate.
  const isTrait = result?.kind === 'trait';

  // The job that sent the candidate here (kept from the job page, through sign-up and the test).
  const jobContext = useMemo(
    () => (result && !isTrait ? (result.jobId ? { jobId: result.jobId } : assessmentJobFor(result.department_name)) : null),
    [result, isTrait],
  );
  const jobId = jobContext?.jobId;
  const passed = result?.result == "pass";
  const { data: jobs, isLoading: jobLoading } = useJobs(!!jobId, { job: jobId });
  // Without a job, a pass lists the department's open roles.
  const { data: openJobs, isLoading: openJobsLoading } = useJobs(!!result && passed && !jobId && !isTrait, { page: 1, limit: 50 });
  const { data: myApplications, isLoading: applicationsLoading } = useMyApplications(!!result && !!user && !isTrait);
  const job = jobId ? jobs?.data?.[0] : undefined;
  const hasApplied = appliedNow || (!!jobId && (!!job?.is_applied || !!myApplications?.some(a => a.job_id === jobId)));

  if (!result) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Button onClick={() => navigate('/dashboard')}>Back to your dashboard</Button>
      </div>
    );
  }

  const percentage = Math.round(result.percentage);
  const testName = (isTrait ? result.skill_name : result.department_name) || 'Your';
  const passMark = result.pass_mark ?? 50;
  const kept = passedTraits(result.skills, passMark).length;
  const department = result.department_name;
  const jobOpen = !!job && job.is_active !== false;
  const loadingNextStep = (!!jobId && jobLoading) || applicationsLoading || (passed && !jobId && openJobsLoading);
  const departmentRoles = (openJobs?.data ?? [])
    .filter(j => (j.department as Department)?.department_name === department && !j.is_applied)
    .slice(0, SUGGESTED_ROLES);

  const applyHere = async () => {
    if (!jobId) return;
    try {
      setApplying(true);
      await axiosPost('jobs/application', { job: jobId }, true);
      setAppliedNow(true);
      toast.success(`Applied for ${job?.job_title ?? 'the role'}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (/already applied/i.test(message)) setAppliedNow(true);
      else toast.error(message || 'Failed to submit application');
    } finally {
      setApplying(false);
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: MY_APPLICATIONS_KEY });
    }
  };

  // Spec 3: the exact retake date and attempts left, from the server's retake policy.
  const retake = result.retake;
  const retakeText = !retake
    ? `You can retake the ${department} test from your dashboard when a retake is available.`
    : retake.reason === 'max_attempts'
      ? `You've used all ${retake.max_attempts} attempts for the ${department} test.`
      : retake.next_attempt_at
        ? `You can retake the ${department} test from ${formatRetakeDate(retake.next_attempt_at)} (${attemptsLeftText(retake)}).`
        : `You can retake the ${department} test from your dashboard (${attemptsLeftText(retake)}).`;

  // Based on what is actually true. Passing certifies; it never applies anyone, so say so.
  const next: NextStep = !passed
    ? {
        title: retake?.next_attempt_at ? `Retake from ${formatRetakeDate(retake.next_attempt_at)}` : "What happens next",
        body: `Your result is saved to your dashboard. ${retakeText}` +
          (jobOpen && !hasApplied ? ` When you pass, you can apply for ${job!.job_title} straight from your result.` : ''),
        primary: { label: "Back to your dashboard", to: "/dashboard" },
        secondary: jobOpen ? { label: `Back to ${job!.job_title}`, to: `/jobs/${jobId}` } : { label: "Browse open roles", to: "/dashboard/jobs" },
      }
    : hasApplied
      ? {
          title: appliedNow ? "Applied — track it in My applications" : "You've applied",
          body: `Your application for ${job?.job_title ?? 'this role'} is in. We'll update its status in My applications as the hiring team reviews it.`,
          primary: { label: "Track it in My applications", to: MY_APPLICATIONS_PATH },
        }
      : jobOpen
        ? {
            title: "You passed — you haven't applied yet.",
            body: `Passing certifies you for ${department}, but it isn't an application. Apply for ${job!.job_title} to be considered for it.`,
            primary: { label: applying ? "Applying..." : `Apply for ${job!.job_title}`, onClick: applyHere, busy: applying },
            secondary: { label: "View the role first", to: `/jobs/${jobId}` },
          }
        : {
            title: `You're certified for ${department}`,
            body: `Certification isn't an application. ${departmentRoles.length ? `Browse open roles in ${department} and apply.` : `There are no open ${department} roles right now; we'll remind you on your dashboard when you can apply.`}`,
            primary: { label: "Browse open roles", to: "/dashboard/jobs" },
            secondary: { label: "Back to your dashboard", to: "/dashboard" },
          };


  // A practice test after a course: its own retake rules, nothing to apply for.
  const traitNext: NextStep = passed
    ? {
        title: `You passed the ${testName.toLowerCase()} practice test`,
        body: 'This practice result is kept with your training. It does not change your test results or your certificate.',
        primary: { label: 'Back to training', to: '/dashboard/training' },
        secondary: { label: 'Back to your dashboard', to: '/dashboard' },
      }
    : {
        title: result.retake?.next_attempt_at ? `Try again from ${formatRetakeDate(result.retake.next_attempt_at)}` : 'Not passed yet',
        body: `Go over the ${testName.toLowerCase()} course again. ` + (result.retake?.reason === 'max_attempts'
          ? `You have used all ${result.retake.max_attempts} attempts at this practice test.`
          : result.retake ? `${attemptsLeftText(result.retake)}.` : ''),
        primary: { label: 'Back to training', to: '/dashboard/training' },
        secondary: { label: 'Back to your dashboard', to: '/dashboard' },
      };
  const step = isTrait ? traitNext : next;

  const run = (action: Action) => (action.onClick ? action.onClick() : action.to && navigate(action.to));

  const waiting = loadingNextStep && !isTrait;
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="max-w-lg w-full overflow-hidden">
        <CardContent className="p-0">
          {passed ? (
            <div className="bg-plate text-plate-foreground p-8">
              <p className="text-label tracking-label uppercase font-semibold text-(--wv-carbon)">{testName} {isTrait ? 'practice test' : 'test'}</p>
              <h1 className="font-display font-extrabold text-h2 tracking-display leading-display mt-2">Passed.</h1>
              <p className="text-sm text-(--wv-carbon) mt-2">
                {isTrait ? 'Well done. This practice result stays with your training.' : `You reached the ${passMark}% pass mark for ${result.department_name}. Passing is not an application.`}
              </p>
            </div>
          ) : (
            <div className="p-8 pb-0">
              <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">{testName} {isTrait ? 'practice test' : 'test'}</p>
              <h1 className="font-display font-extrabold text-h2 tracking-display leading-display mt-2 text-foreground">Not passed.</h1>
              <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-destructive shrink-0" />
                {`You did not reach the ${passMark}% pass mark${kept > 0 && !isTrait ? `, but you passed ${kept} trait${kept === 1 ? '' : 's'}` : ''}.`}
              </p>
            </div>
          )}

          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-6">
              <div className="wv-ring result-ring shrink-0" role="img" aria-label={`Score ${percentage} per cent`} style={{ ['--result-ring' as string]: percentage }}>
                <span>{percentage}%</span>
              </div>
              <div className="space-y-3">
                <div>
                  <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">Correct answers</p>
                  <p className="font-display font-extrabold text-2xl tracking-display mt-0.5">{result.total_score}/{result.max_score}</p>
                </div>
                <p className="text-sm text-muted-foreground">The pass mark is {passMark}%.</p>
              </div>
            </div>

            <TraitMarks traits={result.skills} passMark={passMark} />

            <div role="status" className="rounded-card bg-muted p-5">
              <h2 className="font-semibold text-foreground mb-1">{waiting ? 'Checking your applications…' : step.title}</h2>
              {!waiting && <p className="text-sm leading-relaxed text-foreground-secondary">{step.body}</p>}
              {!isTrait && !waiting && passed && !jobOpen && !hasApplied && departmentRoles.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {departmentRoles.map(role => (
                    <li key={role._id}>
                      <button onClick={() => navigate(`/jobs/${role._id}`)}
                        className="w-full min-h-11 flex items-center justify-between gap-2 rounded-control border border-border bg-card px-3 py-2 text-left text-sm hover:border-border-strong">
                        <span className="font-semibold text-foreground truncate">{role.job_title}</span>
                        <span className="shrink-0 text-xs font-semibold text-primary">View and apply</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Button size="lg" className="w-full" disabled={waiting || step.primary.busy} onClick={() => run(step.primary)}>
                {waiting ? <LoaderMark /> : <>{step.primary.label}<ArrowRight className="w-4 h-4" /></>}
              </Button>
              {!isTrait && (
                <TestNextSteps assessmentId={String(result.assessment_id ?? '')} testName={testName} traits={result.skills} passed={passed} passMark={passMark} />
              )}
              {step.secondary && !waiting && (
                <Button variant="ghost" className="w-full" onClick={() => run(step.secondary!)}>{step.secondary.label}</Button>
              )}
            </div>

            <p className="flex items-center justify-between border-t border-border pt-3 text-label tracking-label uppercase font-semibold text-muted-foreground">
              <span>{testName}</span>
              <span>{percentage}% · {passed ? 'Passed' : 'Not passed'}</span>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
