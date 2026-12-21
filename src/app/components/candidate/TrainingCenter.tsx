// wv-ok-file words: "unlocked" identifiers below mirror the API contract's field name, not interface copy
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, FlatIcon, Lock, PlayCircle, traitIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { useAuth } from "../../context/AuthContext";
import { useCandidateSkills, CandidateSkill } from "../../hooks/useCandidates";
import { getTrainingCourse, formatPrice } from "../../lib/trainingContent";
import { useTrainingAccess } from "../../hooks/useTraining";
import { TrainingCourse } from "./TrainingCourse";

const PASS_THRESHOLD = 70;

const TrainingCard = ({
  skill,
  unlocked,
  onStart,
}: {
  skill: CandidateSkill;
  unlocked: boolean;
  onStart: () => void;
}) => {
  const pct = skill.percentage ?? 0;
  const course = getTrainingCourse(skill.skill_name);

  return (
    <article className="wv-course">
      {/* The cover: paper, with the trait's own icon */}
      <div className="wv-plate wv-plate--bond-paper h-28 flex items-center justify-between px-6">
        <p className="text-label tracking-label uppercase font-semibold text-foreground-secondary">{skill.skill_name}</p>
        <FlatIcon name={traitIcon(skill.skill_name)} className="w-16 h-16" />
      </div>
      <div className="wv-course__body">
        <h3 className="wv-course__title">{course.title}</h3>
        <p className="text-sm text-foreground-secondary leading-relaxed">{course.description}</p>
        <div>
          <div className="flex items-center justify-between text-sm mb-1.5">
            <span className="text-muted-foreground">Your score, against a pass mark of {PASS_THRESHOLD}%</span>
            <span className="font-semibold text-foreground tabular-nums">{pct}%</span>
          </div>
          <Progress value={pct} className="h-1.5" />
        </div>
        <div className="flex items-center justify-between gap-2 flex-wrap text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <PlayCircle className="w-4 h-4" /> {course.modules.length} modules, {course.quiz.length}-question quiz
          </span>
          <CourseStanding unlocked={unlocked} />
        </div>
        <Button variant="outline" className="w-full mt-auto" onClick={onStart}>
          {unlocked ? "Continue training" : `Buy this course · ${formatPrice()}`}
        </Button>
      </div>
    </article>
  );
};

const CourseStanding = ({ unlocked }: { unlocked: boolean }) =>
  unlocked ? (
    <Badge variant="outline" className="gap-1"><CheckCircle2 className="w-3 h-3" /> Purchased</Badge>
  ) : (
    <Badge variant="outline" className="gap-1"><Lock className="w-3 h-3" /> {formatPrice()}</Badge>
  );

export const TrainingCenterPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: skills, isLoading } = useCandidateSkills(user?._id ?? "");
  const { data: access } = useTrainingAccess();
  const [activeSkill, setActiveSkill] = useState<string | null>(null);
  const [view, setView] = useViewMode("training");

  const isUnlocked = (skillName: string) => !!access?.unlocked?.includes(skillName);

  const scored = (skills?.skills ?? []).filter((s) => s.percentage != null);
  const weak = scored.filter((s) => (s.percentage ?? 0) < PASS_THRESHOLD);
  const strong = scored.filter((s) => (s.percentage ?? 0) >= PASS_THRESHOLD);

  if (activeSkill) {
    return <TrainingCourse skillName={activeSkill} onBack={() => setActiveSkill(null)} />;
  }

  return (
    <div className="space-y-6">
      <PageHead icon="course" label="The way back" title="Training centre.">
        Video courses for the traits where you fell short, then retake the test.
      </PageHead>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-56 rounded-xl border border-border bg-white animate-pulse" />
          ))}
        </div>
      ) : scored.length === 0 ? (
        <EmptyState figure="test" title="Take a test first."
          action={<Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>View open jobs</Button>}>
          Your result shows which traits to work on, and the courses for them appear here.
        </EmptyState>
      ) : weak.length === 0 ? (
        <EmptyState figure="certified" title="Every trait is above the pass mark.">
          There is no course to take. New ones appear here if a later test falls short.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-foreground-secondary">
              <span className="font-semibold text-foreground">{weak.length}</span> trait{weak.length === 1 ? "" : "s"} below
              the {PASS_THRESHOLD}% pass mark. Work through these before your retake.
            </p>
            <ViewToggle view={view} onChange={setView} />
          </div>

          {view === "table" ? (
            <DataTable
              label="Courses for you"
              rows={weak}
              rowKey={(k) => k.skill_id}
              columns={[
                { key: "course", head: "Course", cell: (k) => (
                  <div className="flex items-center gap-3">
                    <FlatIcon name={traitIcon(k.skill_name)} className="w-10 h-10" />
                    <span className="font-semibold text-foreground">{getTrainingCourse(k.skill_name).title}</span>
                  </div>
                ) },
                { key: "trait", head: "Trait", cell: (k) => k.skill_name },
                { key: "score", head: "Your score", num: true, cell: (k) => `${k.percentage ?? 0}%` },
                { key: "modules", head: "Modules", num: true, cell: (k) => getTrainingCourse(k.skill_name).modules.length },
                { key: "standing", head: "Standing", cell: (k) => <CourseStanding unlocked={isUnlocked(k.skill_name)} /> },
                { key: "open", head: "Actions", actions: true, cell: (k) => (
                  <Button size="sm" variant="outline" onClick={() => setActiveSkill(k.skill_name)}>
                    {isUnlocked(k.skill_name) ? "Continue" : "Buy this course"}
                  </Button>
                ) },
              ]}
            />
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {weak.map((skill) => (
              <TrainingCard
                key={skill.skill_id}
                skill={skill}
                unlocked={isUnlocked(skill.skill_name)}
                onStart={() => setActiveSkill(skill.skill_name)}
              />
            ))}
          </div>
          )}
        </>
      )}

      {strong.length > 0 && (
        <div className="rounded-card bg-card shadow-resting p-6">
          <h2 className="font-display font-extrabold text-h4 tracking-display mb-3">Above the pass mark.</h2>
          <div className="flex flex-wrap gap-2">
            {strong.map((s) => (
              <Badge key={s.skill_id} variant="success" className="gap-1">
                {s.skill_name} · {s.percentage}%
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
