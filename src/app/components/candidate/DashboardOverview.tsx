import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle, ChevronDown, Clock, FlatIcon, XCircle, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { DateRangeFilter } from "../brand/DateRangeFilter";
import { EmptyState } from "../brand/EmptyState";
import { LoadingCards } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { inRange, useDateRange } from "../../lib/dateRange";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { useCandidateAssessmentList, useCandidateAssessmentMetrics, type CandidateAssessmentListRes } from "../../hooks/useDashboard";
import { useAuth } from "../../context/AuthContext";
import { formatRetakeDate, retakeLine } from "../../lib/retake";
import { formatCountdown, secondsUntil } from "../../lib/questionTime";
import { TestNextSteps, TraitMarks } from "./TestOutcome";

const formatDate = (value?: Date | string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

/** Spec 3: an attempt in progress keeps counting down even when the candidate is away. */
function InProgressTimeLeft({ expiresAt, onElapsed }: { expiresAt: string; onElapsed: () => void }) {
  const [remaining, setRemaining] = useState(() => secondsUntil(expiresAt));
  const onElapsedRef = useRef(onElapsed);
  onElapsedRef.current = onElapsed;
  useEffect(() => {
    let reported = false;
    const tick = () => {
      const next = secondsUntil(expiresAt);
      setRemaining(next);
      if (next <= 0 && !reported) { reported = true; onElapsedRef.current(); }
      return next;
    };
    if (tick() <= 0) return;
    const id = window.setInterval(() => { if (tick() <= 0) window.clearInterval(id); }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);
  return <p className="text-sm font-semibold text-foreground">Time left {formatCountdown(remaining)}</p>;
}

// Brand tile: a label, one number, one line. `plate` is the dark tile, at most one in a row.
const StatTile = ({ label, value, sub, plate = false }: { label: string; value: React.ReactNode; sub: string; plate?: boolean }) => (
  <div className={plate ? "rounded-card bg-plate text-plate-foreground p-6" : "rounded-card bg-card p-6 shadow-resting"}>
    <p className={`text-label tracking-label uppercase font-semibold ${plate ? "text-(--wv-carbon)" : "text-muted-foreground"}`}>{label}</p>
    <p className="font-display font-extrabold text-4xl tracking-display mt-3">{value ?? 0}</p>
    <p className={`text-sm mt-1 ${plate ? "text-plate-foreground" : "text-muted-foreground"}`}>{sub}</p>
  </div>
);

type Test = CandidateAssessmentListRes;

/** Where one department's test stands for the candidate (spec 3 retake rules included). */
const standingOf = (t: Test, timeUp: boolean) => {
  const passed = t.result === "pass";
  const inProgress = t.status === "in_progress" && !timeUp;
  const notPassed = !passed && (timeUp || t.result === "fail" || t.status === "expired");
  const retake = t.retake;
  const coolingDown = notPassed && retake?.reason === "cooldown" && !!retake.next_attempt_at;
  const outOfAttempts = notPassed && retake?.reason === "max_attempts";
  const canRetake = notPassed && !coolingDown && !outOfAttempts;
  return { passed, inProgress, notPassed, coolingDown, outOfAttempts, canRetake, retake };
};

const Standing = ({ test, timeUp }: { test: Test; timeUp: boolean }) => {
  const s = standingOf(test, timeUp);
  if (s.passed) return <Badge variant="success" className="gap-1"><CheckCircle className="w-3 h-3" /> Passed</Badge>;
  if (s.inProgress) return <Badge variant="outline" className="gap-1"><Clock className="w-3 h-3" /> In progress</Badge>;
  if (s.coolingDown) return <Badge variant="outline">Retake from {formatRetakeDate(s.retake!.next_attempt_at!)}</Badge>;
  if (s.outOfAttempts) return <Badge variant="destructive">No attempts left</Badge>;
  if (s.canRetake) return <Badge variant="warning" className="gap-1"><XCircle className="w-3 h-3" /> Not passed · retake open</Badge>;
  return <Badge variant="outline">Not started</Badge>;
};

const TestActions = ({ test, timeUp, primary, onOpen }: { test: Test; timeUp: boolean; primary?: boolean; onOpen: (dept: string) => void }) => {
  const s = standingOf(test, timeUp);
  const open = () => onOpen(test.department._id);
  if (s.passed || s.notPassed) {
    return (
      <div className="w-full flex flex-col gap-2">
        <TestNextSteps
          assessmentId={test.assessment_id}
          testName={test.department.name}
          traits={test.skills}
          passed={s.passed}
          passMark={test.pass_mark}
          onRetake={s.canRetake ? open : undefined}
        />
        {(s.coolingDown || s.outOfAttempts) && (
          <Button variant="ghost" className="w-full text-foreground-secondary" onClick={open}>View details</Button>
        )}
      </div>
    );
  }
  return (
    <Button onClick={open} className="w-full" variant={primary ? "default" : "outline"}>
      {s.inProgress ? "Continue the test" : "Take the test"} <ArrowRight className="w-4 h-4" />
    </Button>
  );
};

const TestCard = ({ test, isTarget, timeUp, onTimeUp, onOpen }: {
  test: Test; isTarget: boolean; timeUp: boolean; onTimeUp: () => void; onOpen: (dept: string) => void;
}) => {
  const s = standingOf(test, timeUp);
  const line = s.notPassed ? retakeLine(s.retake) : null;
  return (
    <Card className={`flex flex-col transition-shadow hover:shadow-raised ${isTarget && !s.passed ? "ring-1 ring-ring/20" : ""}`}>
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <FlatIcon name={departmentIcon(test.department.name)} className="w-10 h-10" />
            <CardTitle className="text-base leading-tight">{test.department.name}</CardTitle>
          </div>
          {isTarget && !s.passed && <Badge variant="secondary" className="whitespace-nowrap shrink-0">Target</Badge>}
        </div>
        <CardDescription className="mt-3">Timed workplace scenarios score trust, integrity, ethics and communication.</CardDescription>
      </CardHeader>
      <CardContent className="pb-3 space-y-3">
        <Standing test={test} timeUp={timeUp} />
        {s.inProgress && <InProgressTimeLeft expiresAt={test.expires_at} onElapsed={onTimeUp} />}
        {timeUp && <p className="text-sm font-semibold text-(--wv-status-waiting)">Time is up.</p>}
        {(s.passed || (s.notPassed && test.submitted_at)) && (
          <div className="border-t border-border pt-3 space-y-2">
            <div className="flex items-baseline justify-between">
              <p className="font-display font-extrabold text-2xl tracking-display text-foreground">{Math.round(test.percentage ?? 0)}%</p>
              <p className="text-sm text-muted-foreground">{test.score || "—"} correct</p>
            </div>
            <Progress value={test.percentage ?? 0} className="h-1.5" />
            {test.submitted_at && (
              <p className="text-xs text-muted-foreground">
                Submitted {formatDate(test.submitted_at)}{test.pass_mark != null && ` · pass mark ${test.pass_mark}%`}
              </p>
            )}
            <TraitMarks traits={test.skills} passMark={test.pass_mark} />
          </div>
        )}
        {line && <p className="text-sm text-foreground-secondary">{line}</p>}
      </CardContent>
      <CardFooter className="mt-auto">
        <TestActions test={test} timeUp={timeUp} primary={isTarget} onOpen={onOpen} />
      </CardFooter>
    </Card>
  );
};

export const DashboardOverviewPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: metric } = useCandidateAssessmentMetrics(!!user?._id);
  const { data: assessments, isLoading, refetch } = useCandidateAssessmentList(!!user?._id);
  const [view, setView] = useViewMode("tests");
  const [range, setRange] = useDateRange("all");
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [timeUpIds, setTimeUpIds] = useState<Record<string, true>>({});

  useEffect(() => { if (user?._id) void refetch(); }, [user?._id, refetch]);

  const handleTimeUp = useCallback((id: string) => {
    setTimeUpIds((c) => (c[id] ? c : { ...c, [id]: true }));
    void refetch();
  }, [refetch]);

  // Spec 3: opens the start page; nothing starts until the candidate presses "Start".
  const openTest = (dept: string) => navigate(`/assessment/${encodeURIComponent(dept)}`);

  // The target may arrive as a name, an id, or the whole department.
  const isTarget = (t: Test) => {
    const target = user?.target_department as string | { _id?: string } | undefined;
    if (!target) return false;
    return typeof target === "string" ? target === t.department.name || target === t.department._id : target._id === t.department._id;
  };

  // A test still to be taken has no date, so it stays whatever the dates are.
  const shown = (assessments ?? []).filter((t) => !t.submitted_at || inRange(range, t.submitted_at));

  return (
    <div className="space-y-8">
      <PageHead icon="results" label="Your record" title="Dashboard.">Your tests, results and certificates.</PageHead>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
        <StatTile label="Certified for" value={metric?.departments_verified} sub="Areas where you passed" plate />
        <StatTile label="Tests passed" value={metric?.assessments_passed} sub="On record" />
        <StatTile label="Tests to take" value={metric?.active_assessments} sub="Waiting in your queue" />
      </div>

      <section className="space-y-4" aria-labelledby="your-tests">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="your-tests" className="font-display font-extrabold text-h3 tracking-display">Your tests.</h2>
          {!!assessments?.length && <ViewToggle view={view} onChange={setView} />}
        </div>

        {!!assessments?.length && <DateRangeFilter range={range} onChange={setRange} />}

        {isLoading ? (
          <LoadingCards count={3} label="Loading your tests" />
        ) : !assessments?.length ? (
          <EmptyState figure="test" title="No tests yet."
            action={<Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>View open jobs</Button>}>
            Pick a job and its test comes with it. Your results are kept here.
          </EmptyState>
        ) : shown.length === 0 ? (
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
              { key: "result", head: "Result", cell: (t) => <Standing test={t} timeUp={!!timeUpIds[t.assessment_id]} /> },
              { key: "score", head: "Score", num: true, cell: (t) => (t.submitted_at ? `${Math.round(t.percentage ?? 0)}%` : "—") },
              { key: "date", head: "Submitted", cell: (t) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(t.submitted_at) || "—"}</span> },
              { key: "more", head: "Actions", actions: true, cell: (t) => (
                <Button size="sm" variant="outline" aria-expanded={openRow === t.assessment_id}
                  onClick={() => setOpenRow((o) => (o === t.assessment_id ? null : t.assessment_id))}>
                  {openRow === t.assessment_id ? "Close" : "Open"}
                  <ChevronDown className={`w-4 h-4 transition-transform ${openRow === t.assessment_id ? "rotate-180" : ""}`} />
                </Button>
              ) },
            ]}
            expanded={(t) => openRow === t.assessment_id && (
              <div className="grid gap-6 md:grid-cols-[1fr_260px] animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="space-y-2">
                  {t.skills?.length ? <TraitMarks traits={t.skills} passMark={t.pass_mark} /> : <p className="text-muted-foreground">No score breakdown for this test.</p>}
                  {retakeLine(t.retake) && t.result !== "pass" && <p className="text-sm text-foreground-secondary">{retakeLine(t.retake)}</p>}
                </div>
                <TestActions test={t} timeUp={!!timeUpIds[t.assessment_id]} primary={isTarget(t)} onOpen={openTest} />
              </div>
            )}
            foot={<span>{shown.length} of {assessments.length} tests</span>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {shown.map((t) => (
              <TestCard key={t.assessment_id} test={t} isTarget={isTarget(t)} timeUp={!!timeUpIds[t.assessment_id]}
                onTimeUp={() => handleTimeUp(t.assessment_id)} onOpen={openTest} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
