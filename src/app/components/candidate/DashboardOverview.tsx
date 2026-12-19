import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Award, Briefcase, CheckCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../ui/card";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { IJob } from "../../interface/job.interface";
import { useCandidateAssessmentList, useCandidateAssessmentMetrics } from "../../hooks/useDashboard";
import { useAuth } from "../../context/AuthContext";
import { Department } from "../../interface/settings.interface";
import { formatRetakeDate, retakeLine } from "../../lib/retake";
import { formatCountdown, secondsUntil } from "../../lib/questionTime";
import { MyApplications } from "./MyApplications";
import { ApplyNudge } from "./ApplyNudge";
import { PendingInvitations } from "./Invitations";

function InProgressTimeLeft({
  expiresAt,
  onElapsed,
}: {
  expiresAt: string;
  onElapsed: () => void;
}) {
  const [remaining, setRemaining] = useState(() => secondsUntil(expiresAt));
  const onElapsedRef = useRef(onElapsed);
  onElapsedRef.current = onElapsed;

  useEffect(() => {
    let reported = false;
    const tick = () => {
      const next = secondsUntil(expiresAt);
      setRemaining(next);
      if (next <= 0 && !reported) {
        reported = true;
        onElapsedRef.current();
      }
      return next;
    };

    if (tick() <= 0) return;
    const id = window.setInterval(() => {
      if (tick() <= 0) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  return (
    <p className="mt-3 text-sm font-medium text-slate-700">
      Time left {formatCountdown(remaining)}
    </p>
  );
}

export const DashboardOverviewPage = () => {
  const {user} = useAuth()
  const navigate = useNavigate();
  const {data : metric} = useCandidateAssessmentMetrics(!!user?._id)
  const {data : assessments, refetch: refetchAssessments} = useCandidateAssessmentList(!!user?._id)
  const [timeUpIds, setTimeUpIds] = useState<Record<string, true>>({});

  useEffect(() => {
    if (user?._id) refetchAssessments();
  }, [user?._id, refetchAssessments]);

  const handleTimeUp = useCallback((assessmentId: string) => {
    setTimeUpIds((current) => (
      current[assessmentId] ? current : { ...current, [assessmentId]: true }
    ));
    void refetchAssessments();
  }, [refetchAssessments]);

  const handleApply = (job: IJob) => {
    alert(`Application submitted for ${job?.job_title}!`);
  };

  // Spec 3: opens the start page; nothing starts until the candidate presses "Start".
  const handleSelectDepartment = (dept: string) => {
    navigate(`/assessment/${encodeURIComponent(dept)}`);
  };
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="text-slate-500">Track your progress and certified skills.</p>
    </div>

    {/* Certified but not applied: passing an assessment is not an application */}
    {/* Spec 6: pending invitations from the hiring team replace the apply nudge for those jobs */}
    <PendingInvitations enabled={!!user?._id} />
    <ApplyNudge enabled={!!user?._id} showInvites={false} />

    {/* Stats */}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card className="bg-slate-900 text-white border-none shadow-md">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-slate-200">Certifications Earned</CardTitle>
          <Award className="h-4 w-4 text-emerald-400" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{metric?.departments_verified}</div>
          <p className="text-xs text-slate-400 mt-1">Departments Verified</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Assessments Passed</CardTitle>
          <CheckCircle className="h-4 w-4 text-emerald-600" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold text-slate-900">{metric?.assessments_passed}</div>
          <p className="text-xs text-slate-500 mt-1">Successfully completed</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Active Assessments</CardTitle>
          <Briefcase className="h-4 w-4 text-indigo-600" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold text-slate-900">{metric?.active_assessments}</div>
          <p className="text-xs text-slate-500 mt-1">In your queue</p>
        </CardContent>
      </Card>
    </div>

    <MyApplications enabled={!!user?._id} />

    {/* Departments Grid */}
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Your Assessments</h2>
      </div>
      
      {assessments?.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-200">
            <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 mb-4">You have no pending assessments.</p>
            <Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>
              Go to Job Board
            </Button>
          </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {assessments?.map((assessment) => {
            const isPassed = assessment.result == 'pass'
            const timeUp = !!timeUpIds[assessment.assessment_id]
            const inProgress = assessment.status == "in_progress" && !timeUp
            const finishedWithoutPass = timeUp || assessment.result == "fail" || assessment.status == "expired"
            const retake = assessment.retake
            const coolingDown = finishedWithoutPass && retake?.reason === 'cooldown' && !!retake.next_attempt_at
            const outOfAttempts = finishedWithoutPass && retake?.reason === 'max_attempts'
            const canRetake = finishedWithoutPass && !coolingDown && !outOfAttempts
            const isTarget = user.target_department === assessment.department;

            return (
              <Card key={assessment.assessment_id} className={`transition-all hover:shadow-md ${isTarget && !isPassed ? 'border-indigo-500/50 ring-1 ring-indigo-500/20 bg-indigo-50/10' : ''}`}>
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg leading-tight min-h-[3rem] flex items-center">{assessment.department.name}</CardTitle>
                    {isTarget && !isPassed && (
                      <Badge variant="secondary" className="ml-2 whitespace-nowrap">Target</Badge>
                    )}
                  </div>
                  <CardDescription>
                    Evaluate skills in Trust, Integrity, Ethics & Communication.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-3">
                  <div className="flex items-center gap-2">
                    {isPassed ? (
                      <Badge variant="success" className="gap-1"><CheckCircle className="w-3 h-3" /> Certified</Badge>
                    ) : inProgress ? (
                      <Badge variant="outline">In Progress</Badge>
                    ) : canRetake ? (
                      <Badge variant="warning">Retake Available</Badge>
                    ) : coolingDown ? (
                      <Badge variant="outline">Retake {formatRetakeDate(retake!.next_attempt_at!)}</Badge>
                    ) : outOfAttempts ? (
                      <Badge variant="outline">No attempts left</Badge>
                    ) :  (
                      <Badge variant="outline">Not Started</Badge>)
                  }
                  </div>
                  {inProgress ? (
                    <InProgressTimeLeft
                      expiresAt={assessment.expires_at}
                      onElapsed={() => handleTimeUp(assessment.assessment_id)}
                    />
                  ) : timeUp ? (
                    <p className="mt-3 text-sm font-medium text-amber-700">Time is up</p>
                  ) : null}
                  {finishedWithoutPass && retakeLine(retake) && (
                    <p className="mt-2 text-sm text-slate-600">{retakeLine(retake)}</p>
                  )}
                </CardContent>
                <CardFooter>
                  {
                    isPassed ? (
                      <Button variant="secondary" className="w-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-default">
                        <Award className="w-4 h-4 mr-2" /> Certified
                      </Button>
                    ) : (
                      <Button 
                        onClick={() => handleSelectDepartment(assessment.department._id)} 
                        className="w-full"
                        variant={isTarget && !coolingDown && !outOfAttempts ? 'default' : 'outline'}
                      >
                        {inProgress ? 'Continue Assessment' : canRetake ? 'Retake Assessment' : coolingDown || outOfAttempts ? 'View details' : 'Start Assessment'}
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