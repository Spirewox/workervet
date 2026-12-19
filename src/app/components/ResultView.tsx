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
import { cn } from './ui/utils';
import {
  CheckCircle,
  XCircle,
  Inbox,
  ArrowRight,
  Loader2
} from 'lucide-react';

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

  // The job that sent the candidate here (kept from the job page, through sign-up and the assessment).
  const jobContext = useMemo(
    () => (result ? (result.jobId ? { jobId: result.jobId } : assessmentJobFor(result.department_name)) : null),
    [result],
  );
  const jobId = jobContext?.jobId;
  const passed = result?.result == "pass";
  const { data: jobs, isLoading: jobLoading } = useJobs(!!jobId, { job: jobId });
  // Without a job, a pass lists the department's open roles.
  const { data: openJobs, isLoading: openJobsLoading } = useJobs(!!result && passed && !jobId, { page: 1, limit: 50 });
  const { data: myApplications, isLoading: applicationsLoading } = useMyApplications(!!result && !!user);
  const job = jobId ? jobs?.data?.[0] : undefined;
  const hasApplied = appliedNow || (!!jobId && (!!job?.is_applied || !!myApplications?.some(a => a.job_id === jobId)));

  if (!result) {
    return (
        <div className="min-h-screen flex items-center justify-center">
            <Button onClick={() => navigate('/dashboard')}>Go to Dashboard</Button>
        </div>
    );
  }

  const percentage = result.percentage;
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
    ? `You can retake the ${department} assessment from your dashboard when a retake is available.`
    : retake.reason === 'max_attempts'
      ? `You've used all ${retake.max_attempts} attempts for the ${department} assessment.`
      : retake.next_attempt_at
        ? `You can retake the ${department} assessment from ${formatRetakeDate(retake.next_attempt_at)} (${attemptsLeftText(retake)}).`
        : `You can retake the ${department} assessment from your dashboard (${attemptsLeftText(retake)}).`;

  // Based on what is actually true. Passing certifies; it never applies anyone, so say so.
  const next: NextStep = !passed
    ? {
        title: retake?.next_attempt_at ? `Retake from ${formatRetakeDate(retake.next_attempt_at)}` : "What happens next",
        body: `Your result is saved to your dashboard. ${retakeText}` +
          (jobOpen && !hasApplied ? ` When you pass, you can apply for ${job!.job_title} straight from your result.` : ''),
        primary: { label: "Return to Dashboard", to: "/dashboard" },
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
            secondary: { label: "Go to Dashboard", to: "/dashboard" },
          };

  const run = (action: Action) => (action.onClick ? action.onClick() : action.to && navigate(action.to));

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <Card className="max-w-lg w-full shadow-xl overflow-hidden">
        <CardContent className="p-0">
          {/* Header Status */}
          <div className={cn(
            "p-8 text-center space-y-4",
            passed ? "bg-emerald-50/50" : "bg-red-50/50"
          )}>
            <div className="flex justify-center">
              {passed ? (
                <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center animate-in zoom-in duration-300">
                  <CheckCircle className="w-10 h-10 text-emerald-600" />
                </div>
              ) : (
                <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center animate-in zoom-in duration-300">
                  <XCircle className="w-10 h-10 text-red-600" />
                </div>
              )}
            </div>

            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-1">
                {passed? 'Certification Earned!' : 'Assessment Failed'}
              </h2>
              <p className="text-slate-500 text-sm">
                {passed
                  ? `You have demonstrated proficiency in ${result.department_name} workplace scenarios.`
                  : `You did not reach the ${result.pass_mark ?? 50}% pass mark for ${result.department_name}.`
                }
              </p>
            </div>
          </div>

          <div className="p-8 space-y-6">
            {/* Next step, from the candidate's real state */}
            <div
              role="status"
              className={cn(
                "rounded-xl p-5 flex items-start gap-4 border",
                passed && !hasApplied ? "bg-amber-50 border-amber-200" : passed ? "bg-emerald-50 border-emerald-100" : "bg-slate-50 border-slate-200"
              )}
            >
              <div className={cn("p-2 rounded-lg shrink-0", passed && !hasApplied ? "bg-amber-100" : passed ? "bg-emerald-100" : "bg-slate-200/70")}>
                <Inbox className={cn("w-5 h-5", passed && !hasApplied ? "text-amber-700" : passed ? "text-emerald-700" : "text-slate-600")} />
              </div>
              <div className="min-w-0">
                <h4 className="font-semibold text-sm mb-1 text-slate-900">
                  {loadingNextStep ? "Checking your applications…" : next.title}
                </h4>
                {!loadingNextStep && (
                  <p className="text-sm leading-relaxed text-slate-700">{next.body}</p>
                )}
                {!loadingNextStep && passed && !jobOpen && !hasApplied && departmentRoles.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {departmentRoles.map(role => (
                      <li key={role._id}>
                        <button
                          onClick={() => navigate(`/jobs/${role._id}`)}
                          className="w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm hover:border-slate-300"
                        >
                          <span className="font-medium text-slate-900 truncate">{role.job_title}</span>
                          <span className="shrink-0 text-xs font-semibold text-slate-600">View & apply</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Accuracy Score</p>
                  <p className="text-3xl font-black text-slate-900 mt-1">{percentage}%</p>
                </div>
                <div className="text-center border-l border-slate-200">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Correct Answers</p>
                  <p className="text-3xl font-black text-slate-900 mt-1">{result.total_score}/{result.max_score}</p>
                </div>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <Button size="lg" className="w-full h-12 text-base" disabled={loadingNextStep || next.primary.busy} onClick={() => run(next.primary)}>
                {loadingNextStep ? <Loader2 className="w-4 h-4 animate-spin" /> : <>{next.primary.label}<ArrowRight className="w-4 h-4 ml-2" /></>}
              </Button>
              {next.secondary && !loadingNextStep && (
                <Button variant="ghost" className="w-full" onClick={() => run(next.secondary!)}>
                  {next.secondary.label}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
