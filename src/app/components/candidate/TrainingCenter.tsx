// wv-ok-file words: "unlocked" identifiers below mirror the API contract's field name, not interface copy
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { ArrowRight, CheckCircle2, FlatIcon, Lock, PlayCircle, traitIcon } from "../brand/icons";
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
import { getTrainingCourse, formatPrice } from "../../lib/trainingContent";
import { latestTraits, missedTraits, passedTraits, PASS_MARK, type TraitScore } from "../../lib/traits";
import { startTraitTest, useTrainingAccess } from "../../hooks/useTraining";
import { TrainingCourse } from "./TrainingCourse";

type Stage = "buy" | "learn" | "test";

const Standing = ({ stage }: { stage: Stage }) =>
  stage === "test" ? (
    <Badge variant="outline" className="gap-1"><CheckCircle2 className="w-3 h-3" /> Trained</Badge>
  ) : stage === "learn" ? (
    <Badge variant="outline" className="gap-1"><CheckCircle2 className="w-3 h-3" /> Purchased</Badge>
  ) : (
    <Badge variant="outline" className="gap-1"><Lock className="w-3 h-3" /> {formatPrice()}</Badge>
  );

/** The one next step for a trait: buy its course, take it, or take the trait's test. */
const NextStep = ({ trait, stage, onOpen, onTest, small }: {
  trait: string; stage: Stage; onOpen: () => void; onTest: () => void; small?: boolean;
}) => (
  <Button size={small ? "sm" : "default"} variant="outline" className={small ? "" : "w-full"} onClick={stage === "test" ? onTest : onOpen}>
    {stage === "test" ? <>Take the {trait.toLowerCase()} test <ArrowRight className="w-4 h-4" /></>
      : stage === "learn" ? "Continue training"
      : small ? "View the course" : `Train ${trait.toLowerCase()} · ${formatPrice()}`}
  </Button>
);

const TrainingCard = ({ trait, stage, onOpen, onTest }: { trait: TraitScore; stage: Stage; onOpen: () => void; onTest: () => void }) => {
  const course = getTrainingCourse(trait.skill_name);
  return (
    <article className="wv-course">
      {/* The cover: paper, with the trait's own icon */}
      <div className="wv-plate wv-plate--bond-paper h-28 flex items-center justify-between px-6">
        <p className="text-label tracking-label uppercase font-semibold text-foreground-secondary">{trait.skill_name}</p>
        <FlatIcon name={traitIcon(trait.skill_name)} className="w-16 h-16" />
      </div>
      <div className="wv-course__body">
        <h3 className="wv-course__title">{course.title}</h3>
        <p className="text-sm text-foreground-secondary leading-relaxed">{course.description}</p>
        <div>
          <div className="flex items-center justify-between text-sm mb-1.5">
            <span className="text-muted-foreground">Your {trait.skill_name.toLowerCase()} score, against a pass mark of {PASS_MARK}%</span>
            <span className="font-semibold text-foreground tabular-nums">{trait.percentage}%</span>
          </div>
          <Progress value={trait.percentage} className="h-1.5" />
        </div>
        <div className="flex items-center justify-between gap-2 flex-wrap text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <PlayCircle className="w-4 h-4" /> {course.modules.length} modules, {course.quiz.length} question{course.quiz.length === 1 ? "" : "s"}
          </span>
          <Standing stage={stage} />
        </div>
        <div className="mt-auto flex flex-col gap-2">
          <NextStep trait={trait.skill_name} stage={stage} onOpen={onOpen} onTest={onTest} />
          {stage === "test" && <Button variant="ghost" className="w-full text-foreground-secondary" onClick={onOpen}>Go over the course</Button>}
        </div>
      </div>
    </article>
  );
};

export const TrainingCenterPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: skills, isLoading: skillsLoading } = useCandidateSkills(user?._id ?? "");
  const { data: tests, isLoading: testsLoading } = useCandidateAssessmentList(!!user?._id);
  const { data: access } = useTrainingAccess();
  const [view, setView] = useViewMode("training");

  const stageOf = (trait: string): Stage =>
    access?.completed?.includes(trait) ? "test" : access?.unlocked?.includes(trait) ? "learn" : "buy";
  const open = (trait: string) => setParams({ trait });

  const takeTest = async (trait: string) => {
    try {
      await startTraitTest(trait);
      navigate(`/assessment/trait/${encodeURIComponent(trait)}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The test did not open. Try again.");
    }
  };

  const active = params.get("trait");
  if (active) {
    return <TrainingCourse key={active} skillName={active} onBack={() => setParams({})} onTakeTest={() => void takeTest(active)} />;
  }

  const traits = latestTraits(tests, skills?.skills);
  const missed = missedTraits(traits).sort((a, b) => a.percentage - b.percentage);
  const passed = passedTraits(traits);

  return (
    <div className="space-y-6">
      <PageHead icon="course" label="The way back" title="Training centre.">
        One course for each trait you did not pass. Finish it, then take a test on that trait alone.
      </PageHead>

      {skillsLoading || testsLoading ? (
        <LoadingCards count={3} label="Loading your training" />
      ) : traits.length === 0 ? (
        <EmptyState figure="test" title="Take a test first."
          action={<Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>View open jobs</Button>}>
          Your result shows which traits to work on, and the courses for them appear here.
        </EmptyState>
      ) : missed.length === 0 ? (
        <EmptyState figure="certified" title="Every trait is above the pass mark.">
          There is no course to take. New ones appear here if a later test falls short.
        </EmptyState>
      ) : (
        <>
          <div className="wv-toolbar">
            <p className="text-foreground-secondary">
              <span className="font-semibold text-foreground">{missed.length}</span> trait{missed.length === 1 ? "" : "s"} below
              the {PASS_MARK}% pass mark, lowest first.
            </p>
            <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
          </div>

          {view === "table" ? (
            <DataTable
              label="Courses for you"
              rows={missed}
              rowKey={(k) => k.skill_name}
              columns={[
                { key: "trait", head: "Trait", cell: (k) => (
                  <div className="flex items-center gap-3">
                    <FlatIcon name={traitIcon(k.skill_name)} className="w-10 h-10" />
                    <div>
                      <p className="font-semibold text-foreground">{k.skill_name}</p>
                      <p className="text-sm text-muted-foreground">{getTrainingCourse(k.skill_name).title}</p>
                    </div>
                  </div>
                ) },
                { key: "score", head: "Your score", num: true, cell: (k) => `${k.percentage}%` },
                { key: "modules", head: "Modules", num: true, cell: (k) => getTrainingCourse(k.skill_name).modules.length },
                { key: "standing", head: "Standing", cell: (k) => <Standing stage={stageOf(k.skill_name)} /> },
                { key: "open", head: "Actions", actions: true, cell: (k) => (
                  <NextStep small trait={k.skill_name} stage={stageOf(k.skill_name)} onOpen={() => open(k.skill_name)} onTest={() => void takeTest(k.skill_name)} />
                ) },
              ]}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {missed.map((trait) => (
                <TrainingCard key={trait.skill_name} trait={trait} stage={stageOf(trait.skill_name)}
                  onOpen={() => open(trait.skill_name)} onTest={() => void takeTest(trait.skill_name)} />
              ))}
            </div>
          )}
        </>
      )}

      {passed.length > 0 && (
        <div className="rounded-card bg-card shadow-resting p-6">
          <h2 className="font-display font-extrabold text-h4 tracking-display mb-3">Traits you have passed.</h2>
          <div className="flex flex-wrap gap-2">
            {passed.map((s) => (
              <Badge key={s.skill_name} variant="success" className="gap-1">{s.skill_name} · {s.percentage}%</Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
