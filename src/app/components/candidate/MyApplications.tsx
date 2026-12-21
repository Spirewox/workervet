import {
  Briefcase,
  MapPin,
  ArrowRight,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  BarChart3,
  ChevronDown,
  RotateCcw,
  GraduationCap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { axiosPost } from "../../lib/api";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { Department } from "../../interface/settings.interface";
import { useAuth } from "../../context/AuthContext";
import {
  ApplicationStatus,
  IApplication,
  IApplicationResult,
  useMyApplications,
} from "../../hooks/useApplications";
import { useCandidateAssessmentList } from "../../hooks/useDashboard";
import { useCandidateSkills } from "../../hooks/useCandidates";
import { CertificateAction } from "./CertificateAction";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../ui/pagination";

const STATUS_META: Record<
  ApplicationStatus,
  { label: string; variant: "default" | "secondary" | "success" | "warning" | "destructive" | "outline" }
> = {
  pending: { label: "Pending", variant: "outline" },
  under_review: { label: "Under review", variant: "secondary" },
  shortlisted: { label: "Shortlisted", variant: "warning" },
  hired: { label: "Hired", variant: "success" },
  rejected: { label: "Not selected", variant: "destructive" },
};

const formatDate = (value?: Date | string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const departmentId = (dept?: string | Department) =>
  typeof dept === "string" ? dept : dept?._id;


const ResultBreakdown = ({
  result,
  departmentId,
}: {
  result?: IApplicationResult;
  departmentId?: string;
}) => {
  const navigate = useNavigate();
  const [showBreakdown, setShowBreakdown] = useState(false);

  if (!result || (!result.submitted_at && result.status !== "in_progress")) {
    return (
      <div className="border-t border-border pt-4 space-y-3">
        <p className="text-sm text-muted-foreground">No test on record for this job yet.</p>
        <Button
          variant="outline"
          className="w-full"
          onClick={() => departmentId && navigate(`/assessment/${encodeURIComponent(departmentId)}`)}
          disabled={!departmentId}
        >
          Take the test
        </Button>
      </div>
    );
  }

  const passed = result.result === "pass";
  const inProgress = result.status === "in_progress" && !result.submitted_at;

  return (
    <div className="border-t border-border pt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-label tracking-label font-semibold uppercase text-muted-foreground">
          Test result
        </span>
        {inProgress ? (
          <Badge variant="outline" className="gap-1">
            <Clock className="w-3 h-3" /> In progress
          </Badge>
        ) : passed ? (
          <Badge variant="success" className="gap-1">
            <CheckCircle className="w-3 h-3" /> Passed
          </Badge>
        ) : (
          <Badge variant="destructive" className="gap-1">
            <XCircle className="w-3 h-3" /> Not passed
          </Badge>
        )}
      </div>

      {!inProgress && (
        <>
          <div className="flex items-baseline justify-between">
            <p className="font-display font-extrabold text-2xl tracking-display text-foreground">
              {result.percentage ?? 0}%
            </p>
            <p className="text-sm text-muted-foreground">{result.score || "—"} correct</p>
          </div>
          <Progress value={result.percentage ?? 0} className="h-1.5" />
        </>
      )}

      <p className="text-xs text-muted-foreground">
        {inProgress
          ? "The test is still open."
          : result.submitted_at
            ? `Submitted ${formatDate(result.submitted_at)} · pass mark 70%`
            : "Pass mark 70%"}
      </p>

      {!inProgress && !!result.skills?.length && (
        <div>
          <button
            onClick={() => setShowBreakdown((v) => !v)}
            className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showBreakdown ? "rotate-180" : ""}`} />
            {showBreakdown ? "Hide score breakdown" : "View score breakdown"}
          </button>
          {showBreakdown && (
            <div className="mt-3 space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-200">
              {result.skills.map((skill) => (
                <div key={skill.skill_name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground-secondary">{skill.skill_name}</span>
                    <span className="font-semibold text-foreground tabular-nums">{skill.percentage}%</span>
                  </div>
                  <Progress value={skill.percentage} className="h-1" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// The card's actions, pinned to its foot so every card in the row lines up.
const CardActions = ({
  result,
  departmentId,
  courseTitle,
  jobId,
}: {
  result?: IApplicationResult;
  departmentId?: string;
  courseTitle?: string;
  jobId?: string;
}) => {
  const navigate = useNavigate();
  const [retaking, setRetaking] = useState(false);

  const handleRetake = async () => {
    if (!departmentId) return;
    try {
      setRetaking(true);
      await axiosPost(`assessment/candidate/departments/${departmentId}`, {}, true);
      navigate(`/assessment/${encodeURIComponent(departmentId)}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't start the test");
    } finally {
      setRetaking(false);
    }
  };

  const submitted = !!result?.submitted_at;
  const passed = result?.result === "pass";
  const failed = submitted && !passed;

  return (
    <div className="mt-auto border-t border-border pt-4 flex flex-col gap-2">
      {submitted && passed && result?.assessment_id && (
        <CertificateAction
          assessmentId={result.assessment_id}
          courseTitle={courseTitle || "Test"}
          scoreLabel={`${result.percentage ?? 0}%`}
          className="w-full"
        />
      )}
      {failed && (
        <>
          <Button variant="outline" className="w-full" onClick={handleRetake} disabled={retaking || !departmentId}>
            <RotateCcw className="w-3.5 h-3.5" />
            {retaking ? "Starting the test..." : "Retake the test"}
          </Button>
          <Button variant="outline" className="w-full" onClick={() => navigate("/dashboard/training")}>
            <GraduationCap className="w-3.5 h-3.5" /> Open training
          </Button>
        </>
      )}
      <Button
        variant="ghost"
        className="w-full text-foreground-secondary"
        disabled={!jobId}
        onClick={() => jobId && navigate(`/jobs/${jobId}`)}
      >
        View job <ArrowRight className="w-4 h-4" />
      </Button>
    </div>
  );
};

const SkillProfilePanel = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const { data: skills, isLoading } = useCandidateSkills(user?._id ?? "");

  if (isLoading || !skills || !skills.skills?.length) return null;

  return (
    <div className="bg-white rounded-xl border border-border p-6">
      <button
        className="w-full flex items-center justify-between text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-accent flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Your trait profile</h2>
            <p className="text-xs text-muted-foreground">
              Across {skills.total_assessments} test{skills.total_assessments === 1 ? "" : "s"} ·{" "}
              {Math.round(skills.avg_score)}% avg · {Math.round(skills.pass_rate)}% pass rate
            </p>
          </div>
        </div>
        <ChevronDown className={`w-5 h-5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {skills.skills.map((skill) => {
            const pct = skill.percentage ?? 0;
            const tone = scoreTone(pct);
            return (
              <div key={skill.skill_id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground-secondary">{skill.skill_name}</span>
                  {skill.percentage != null ? (
                    <span className={`font-semibold ${tone.text}`}>{pct}%</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">{skill.message || "No data"}</span>
                  )}
                </div>
                {skill.percentage != null && <Progress value={pct} className={tone.bar} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const MyApplicationsPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const limit = 12;

  const { data, isLoading, isError } = useMyApplications(!!user?._id, { page, limit });
  const { data: assessments } = useCandidateAssessmentList(!!user?._id);

  const applications = data?.data ?? [];
  const totalPages = data?.meta?.totalPages || 1;

  // Map a job's department -> the candidate's assessment for that department,
  // used as a fallback when the application has no embedded result.
  const assessmentByDept = useMemo(() => {
    const map = new Map<string, IApplicationResult>();
    (assessments ?? []).forEach((a) => {
      if (a.department?._id) map.set(a.department._id, a);
    });
    return map;
  }, [assessments]);

  // Prefer a per-application result from the backend; otherwise fall back to
  // the candidate's department-level assessment result.
  const resolveResult = (application: IApplication): IApplicationResult | undefined =>
    application.assessment ??
    application.result ??
    assessmentByDept.get(departmentId(application.job?.department) ?? "");

  const shown = statusFilter === "all"
    ? applications
    : applications.filter((a) => a.status === statusFilter);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">On record</p>
        <h1 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground mt-1">My applications.</h1>
        <p className="text-muted-foreground mt-2">
          Each application, with the test result behind it.
        </p>
      </div>

      <SkillProfilePanel />

      {!isLoading && !isError && applications.length > 0 && (
        <div className="wv-toolbar">
          <button type="button" className="wv-filter" aria-pressed={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
            All
          </button>
          {(Object.keys(STATUS_META) as ApplicationStatus[])
            .filter((k) => applications.some((a) => a.status === k))
            .map((k) => (
              <button key={k} type="button" className="wv-filter" aria-pressed={statusFilter === k} onClick={() => setStatusFilter(k)}>
                {STATUS_META[k].label}
              </button>
            ))}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-72 rounded-xl border border-border bg-white animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div className="text-left py-12 bg-white rounded-xl border border-dashed border-border">
          <FileText className="w-12 h-12 text-muted-foreground mb-3" />
          <p className="text-muted-foreground">We couldn't load your applications right now.</p>
        </div>
      ) : applications.length === 0 ? (
        <div className="text-left py-12 bg-white rounded-xl border border-dashed border-border">
          <Briefcase className="w-12 h-12 text-muted-foreground mb-3" />
          <p className="text-muted-foreground mb-4">You haven't applied to any jobs yet.</p>
          <Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>
            View open jobs
          </Button>
        </div>
      ) : (
        <>
          {shown.length === 0 && (
            <div className="border border-dashed border-border rounded-control bg-white p-8">
              <p className="font-semibold text-foreground">Nothing with that standing.</p>
              <p className="text-sm text-muted-foreground mt-1">Pick another filter to see the rest.</p>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {shown.map((application) => {
              const job = application.job;
              const department = job?.department as Department | undefined;
              const status = STATUS_META[application.status] ?? STATUS_META.pending;
              const result = resolveResult(application);
              const deptId = departmentId(application.job?.department);

              return (
                <div
                  key={application._id}
                  className="bg-card rounded-card shadow-resting hover:shadow-raised transition-shadow p-6 flex flex-col gap-4"
                >
                  {/* Job */}
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-control bg-accent text-primary flex items-center justify-center font-bold text-sm shrink-0">
                      {department?.department_name?.substring(0, 2).toUpperCase() || "JB"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-foreground leading-snug line-clamp-2">
                        {job?.job_title || "Job"}
                      </h3>
                      {department?.department_name && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {department.department_name}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Standing, where and when */}
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
                    <Badge variant={status.variant}>{status.label}</Badge>
                    {job?.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {job.location}
                      </span>
                    )}
                    {application.createdAt && <span>Applied {formatDate(application.createdAt)}</span>}
                  </div>

                  <ResultBreakdown result={result} departmentId={deptId} />

                  <CardActions
                    result={result}
                    departmentId={deptId}
                    courseTitle={department?.department_name}
                    jobId={job?._id}
                  />
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <Pagination className="mt-6">
              <PaginationPrevious
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              />
              <PaginationContent>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                  <PaginationItem key={num}>
                    <PaginationLink isActive={num === page} onClick={() => setPage(num)}>
                      {num}
                    </PaginationLink>
                  </PaginationItem>
                ))}
              </PaginationContent>
              <PaginationNext
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              />
            </Pagination>
          )}
        </>
      )}
    </div>
  );
};
