import { MapPin, ArrowRight, CheckCircle, XCircle, Clock, ChevronDown, FlatIcon, jobIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { FilterChips, FilterPanel } from "../brand/FilterPanel";
import { LoadingCards } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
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
import { PhonePrompt } from "./PhonePrompt";
import { TestNextSteps, TraitMarks } from "./TestOutcome";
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
  interview: { label: "Interview", variant: "secondary" },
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

      {!inProgress && <TraitMarks traits={result.skills} />}
    </div>
  );
};

// The card's actions, pinned to its foot so every card in the row lines up.
const CardActions = ({ result, departmentId, testName, jobId }: {
  result?: IApplicationResult;
  departmentId?: string;
  testName?: string;
  jobId?: string;
}) => {
  const navigate = useNavigate();
  const [retaking, setRetaking] = useState(false);

  const retake = async () => {
    if (!departmentId) return;
    try {
      setRetaking(true);
      await axiosPost(`assessment/candidate/departments/${departmentId}`, {}, true);
      navigate(`/assessment/${encodeURIComponent(departmentId)}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The test did not open. Try again.");
    } finally {
      setRetaking(false);
    }
  };

  return (
    <div className="mt-auto border-t border-border pt-4 flex flex-col gap-2">
      {result?.submitted_at && (
        <TestNextSteps
          assessmentId={result.assessment_id}
          testName={testName || "Character"}
          traits={result.skills}
          passed={result.result === "pass"}
          onRetake={departmentId ? () => void retake() : undefined}
          retaking={retaking}
        />
      )}
      <Button variant="ghost" className="w-full text-foreground-secondary" disabled={!jobId} onClick={() => jobId && navigate(`/jobs/${jobId}`)}>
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
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex items-center gap-3">
          <FlatIcon name="results" className="w-10 h-10" />
          <div>
            <h2 className="text-lg font-semibold text-foreground">Your trait profile</h2>
            <p className="text-xs text-muted-foreground">
              Across {skills.total_assessments} test{skills.total_assessments === 1 ? "" : "s"} ·{" "}
              Average score {Math.round(skills.avg_score)}%, pass rate {Math.round(skills.pass_rate)}%
            </p>
          </div>
        </div>
        <ChevronDown className={`w-5 h-5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {skills.skills.map((skill) => {
            const pct = skill.percentage ?? 0;
            return (
              <div key={skill.skill_id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground-secondary">{skill.skill_name}</span>
                  {skill.percentage != null ? (
                    <span className="font-semibold text-foreground tabular-nums">{pct}%</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">{skill.message || "No data"}</span>
                  )}
                </div>
                {skill.percentage != null && <Progress value={pct} className="h-1.5" />}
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
  const [view, setView] = useViewMode("applications");
  const [openRow, setOpenRow] = useState<string | null>(null);
  const limit = 12;

  const { data, isLoading, isError, refetch } = useMyApplications(!!user?._id, { page, limit });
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
      <PageHead icon="document" label="On record" title="My applications.">
        Each application, with the test result behind it.
      </PageHead>

      <PhonePrompt />

      <SkillProfilePanel />

      {!isLoading && !isError && applications.length > 0 && (
        <FilterPanel
          list="applications"
          start={<p className="text-foreground-secondary"><span className="font-semibold text-foreground">{shown.length}</span> application{shown.length === 1 ? "" : "s"}</p>}
          end={<ViewToggle view={view} onChange={setView} />}
          applied={statusFilter === "all" ? [] : [STATUS_META[statusFilter].label]}
          onClear={() => setStatusFilter("all")}
        >
          <FilterChips label="Standing" value={statusFilter} onChange={(v) => setStatusFilter(v as typeof statusFilter)}
            options={[
              { value: "all", label: "All" },
              ...(Object.keys(STATUS_META) as ApplicationStatus[])
                .filter((k) => applications.some((a) => a.status === k))
                .map((k) => ({ value: k, label: STATUS_META[k].label })),
            ]} />
        </FilterPanel>
      )}

      {isLoading ? (
        <LoadingCards count={6} label="Loading your applications" />
      ) : isError ? (
        <EmptyState figure="searching" title="Your applications did not load."
          action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>
          They are still on record. Check your connection and try again.
        </EmptyState>
      ) : applications.length === 0 ? (
        <EmptyState figure="jobs" title="No applications yet."
          action={<Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>View open jobs</Button>}>
          Apply for a job and it is kept here, with your test result beside it.
        </EmptyState>
      ) : (
        <>
          {shown.length === 0 ? (
            <EmptyState figure="searching" title="Nothing with that standing."
              action={<Button variant="outline" onClick={() => setStatusFilter("all")}>Show all applications</Button>} />
          ) : view === "table" ? (
            <DataTable
              label="My applications"
              rows={shown}
              rowKey={(a) => a._id}
              columns={[
                { key: "job", head: "Job", cell: (a) => {
                  const dept = (a.job?.department as Department | undefined)?.department_name;
                  return (
                    <div className="flex items-center gap-3">
                      <FlatIcon name={jobIcon(a.job ?? {})} className="w-10 h-10" />
                      <div>
                        <p className="font-semibold text-foreground">{a.job?.job_title || "Job"}</p>
                        <p className="text-sm text-muted-foreground">{[a.job?.employer_name, dept, a.job?.location].filter(Boolean).join(", ")}</p>
                      </div>
                    </div>
                  );
                } },
                { key: "standing", head: "Standing", cell: (a) => {
                  const m = STATUS_META[a.status] ?? STATUS_META.pending;
                  return <Badge variant={m.variant}>{m.label}</Badge>;
                } },
                { key: "result", head: "Test", cell: (a) => {
                  const r = resolveResult(a);
                  if (!r?.submitted_at) return <span className="text-muted-foreground">{r?.status === "in_progress" ? "In progress" : "Not taken"}</span>;
                  return r.result === "pass"
                    ? <Badge variant="success" className="gap-1"><CheckCircle className="w-3 h-3" /> Passed</Badge>
                    : <Badge variant="destructive" className="gap-1"><XCircle className="w-3 h-3" /> Not passed</Badge>;
                } },
                { key: "score", head: "Score", num: true, cell: (a) => {
                  const r = resolveResult(a);
                  return r?.submitted_at ? `${r.percentage ?? 0}%` : "—";
                } },
                { key: "applied", head: "Applied", cell: (a) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(a.createdAt) || "—"}</span> },
                { key: "more", head: "Actions", actions: true, cell: (a) => (
                  <Button size="sm" variant="outline" aria-expanded={openRow === a._id}
                    onClick={() => setOpenRow((o) => (o === a._id ? null : a._id))}>
                    {openRow === a._id ? "Close" : "View record"}
                    <ChevronDown className={`w-4 h-4 transition-transform ${openRow === a._id ? "rotate-180" : ""}`} />
                  </Button>
                ) },
              ]}
              expanded={(a) => openRow === a._id && (
                <div className="grid gap-6 md:grid-cols-[1fr_260px] animate-in fade-in slide-in-from-top-2 duration-200">
                  <ResultBreakdown result={resolveResult(a)} departmentId={departmentId(a.job?.department)} />
                  <CardActions
                    result={resolveResult(a)}
                    departmentId={departmentId(a.job?.department)}
                    testName={(a.job?.department as Department | undefined)?.department_name}
                    jobId={a.job?._id}
                  />
                </div>
              )}
              foot={<span>{shown.length} application{shown.length === 1 ? "" : "s"} shown</span>}
            />
          ) : (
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
                    <FlatIcon name={jobIcon(job ?? {})} className="w-10 h-10" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-foreground leading-snug line-clamp-2">
                        {job?.job_title || "Job"}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-0.5 truncate">
                        {[job?.employer_name, department?.department_name].filter(Boolean).join(", ")}
                      </p>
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
                    testName={department?.department_name}
                    jobId={job?._id}
                  />
                </div>
              );
            })}
          </div>
          )}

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
