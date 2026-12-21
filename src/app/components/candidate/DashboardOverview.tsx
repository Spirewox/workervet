import { ArrowRight, CheckCircle, ChevronDown, Clock, FlatIcon, GraduationCap, XCircle, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { DateRangeFilter } from "../brand/DateRangeFilter";
import { EmptyState } from "../brand/EmptyState";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { inRange, useDateRange } from "../../lib/dateRange";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../ui/card";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { useCandidateAssessmentList, useCandidateAssessmentMetrics, type CandidateAssessmentListRes } from "../../hooks/useDashboard";
import { useCandidateSkills } from "../../hooks/useCandidates";
import { CertificateAction } from "./CertificateAction";
import { useAuth } from "../../context/AuthContext";
import { axiosPost } from "../../lib/api";

const PASS_THRESHOLD = 70;


const formatDate = (value?: Date | string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

const ScoreBreakdown = ({ skills }: { skills?: { skill_name: string; percentage: number }[] }) => {
  const [open, setOpen] = useState(false);
  if (!skills?.length) return null;

  return (
    <div className="mt-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        {open ? "Hide score breakdown" : "View score breakdown"}
      </button>

      {open && (
        <div className="mt-3 space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-200">
          {skills.map((skill) => (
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
  );
};

// Brand tile: a label, one number, one line of words. `plate` is the dark
// tile for the number the page is about — at most one in a row.
const StatTile = ({ label, value, sub, plate = false }: {
  label: string; value: React.ReactNode; sub: string; plate?: boolean;
}) => (
  <div className={plate
    ? "rounded-card bg-plate text-plate-foreground p-6"
    : "rounded-card bg-card p-6 shadow-resting"}>
    <p className={`text-label tracking-label uppercase font-semibold ${plate ? "text-(--wv-carbon)" : "text-muted-foreground"}`}>{label}</p>
    <p className="font-display font-extrabold text-4xl tracking-display mt-3">{value}</p>
    <p className={`text-sm mt-1 ${plate ? "text-plate-foreground" : "text-muted-foreground"}`}>{sub}</p>
  </div>
);

type Test = CandidateAssessmentListRes;
const passed = (t: Test) => t.result === "pass";
const notPassed = (t: Test) => !passed(t) && (t.result === "fail" || t.status === "expired");

const Standing = ({ test }: { test: Test }) =>
  passed(test) ? (
    <Badge variant="success" className="gap-1"><CheckCircle className="w-3 h-3" /> Certified</Badge>
  ) : notPassed(test) ? (
    <Badge variant="destructive" className="gap-1"><XCircle className="w-3 h-3" /> Not passed</Badge>
  ) : test.status === "in_progress" ? (
    <Badge variant="outline" className="gap-1"><Clock className="w-3 h-3" /> In progress</Badge>
  ) : (
    <Badge variant="outline">Not started</Badge>
  );

const TestActions = ({ test, primary, onTake }: { test: Test; primary?: boolean; onTake: (dept: string) => void }) => {
  const navigate = useNavigate();
  if (passed(test)) {
    return (
      <CertificateAction
        assessmentId={test.assessment_id}
        courseTitle={test.department.name}
        scoreLabel={`${test.percentage ?? 0}%`}
        className="w-full"
      />
    );
  }
  if (notPassed(test)) {
    return (
      <div className="w-full flex flex-col gap-2">
        <Button variant="outline" className="w-full" onClick={() => onTake(test.department._id)}>
          Retake the test <ArrowRight className="w-4 h-4" />
        </Button>
        <Button variant="outline" className="w-full" onClick={() => navigate("/dashboard/training")}>
          <GraduationCap className="w-4 h-4" /> Open training
        </Button>
      </div>
    );
  }
  return (
    <Button onClick={() => onTake(test.department._id)} className="w-full" variant={primary ? "default" : "outline"}>
      {!test.status ? "Take the test" : "Continue the test"} <ArrowRight className="w-4 h-4" />
    </Button>
  );
};

const TestCard = ({ assessment, isTarget, weakCategories, onTake }: {
  assessment: Test; isTarget: boolean; weakCategories: string[]; onTake: (dept: string) => void;
}) => {
  const isPassed = passed(assessment);
  const isFailed = notPassed(assessment);
  return (
    <Card className={`flex flex-col transition-shadow hover:shadow-raised ${isTarget && !isPassed ? "ring-1 ring-ring/20" : ""}`}>
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <FlatIcon name={departmentIcon(assessment.department.name)} className="w-10 h-10" />
            <CardTitle className="text-base leading-tight">{assessment.department.name}</CardTitle>
          </div>
          {isTarget && !isPassed && (
            <Badge variant="secondary" className="whitespace-nowrap shrink-0">Target</Badge>
          )}
        </div>
        <CardDescription className="mt-3">
          Timed workplace scenarios score trust, integrity, ethics and communication.
        </CardDescription>
      </CardHeader>
      <CardContent className="pb-3">
        <Standing test={assessment} />

        {(isPassed || isFailed) && (
          <div className="mt-4 border-t border-border pt-3 space-y-2">
            <div className="flex items-baseline justify-between">
              <p className="font-display font-extrabold text-2xl tracking-display text-foreground">
                {assessment.percentage ?? 0}%
              </p>
              <p className="text-sm text-muted-foreground">{assessment.score || "—"} correct</p>
            </div>
            <Progress value={assessment.percentage ?? 0} className="h-1.5" />
            {assessment.submitted_at && (
              <p className="text-xs text-muted-foreground">Submitted {formatDate(assessment.submitted_at)} · pass mark 70%</p>
            )}
            <ScoreBreakdown skills={assessment.skills} />
          </div>
        )}

        {isFailed && (
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-label tracking-label font-semibold uppercase text-muted-foreground">
              The way back
            </p>
            {weakCategories.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {weakCategories.slice(0, 3).map((cat) => (
                  <Badge key={cat} variant="outline">{cat}</Badge>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Train the traits you missed, then retake the test.
              </p>
            )}
          </div>
        )}
      </CardContent>
      <CardFooter className="mt-auto">
        <TestActions test={assessment} primary={isTarget} onTake={onTake} />
      </CardFooter>
    </Card>
  );
};

export const DashboardOverviewPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: metric } = useCandidateAssessmentMetrics(!!user?._id);
  const { data: assessments } = useCandidateAssessmentList(!!user?._id);
  const { data: skills } = useCandidateSkills(user?._id ?? "");
  const [view, setView] = useViewMode("tests");
  const [range, setRange] = useDateRange("all");
  const [openRow, setOpenRow] = useState<string | null>(null);

  // Categories the candidate scored below the benchmark, surfaced as
  // training suggestions on tests not passed.
  const weakCategories = (skills?.skills ?? [])
    .filter((s) => s.percentage != null && (s.percentage as number) < PASS_THRESHOLD)
    .map((s) => s.skill_name);

  const handleSelectDepartment = async (dept: string) => {
    await axiosPost(`assessment/candidate/departments/${dept}`, {}, true);
    navigate(`/assessment/${encodeURIComponent(dept)}`);
  };

  // The target may arrive as a name, an id, or the whole department.
  const isTarget = (t: Test) => {
    const target = user?.target_department as string | { _id?: string } | undefined;
    if (!target) return false;
    return typeof target === "string"
      ? target === t.department.name || target === t.department._id
      : target._id === t.department._id;
  };

  // A test still to be taken has no date, so it stays whatever the dates are.
  const shown = (assessments ?? []).filter((t) => !t.submitted_at || inRange(range, t.submitted_at));

  return (
    <div className="space-y-8">
      <PageHead icon="results" label="Your record" title="Dashboard.">Your tests, certificates and training.</PageHead>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
        <StatTile label="Tests passed" value={metric?.assessments_passed ?? 0} sub="On record" plate />
        <StatTile label="Certificates earned" value={metric?.departments_verified ?? 0} sub="Departments verified" />
        <StatTile label="Tests to take" value={metric?.active_assessments ?? 0} sub="Waiting in your queue" />
      </div>

      <section className="space-y-4" aria-labelledby="your-tests">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="your-tests" className="font-display font-extrabold text-h3 tracking-display">Your tests.</h2>
          {!!assessments?.length && <ViewToggle view={view} onChange={setView} />}
        </div>

        {!!assessments?.length && <DateRangeFilter range={range} onChange={setRange} />}

        {assessments?.length === 0 ? (
          <EmptyState figure="test" title="No tests yet."
            action={<Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>View open jobs</Button>}>
            Pick a job and the test comes with it. Your results are kept here.
          </EmptyState>
        ) : assessments && shown.length === 0 ? (
          <EmptyState figure="searching" title="No tests in these dates."
            action={<Button variant="outline" onClick={() => setRange({ key: "all" })}>Show all time</Button>}>
            {range.label}. Choose a longer period to see more.
          </EmptyState>
        ) : view === "table" ? (
          <DataTable
            label="Your tests"
            rows={shown}
            rowKey={(t) => t.assessment_id}
            columns={[
              { key: "test", head: "Test", cell: (t) => (
                <div className="flex items-center gap-3">
                  <FlatIcon name={departmentIcon(t.department.name)} className="w-10 h-10" />
                  <span className="font-semibold text-foreground">{t.department.name}</span>
                </div>
              ) },
              { key: "result", head: "Result", cell: (t) => <Standing test={t} /> },
              { key: "score", head: "Score", num: true, cell: (t) => (t.submitted_at ? `${t.percentage ?? 0}%` : "—") },
              { key: "date", head: "Submitted", cell: (t) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(t.submitted_at) || "—"}</span> },
              { key: "more", head: "Actions", actions: true, cell: (t) => (
                <Button size="sm" variant="outline" aria-expanded={openRow === t.assessment_id}
                  onClick={() => setOpenRow((o) => (o === t.assessment_id ? null : t.assessment_id))}>
                  {openRow === t.assessment_id ? "Close" : "View result"}
                  <ChevronDown className={`w-4 h-4 transition-transform ${openRow === t.assessment_id ? "rotate-180" : ""}`} />
                </Button>
              ) },
            ]}
            expanded={(t) => openRow === t.assessment_id && (
              <div className="grid gap-6 md:grid-cols-[1fr_260px] animate-in fade-in slide-in-from-top-2 duration-200">
                {t.skills?.length ? (
                  <dl className="wv-bars">
                    {t.skills.map((k) => (
                      <div key={k.skill_name} className="contents">
                        <dt>{k.skill_name}</dt>
                        <dd className="wv-bars__track"><span className="wv-bars__fill" style={{ width: `${k.percentage}%` }} /></dd>
                        <dd className="wv-bars__value">{k.percentage}%</dd>
                      </div>
                    ))}
                  </dl>
                ) : <p className="text-muted-foreground">No score breakdown for this test yet.</p>}
                <TestActions test={t} primary={isTarget(t)} onTake={handleSelectDepartment} />
              </div>
            )}
            foot={<span>{shown.length} of {assessments?.length ?? 0} tests</span>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {shown.map((t) => (
              <TestCard key={t.assessment_id} assessment={t} isTarget={isTarget(t)} weakCategories={weakCategories} onTake={handleSelectDepartment} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
