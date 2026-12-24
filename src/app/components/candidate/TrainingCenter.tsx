import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, FlatIcon, PlayCircle, traitIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { LoadingCards } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { useAuth } from "../../context/AuthContext";
import { useCandidateSkills } from "../../hooks/useCandidates";
import { useCandidateAssessmentList } from "../../hooks/useDashboard";
import { latestTraits, PASS_MARK, type TraitScore } from "../../lib/traits";
import { useTrainingAccess, type TrainingCourseRow } from "../../hooks/useTraining";
import { TrainingCourse } from "./TrainingCourse";

type Row = TrainingCourseRow & { score: TraitScore | null; recommended: boolean };

const Standing = ({ row }: { row: Row }) =>
  row.completed_at ? <Badge variant="success" className="gap-1"><CheckCircle2 className="w-3 h-3" /> Finished</Badge>
    : row.started_at ? <Badge variant="outline">Started</Badge>
    : row.recommended ? <Badge variant="warning">For you</Badge>
    : <Badge variant="outline">Open</Badge>;

/** The one next step for a course: take it, or once it is finished, the trait's practice test. */
const NextStep = ({ row, onOpen, onTest, small }: { row: Row; onOpen: () => void; onTest: () => void; small?: boolean }) => (
  <Button size={small ? "sm" : "default"} variant="outline" className={small ? "" : "w-full"} onClick={row.completed_at ? onTest : onOpen}>
    {row.completed_at ? <>Take the {row.skill_name.toLowerCase()} test <ArrowRight className="w-4 h-4" /></> : row.started_at ? "Continue the course" : "Start the course"}
  </Button>
);

const CourseCard = ({ row, onOpen, onTest }: { row: Row; onOpen: () => void; onTest: () => void }) => (
  <article className="wv-course">
    <div className="wv-plate wv-plate--bond-paper h-28 flex items-center justify-between px-6">
      <p className="text-label tracking-label uppercase font-semibold text-foreground-secondary">{row.skill_name}</p>
      <FlatIcon name={traitIcon(row.skill_name)} className="w-16 h-16" />
    </div>
    <div className="wv-course__body">
      <h3 className="wv-course__title">{row.title}</h3>
      {row.score && (
        <div>
          <div className="flex items-center justify-between text-sm mb-1.5">
            <span className="text-muted-foreground">Your {row.skill_name.toLowerCase()} score</span>
            <span className="font-semibold text-foreground tabular-nums">{Math.round(row.score.percentage)}%</span>
          </div>
          <Progress value={row.score.percentage} className="h-1.5" />
        </div>
      )}
      <div className="flex items-center justify-between gap-2 flex-wrap text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5"><PlayCircle className="w-4 h-4" /> Lessons, then a few questions</span>
        <Standing row={row} />
      </div>
      <div className="mt-auto flex flex-col gap-2">
        <NextStep row={row} onOpen={onOpen} onTest={onTest} />
        {row.completed_at && <Button variant="ghost" className="w-full text-foreground-secondary" onClick={onOpen}>Go over the course</Button>}
      </div>
    </div>
  </article>
);

export const TrainingCenterPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: skills, isLoading: skillsLoading } = useCandidateSkills(user?._id ?? "");
  const { data: tests, isLoading: testsLoading } = useCandidateAssessmentList(!!user?._id);
  const { data: access, isLoading: accessLoading } = useTrainingAccess(!!user?._id);
  const [view, setView] = useViewMode("training");

  // Spec 3/7 S4: the practice test has its own start page; nothing starts until "Start".
  const takeTest = (trait: string) => navigate(`/assessment/trait/${encodeURIComponent(trait)}`);
  const open = (trait: string) => setParams({ trait });

  const active = params.get("trait");
  if (active) {
    return <TrainingCourse key={active} skillName={active} onBack={() => setParams({})} onTakeTest={() => takeTest(active)} />;
  }

  const traits = latestTraits(tests, skills?.skills);
  const scoreOf = (name: string) => traits.find((t) => t.skill_name.toLowerCase() === name.toLowerCase()) ?? null;
  const rows: Row[] = (access?.courses ?? [])
    .filter((c) => c.skill_name)
    .map((c) => {
      const score = scoreOf(c.skill_name);
      return { ...c, score, recommended: !!score && score.percentage < PASS_MARK };
    })
    // The traits the candidate missed come first, lowest score first.
    .sort((a, b) => Number(b.recommended) - Number(a.recommended) || (a.score?.percentage ?? 101) - (b.score?.percentage ?? 101));
  const forYou = rows.filter((r) => r.recommended).length;

  return (
    <div className="space-y-6">
      <PageHead icon="course" label="The way back" title="Training centre.">
        A course for each trait. Finish one, then take a practice test on that trait alone.
      </PageHead>

      {skillsLoading || testsLoading || accessLoading ? (
        <LoadingCards count={3} label="Loading your training" />
      ) : rows.length === 0 ? (
        <EmptyState figure="learning" title="No courses yet."
          action={<Button variant="outline" onClick={() => navigate("/dashboard")}>Back to your dashboard</Button>}>
          Courses appear here when the Workervet team publishes them.
        </EmptyState>
      ) : (
        <>
          <div className="wv-toolbar">
            <p className="text-foreground-secondary">
              {forYou > 0
                ? <><span className="font-semibold text-foreground">{forYou}</span> course{forYou === 1 ? "" : "s"} for traits you scored low on, shown first.</>
                : <><span className="font-semibold text-foreground">{rows.length}</span> course{rows.length === 1 ? "" : "s"} open to you.</>}
            </p>
            <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
          </div>
          <p className="text-sm text-muted-foreground">
            A course and its practice test help you prepare. They do not change your test results, your certificate or when you can retake a test.
          </p>

          {view === "table" ? (
            <DataTable
              label="Courses"
              rows={rows}
              rowKey={(r) => r.course_id}
              columns={[
                { key: "trait", head: "Trait", cell: (r) => (
                  <div className="flex items-center gap-3">
                    <FlatIcon name={traitIcon(r.skill_name)} className="w-10 h-10" />
                    <div>
                      <p className="font-semibold text-foreground">{r.skill_name}</p>
                      <p className="text-sm text-muted-foreground">{r.title}</p>
                    </div>
                  </div>
                ) },
                { key: "score", head: "Your score", num: true, cell: (r) => (r.score ? `${Math.round(r.score.percentage)}%` : "—") },
                { key: "standing", head: "Standing", cell: (r) => <Standing row={r} /> },
                { key: "open", head: "Actions", actions: true, cell: (r) => (
                  <NextStep small row={r} onOpen={() => open(r.skill_name)} onTest={() => takeTest(r.skill_name)} />
                ) },
              ]}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {rows.map((r) => (
                <CourseCard key={r.course_id} row={r} onOpen={() => open(r.skill_name)} onTest={() => takeTest(r.skill_name)} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
