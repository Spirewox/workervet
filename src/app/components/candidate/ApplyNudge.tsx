import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Award, Mail, X } from "lucide-react";
import { Button } from "../ui/button";
import { useJobs } from "../../hooks/useJobs";
import { MY_APPLICATIONS_KEY } from "../../hooks/useMyApplications";
import { IJob } from "../../interface/job.interface";
import { Department } from "../../interface/settings.interface";
import { axiosPost } from "../../lib/api";
import { useMyInvitations } from "../../hooks/useInvitations";
import { INVITATIONS_PATH } from "./Invitations";

const DISMISSED_KEY = "workervet.applyNudgeDismissed";
const MAX_SHOWN = 3;

const readDismissed = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? "[]");
  } catch {
    return [];
  }
};

const departmentName = (job: IJob) => (job.department as Department)?.department_name ?? "this department";

/**
 * Passing a department assessment is not an application. Reminds certified candidates about each open job in a
 * department they're certified for but haven't applied to. Each card can be dismissed (remembered per browser).
 * When the hiring team has sent a pending invitation for the job (spec 6), the invite replaces the nudge:
 * a short "You're invited" card here, or nothing when `showInvites` is false (the dashboard shows full
 * invitation cards itself).
 */
export const ApplyNudge = ({ enabled, showInvites = true }: { enabled: boolean; showInvites?: boolean }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: jobs } = useJobs(enabled, { page: 1, limit: 50 });
  const [dismissed, setDismissed] = useState<string[]>(readDismissed);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const { data: invitations } = useMyInvitations(enabled);
  const invitedJobIds = new Set(
    (invitations?.data ?? []).filter(i => i.status === "pending" && i.job).map(i => i.job!._id),
  );

  const certifiedNotApplied = (jobs?.data ?? []).filter(
    job => job._id && job.is_certified && !job.is_applied && job.is_active !== false,
  );
  const invited = showInvites ? certifiedNotApplied.filter(job => invitedJobIds.has(job._id!)) : [];
  const pending = certifiedNotApplied.filter(job => !invitedJobIds.has(job._id!) && !dismissed.includes(job._id!));
  if (!enabled || pending.length + invited.length === 0) return null;
  const invitationFor = (jobId: string) =>
    invitations?.data.find(i => i.status === "pending" && i.job?._id === jobId);

  const dismiss = (jobId: string) => {
    const next = [...dismissed, jobId];
    setDismissed(next);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable: dismissal lasts for this page view only.
    }
  };

  const apply = async (job: IJob) => {
    try {
      setApplyingId(job._id!);
      await axiosPost("jobs/application", { job: job._id }, true);
      toast.success(`Applied for ${job.job_title}. Track it in My applications.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to submit application");
    } finally {
      setApplyingId(null);
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: MY_APPLICATIONS_KEY });
    }
  };

  return (
    <section aria-label="Roles you can apply for" className="space-y-3">
      {invited.map(job => {
        const invitation = invitationFor(job._id!);
        return (
          <div key={`invite-${job._id}`} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
            <Mail className="hidden sm:block w-5 h-5 text-indigo-600 shrink-0" />
            <p className="flex-1 text-sm text-indigo-900">
              The hiring team invited you to {invitation?.type === "interview" ? "interview for" : "apply for"} <strong>{job.job_title}</strong>.
              Accept or decline the invitation.
            </p>
            <Button size="sm" onClick={() => navigate(invitation ? `${INVITATIONS_PATH}/${invitation._id}` : INVITATIONS_PATH)}>
              View invitation
            </Button>
          </div>
        );
      })}
      {pending.slice(0, MAX_SHOWN).map(job => (
        <div
          key={job._id}
          className="relative flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 pr-10"
        >
          <Award className="hidden sm:block w-5 h-5 text-emerald-600 shrink-0" />
          <p className="flex-1 text-sm text-emerald-900">
            You're certified for <strong>{departmentName(job)}</strong> but haven't applied to{" "}
            <strong>{job.job_title}</strong> yet. Certification isn't an application.
          </p>
          <div className="flex gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={() => navigate(`/jobs/${job._id}`)}>
              View role
            </Button>
            <Button size="sm" disabled={applyingId === job._id} onClick={() => apply(job)}>
              {applyingId === job._id ? "Applying..." : "Apply now"}
            </Button>
          </div>
          <button
            type="button"
            onClick={() => dismiss(job._id!)}
            aria-label={`Dismiss reminder for ${job.job_title}`}
            className="absolute top-2 right-2 p-1.5 rounded-md text-emerald-700/70 hover:text-emerald-900 hover:bg-emerald-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
      {pending.length > MAX_SHOWN && (
        <button onClick={() => navigate("/dashboard/jobs")} className="text-sm font-medium text-emerald-800 underline underline-offset-4">
          {pending.length - MAX_SHOWN} more role{pending.length - MAX_SHOWN === 1 ? "" : "s"} you can apply for
        </button>
      )}
    </section>
  );
};
