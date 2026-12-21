import { ArrowRight, CheckCircle, ChevronDown, Clock, FlatIcon, XCircle, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { DateRangeFilter } from "../brand/DateRangeFilter";
import { EmptyState } from "../brand/EmptyState";
import { LoadingCards } from "../brand/Loader";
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
import { MyInterviews } from "./InterviewCard";
import { PhonePrompt } from "./PhonePrompt";
import { TestNextSteps, TraitMarks } from "./TestOutcome";
import { passedTraits } from "../../lib/traits";
import { useAuth } from "../../context/AuthContext";
import { axiosPost } from "../../lib/api";

const formatDate = (value?: Date | string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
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
    <Badge variant="success" className="gap-1"><CheckCircle className="w-3 h-3" /> Passed</Badge>
  ) : notPassed(test) ? (
    <Badge variant="destructive" className="gap-1"><XCircle className="w-3 h-3" /> Not passed</Badge>
  ) : test.status === "in_progress" ? (
    <Badge variant="outline" className="gap-1"><Clock className="w-3 h-3" /> In progress</Badge>
  ) : (
    <Badge variant="outline">Not started</Badge>
  );

const TestActions = ({ test, primary, onTake }: { test: Test; primary?: boolean; onTake: (dept: string) => void }) => {
  if (passed(test) || notPassed(test)) {
    return (
      <TestNextSteps
        assessmentId={test.assessment_id}
        testName={test.department.name}
        traits={test.skills}
        passed={passed(test)}
        onRetake={() => onTake(test.department._id)}
      />
    );
  }
  return (
    <Button onClick={() => onTake(test.department._id)} className="w-full" variant={primary ? "default" : "outline"}>
      {!test.status ? "Take the test" : "Continue the test"} <ArrowRight className="w-4 h-4" />
    </Button>
  );
};

const TestCard = ({ assessment, isTarget, onTake }: {
  assessment: Test; isTarget: boolean; onTake: (dept: string) => void;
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
            <TraitMarks traits={assessment.skills} />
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
  const { data: assessments, isLoading } = useCandidateAssessmentList(!!user?._id);
  const [view, setView] = useViewMode("tests");
  const [range, setRange] = useDateRange("all");
  const [openRow, setOpenRow] = useState<string | null>(null);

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

      <MyInterviews enabled={!!user?._id} />
      <PhonePrompt />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
        <StatTile label="Tests passed" value={metric?.assessments_passed ?? 0} sub="On record" plate />
        <StatTile label="Traits passed" value={new Set((assessments ?? []).flatMap((t) => passedTraits(t.skills).map((k) => k.skill_name))).size} sub="Ready for a certificate" />
        <StatTile label="Tests to take" value={metric?.active_assessments ?? 0} sub="Waiting in your queue" />
      </div>

      <section className="space-y-4" aria-labelledby="your-tests">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="your-tests" className="font-display font-extrabold text-h3 tracking-display">Your tests.</h2>
          {!!assessments?.length && <ViewToggle view={view} onChange={setView} />}
        </div>

        {!!assessments?.length && <DateRangeFilter range={range} onChange={setRange} />}

        {isLoading ? (
          <LoadingCards count={3} label="Loading your tests" />
        ) : assessments?.length === 0 ? (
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
                {t.skills?.length ? <TraitMarks traits={t.skills} /> : <p className="text-muted-foreground">No score breakdown for this test yet.</p>}
                <TestActions test={t} primary={isTarget(t)} onTake={handleSelectDepartment} />
              </div>
            )}
            foot={<span>{shown.length} of {assessments?.length ?? 0} tests</span>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {shown.map((t) => (
              <TestCard key={t.assessment_id} assessment={t} isTarget={isTarget(t)} onTake={handleSelectDepartment} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
