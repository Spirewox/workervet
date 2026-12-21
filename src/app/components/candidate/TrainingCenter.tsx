// wv-ok-file words: "unlocked" identifiers below mirror the API contract's field name, not interface copy
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  BookOpen,
  CheckCircle2,
  Sparkles,
  PlayCircle,
  Lock,
} from "lucide-react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { useAuth } from "../../context/AuthContext";
import { useCandidateSkills, CandidateSkill } from "../../hooks/useCandidates";
import { getTrainingCourse, formatPrice } from "../../lib/trainingContent";
import { useTrainingAccess } from "../../hooks/useTraining";
import { TrainingCourse } from "./TrainingCourse";

const PASS_THRESHOLD = 70;

const scoreTone = (percentage: number) => {
  if (percentage >= PASS_THRESHOLD)
    return { text: "text-(--wv-status-passed)", bar: "[&_[data-slot=progress-indicator]]:bg-status-passed" };
  if (percentage >= 40)
    return { text: "text-(--wv-status-waiting)", bar: "[&_[data-slot=progress-indicator]]:bg-status-waiting" };
  return { text: "text-destructive", bar: "[&_[data-slot=progress-indicator]]:bg-destructive" };
};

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
  const tone = scoreTone(pct);
  const course = getTrainingCourse(skill.skill_name);

  return (
    <div className="bg-white rounded-xl border border-border p-6 flex flex-col">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <BookOpen className="w-5 h-5 text-destructive" />
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground leading-snug">{course.title}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Below the {PASS_THRESHOLD}% pass mark</p>
        </div>
      </div>

      <p className="text-sm text-foreground-secondary mt-4 leading-relaxed flex-1">{course.description}</p>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-medium text-muted-foreground">Your score</span>
          <span className={`font-bold ${tone.text}`}>{pct}%</span>
        </div>
        <Progress value={pct} className={tone.bar} />
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap mt-3">
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground font-medium">
          <span className="flex items-center gap-1">
            <PlayCircle className="w-3.5 h-3.5" /> {course.modules.length} modules
          </span>
          <span>{course.quiz.length}-question quiz</span>
        </div>
        {unlocked ? (
          <Badge variant="success" className="gap-1">
            <CheckCircle2 className="w-3 h-3" /> Unlocked
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1 border-border text-(--wv-status-waiting) bg-muted">
            <Lock className="w-3 h-3" /> {formatPrice()}
          </Badge>
        )}
      </div>

      <Button variant="outline" className="w-full mt-5" onClick={onStart}>
        {unlocked ? "Continue training" : `Buy this course · ${formatPrice()}`}
      </Button>
    </div>
  );
};

export const TrainingCenterPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: skills, isLoading } = useCandidateSkills(user?._id ?? "");
  const { data: access } = useTrainingAccess();
  const [activeSkill, setActiveSkill] = useState<string | null>(null);

  const isUnlocked = (skillName: string) => !!access?.unlocked?.includes(skillName);

  const scored = (skills?.skills ?? []).filter((s) => s.percentage != null);
  const weak = scored.filter((s) => (s.percentage ?? 0) < PASS_THRESHOLD);
  const strong = scored.filter((s) => (s.percentage ?? 0) >= PASS_THRESHOLD);

  if (activeSkill) {
    return <TrainingCourse skillName={activeSkill} onBack={() => setActiveSkill(null)} />;
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-accent flex items-center justify-center">
          <GraduationCap className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Training centre.</h1>
          <p className="text-muted-foreground">
            Video courses to build up the traities where you fell short, then retake the assessment.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-56 rounded-xl border border-border bg-white animate-pulse" />
          ))}
        </div>
      ) : scored.length === 0 ? (
        <div className="text-left py-12 bg-white rounded-xl border border-dashed border-border">
          <GraduationCap className="w-12 h-12 text-muted-foreground mb-3" />
          <p className="text-muted-foreground mb-4">
            Take an assessment first — we'll recommend training based on the traities you need to improve.
          </p>
          <Button variant="outline" onClick={() => navigate("/dashboard")}>
            Go to Assessments
          </Button>
        </div>
      ) : weak.length === 0 ? (
        <div className="text-left py-12 bg-white rounded-xl border border-dashed border-border bg-muted/30">
          <Sparkles className="w-12 h-12 text-(--wv-status-passed) mb-3" />
          <p className="text-foreground-secondary font-medium mb-1">Every trait is above the pass mark.</p>
          <p className="text-muted-foreground text-sm">Nice work — no training needed right now.</p>
        </div>
      ) : (
        <>
          <div className="rounded-xl bg-muted border border-border px-4 py-3 text-sm text-(--wv-status-waiting)">
            You have <span className="font-semibold">{weak.length}</span> trait
            {weak.length === 1 ? "" : "s"} below the {PASS_THRESHOLD}% pass mark. Work through the
            courses below before your retake.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {weak.map((skill) => (
              <TrainingCard
                key={skill.skill_id}
                skill={skill}
                unlocked={isUnlocked(skill.skill_name)}
                onStart={() => setActiveSkill(skill.skill_name)}
              />
            ))}
          </div>
        </>
      )}

      {strong.length > 0 && (
        <div className="bg-white rounded-xl border border-border p-6">
          <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-(--wv-status-passed)" /> Your strengths
          </h2>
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
