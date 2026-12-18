import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Briefcase, Loader2 } from "lucide-react";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";
import { MyApplication, MyApplicationStatus, useMyApplications } from "../../hooks/useMyApplications";

export const MY_APPLICATIONS_ANCHOR = "my-applications";
export const MY_APPLICATIONS_PATH = `/dashboard#${MY_APPLICATIONS_ANCHOR}`;

const STATUS_STYLES: Record<MyApplicationStatus, string> = {
  under_review: "bg-sky-50 text-sky-700 border-sky-200",
  interview: "bg-indigo-50 text-indigo-700 border-indigo-200",
  offer: "bg-amber-50 text-amber-800 border-amber-200",
  hired: "bg-emerald-50 text-emerald-700 border-emerald-200",
  not_progressing: "bg-slate-100 text-slate-600 border-slate-200",
};

export const ApplicationStatusChip = ({ application, className }: { application: Pick<MyApplication, "status" | "status_label">; className?: string }) => (
  <span
    className={cn(
      "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
      STATUS_STYLES[application.status] ?? STATUS_STYLES.under_review,
      className,
    )}
  >
    {application.status_label}
  </span>
);

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

/** The candidate's applications and where each one stands. */
export const MyApplications = ({ enabled }: { enabled: boolean }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const sectionRef = useRef<HTMLElement>(null);
  const { data: applications, isLoading, isError } = useMyApplications(enabled);

  useEffect(() => {
    if (location.hash === `#${MY_APPLICATIONS_ANCHOR}` && !isLoading) {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [location.hash, isLoading]);

  return (
    <section ref={sectionRef} id={MY_APPLICATIONS_ANCHOR} className="space-y-4 scroll-mt-40" aria-labelledby="my-applications-heading">
      <div>
        <h2 id="my-applications-heading" className="text-xl font-semibold tracking-tight">My applications</h2>
        <p className="text-sm text-slate-500">Where each application stands. We update this as the hiring team reviews it.</p>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-6">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading your applications…
        </div>
      ) : isError ? (
        <p className="text-sm text-red-600 py-6">We couldn't load your applications. Refresh the page to try again.</p>
      ) : !applications?.length ? (
        <div className="text-center py-10 bg-white rounded-xl border border-dashed border-slate-200">
          <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">You haven't applied for any roles yet.</p>
          <p className="text-sm text-slate-500 mb-4">Pass a department assessment, then apply in one click.</p>
          <Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>
            Browse the job board <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      ) : (
        <ul className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {applications.map(application => (
            <li key={application._id}>
              <button
                type="button"
                onClick={() => application.job_is_open && navigate(`/jobs/${application.job_id}`)}
                disabled={!application.job_is_open}
                className={cn(
                  "w-full text-left px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4",
                  application.job_is_open ? "hover:bg-slate-50 cursor-pointer" : "cursor-default",
                )}
              >
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{application.job_title ?? "Role removed"}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {[application.department_name, `Applied ${formatDate(application.applied_at)}`, !application.job_is_open && "Role closed"]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <ApplicationStatusChip application={application} className="self-start sm:self-center" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
