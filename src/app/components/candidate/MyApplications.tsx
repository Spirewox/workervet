import { useNavigate } from "react-router-dom";
import { ArrowRight, FlatIcon, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { LoadingCards } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { useAuth } from "../../context/AuthContext";
import { MyApplication, MyApplicationStatus, useMyApplications } from "../../hooks/useMyApplications";

export const MY_APPLICATIONS_PATH = "/dashboard/applications";

/** Spec 5's friendly statuses (the server folds the internal pipeline steps). */
const STATUS_VARIANT: Record<MyApplicationStatus, "secondary" | "default" | "warning" | "success" | "outline"> = {
  under_review: "secondary",
  interview: "default",
  offer: "warning",
  hired: "success",
  not_progressing: "outline",
};

export const ApplicationStatusChip = ({ application, className }: { application: Pick<MyApplication, "status" | "status_label">; className?: string }) => (
  <Badge variant={STATUS_VARIANT[application.status] ?? "secondary"} className={className}>
    {application.status_label}
  </Badge>
);

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

const where = (a: MyApplication) =>
  [a.department_name, `Applied ${formatDate(a.applied_at)}`, !a.job_is_open && "Role closed"].filter(Boolean).join(" · ");

/** Every application the candidate made and where each one stands. */
export const MyApplications = ({ enabled }: { enabled: boolean }) => {
  const navigate = useNavigate();
  const { data: applications, isLoading, isError } = useMyApplications(enabled);
  const [view, setView] = useViewMode("applications");
  const open = (a: MyApplication) => a.job_is_open && navigate(`/jobs/${a.job_id}`);

  if (isLoading) return <LoadingCards count={3} label="Loading your applications" />;
  if (isError) {
    return (
      <EmptyState figure="searching" title="Your applications did not load."
        action={<Button variant="outline" onClick={() => window.location.reload()}>Try again</Button>}>
        Check your connection, then try again.
      </EmptyState>
    );
  }
  if (!applications?.length) {
    return (
      <EmptyState figure="jobs" title="No applications yet."
        action={<Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>See open jobs <ArrowRight className="w-4 h-4" /></Button>}>
        Pass the test for a job, then apply in one step. Each application and where it stands shows here.
      </EmptyState>
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="my-applications-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="my-applications-heading" className="font-display font-extrabold text-h3 tracking-display">
          {applications.length} application{applications.length === 1 ? "" : "s"}.
        </h2>
        <ViewToggle view={view} onChange={setView} />
      </div>
      {view === "table" ? (
        <DataTable
          label="Your applications"
          rows={applications}
          rowKey={(a) => a._id}
          columns={[
            { key: "job", head: "Job", cell: (a) => (
              <div className="flex items-center gap-3">
                <FlatIcon name={departmentIcon(a.department_name ?? "")} className="w-10 h-10" />
                <span className="font-semibold text-foreground">{a.job_title ?? "Role removed"}</span>
              </div>
            ) },
            { key: "dept", head: "Area", cell: (a) => <span className="text-muted-foreground">{a.department_name ?? "—"}</span> },
            { key: "date", head: "Applied", cell: (a) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(a.applied_at)}</span> },
            { key: "status", head: "Where it stands", cell: (a) => <ApplicationStatusChip application={a} /> },
            { key: "open", head: "Actions", actions: true, cell: (a) => a.job_is_open
              ? <Button size="sm" variant="outline" onClick={() => open(a)}>View the job</Button>
              : <span className="text-sm text-muted-foreground">Role closed</span> },
          ]}
        />
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {applications.map((a) => (
            <li key={a._id} className="rounded-card bg-card shadow-resting p-6 flex flex-col gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <FlatIcon name={departmentIcon(a.department_name ?? "")} className="w-10 h-10 shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold text-foreground break-words">{a.job_title ?? "Role removed"}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">{where(a)}</p>
                </div>
              </div>
              <ApplicationStatusChip application={a} />
              {a.job_is_open && (
                <Button variant="outline" className="mt-auto w-full" onClick={() => open(a)}>View the job <ArrowRight className="w-4 h-4" /></Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export const MyApplicationsPage = () => {
  const { user } = useAuth();
  return (
    <div className="space-y-8">
      <PageHead icon="document" label="Your applications" title="My applications.">
        Where each application stands. It changes as the hiring team reviews it.
      </PageHead>
      <MyApplications enabled={!!user?._id} />
    </div>
  );
};
