import { ArrowRight, Briefcase, CheckCircle, GraduationCap, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../ui/card";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { IJob } from "../../interface/job.interface";
import { useCandidateAssessmentList, useCandidateAssessmentMetrics } from "../../hooks/useDashboard";
import { useCandidateSkills } from "../../hooks/useCandidates";
import { CertificateAction } from "./CertificateAction";
import { useAuth } from "../../context/AuthContext";
import { Department } from "../../interface/settings.interface";
import { axiosPost } from "../../lib/api";

const PASS_THRESHOLD = 70;

const scoreTone = (percentage: number) => {
  if (percentage >= PASS_THRESHOLD)
    return { text: "text-(--wv-status-passed)", bar: "[&_[data-slot=progress-indicator]]:bg-status-passed" };
  if (percentage >= 40)
    return { text: "text-(--wv-status-waiting)", bar: "[&_[data-slot=progress-indicator]]:bg-status-waiting" };
  return { text: "text-destructive", bar: "[&_[data-slot=progress-indicator]]:bg-destructive" };
};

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
          {skills.map((skill) => {
            const tone = scoreTone(skill.percentage);
            return (
              <div key={skill.skill_name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground-secondary">{skill.skill_name}</span>
                  <span className={`font-semibold ${tone.text}`}>{skill.percentage}%</span>
                </div>
                <Progress value={skill.percentage} className={`h-1.5 ${tone.bar}`} />
              </div>
            );
          })}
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

export const DashboardOverviewPage = () => {
  const {user} = useAuth()
  const navigate = useNavigate();
  const {data : metric} = useCandidateAssessmentMetrics(!!user?._id)
  const {data : assessments} = useCandidateAssessmentList(!!user?._id)
  const {data : skills} = useCandidateSkills(user?._id ?? "")

  // Categories the candidate scored below the benchmark — surfaced as
  // training suggestions on failed assessments.
  const weakCategories = (skills?.skills ?? [])
    .filter((s) => s.percentage != null && (s.percentage as number) < PASS_THRESHOLD)
    .map((s) => s.skill_name);

  const handleApply = (job: IJob) => {
    alert(`Application submitted for ${job?.job_title}!`);
  };

  const handleSelectDepartment = async(dept: string) => {
    await axiosPost(`assessment/candidate/departments/${dept}`,{},true)
    navigate(`/assessment/${encodeURIComponent(dept)}`);
  };
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div>
        <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">Your record</p>
        <h1 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground mt-1">Dashboard.</h1>
        <p className="text-muted-foreground mt-2">Your tests, certificates and training.</p>
    </div>

    {/* Stats */}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <StatTile label="Tests passed" value={metric?.assessments_passed ?? 0} sub="On record" plate />
      <StatTile label="Certificates earned" value={metric?.departments_verified ?? 0} sub="Departments verified" />
      <StatTile label="Tests to take" value={metric?.active_assessments ?? 0} sub="Waiting in your queue" />
    </div>

    {/* Departments Grid */}
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-extrabold text-h3 tracking-display">Your tests.</h2>
      </div>
      
      {assessments?.length === 0 ? (
          <div className="text-left py-12 bg-white rounded-xl border border-dashed border-border">
            <Briefcase className="w-12 h-12 text-muted-foreground mb-3" />
            <p className="text-muted-foreground mb-4">No tests waiting. Pick a job and the test comes with it.</p>
            <Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>
              View open jobs
            </Button>
          </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {assessments?.map((assessment) => {
            const isPassed = assessment.result == 'pass'
            const isFailed = !isPassed && (assessment?.result == "fail" || assessment?.status == "expired")
            const isTarget = user?.target_department === assessment.department;

            return (
              <Card key={assessment.assessment_id} className={`transition-all hover:shadow-md ${isTarget && !isPassed ? 'border-primary/50 ring-1 ring-ring/20 bg-accent/10' : ''}`}>
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-accent text-primary flex items-center justify-center font-bold text-xs border border-border shrink-0">
                        {assessment.department.name.substring(0, 2).toUpperCase()}
                      </div>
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
                  <div className="flex items-center gap-2">
                    {isPassed ? (
                      <Badge variant="success" className="gap-1"><CheckCircle className="w-3 h-3" /> Certified</Badge>
                    ) : assessment?.result == "fail" ? (
                      <Badge variant="warning">Retake available</Badge>
                    ) : assessment?.status == "in_progress" ? (
                      <Badge variant="outline">In progress</Badge>
                    ) :  (
                      <Badge variant="outline">Not started</Badge>)
                  }
                  </div>

                  {(isPassed || isFailed) && (
                    (() => {
                      const tone = scoreTone(assessment.percentage ?? 0);
                      return (
                        <div className="mt-4 rounded-lg border border-border bg-background/60 p-3 space-y-2">
                          <div className="flex items-end justify-between">
                            <div>
                              <p className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Score</p>
                              <p className="text-sm font-semibold text-foreground-secondary">{assessment.score || "—"}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Accuracy</p>
                              <p className={`text-2xl font-black leading-none ${tone.text}`}>{assessment.percentage ?? 0}%</p>
                            </div>
                          </div>
                          <Progress value={assessment.percentage ?? 0} className={tone.bar} />
                          {assessment.submitted_at && (
                            <p className="text-[11px] text-muted-foreground">Submitted {formatDate(assessment.submitted_at)}</p>
                          )}
                          <ScoreBreakdown skills={assessment.skills} />
                        </div>
                      );
                    })()
                  )}

                  {isFailed && (
                    <div className="mt-4 rounded-lg border border-border bg-muted/60 p-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-(--wv-status-waiting)">
                        <GraduationCap className="w-3.5 h-3.5" /> Suggested Training
                      </div>
                      {weakCategories.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {weakCategories.slice(0, 3).map((cat) => (
                            <Badge key={cat} variant="outline" className="bg-white border-border text-(--wv-status-waiting)">
                              {cat}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1 text-xs text-(--wv-status-waiting)/80">
                          Brush up on the categories you missed before retaking.
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
                <CardFooter>
                  {
                    isPassed ? (
                      <CertificateAction
                        assessmentId={assessment.assessment_id}
                        courseTitle={assessment.department.name}
                        scoreLabel={`${assessment.percentage ?? 0}%`}
                        className="w-full"
                      />
                    ) : isFailed ? (
                      <div className="w-full flex flex-col gap-2">
                        <Button variant="outline" className="w-full" onClick={() => handleSelectDepartment(assessment.department._id)}>
                          Retake the test <ArrowRight className="w-4 h-4" />
                        </Button>
                        <Button variant="outline" className="w-full" onClick={() => navigate('/dashboard/training')}>
                          <GraduationCap className="w-4 h-4" /> Open training
                        </Button>
                      </div>
                    ) : (
                      <Button
                        onClick={() => handleSelectDepartment(assessment.department._id)}
                        className="w-full"
                        variant={isTarget ? 'default' : 'outline'}
                      >
                        {!assessment?.status ? 'Start Assessment' : "Continue Assessment"}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    )
                    }
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  </div>
  );
};