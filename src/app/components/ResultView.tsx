import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AssessmentResult } from '../types';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { cn } from './ui/utils';
import { 
  CheckCircle, 
  XCircle, 
  Inbox, 
  ArrowRight 
} from 'lucide-react';

export const ResultView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const result = location.state?.result as AssessmentResult | undefined;

  if (!result) {
    // If accessed directly without state, redirect
    // We can't redirect in render easily without flashing content, but we can return null and use useEffect
    // or just show a button to go back.
    return (
        <div className="min-h-screen flex items-center justify-center">
            <Button onClick={() => navigate('/dashboard')}>Go to Dashboard</Button>
        </div>
    );
  }

  const percentage = result.percentage;
  const isJobLink = !!result.jobId;

  const passed = result?.result == "pass"

  const handleBack = () => {
    if (result.jobId && result.result == "pass") {
        navigate(`/jobs/${result.jobId}`);
    } else {
        navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="max-w-lg w-full shadow-xl overflow-hidden">
        <CardContent className="p-0">
          {/* Header Status */}
          <div className={cn(
            "p-8 text-left space-y-4",
            passed ? "bg-muted/50" : "bg-muted/50"
          )}>
            <div className="flex justify-center">
              {passed ? (
                <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center animate-in zoom-in duration-300">
                  <CheckCircle className="w-10 h-10 text-(--wv-status-passed)" />
                </div>
              ) : (
                <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center animate-in zoom-in duration-300">
                  <XCircle className="w-10 h-10 text-destructive" />
                </div>
              )}
            </div>

            <div>
              <h2 className="text-2xl font-bold text-foreground mb-1">
                {passed? 'Certification Earned!' : 'Assessment Failed'}
              </h2>
              <p className="text-muted-foreground text-sm">
                {passed 
                  ? `You have demonstrated proficiency in ${result.department_name} workplace scenarios.`
                  : `You did not meet the passing criteria for ${result.department_name}.`
                }
              </p>
            </div>
          </div>

          <div className="p-8 space-y-6">
            {/* Hiring Pipeline Notification */}
            {passed && (
              <div className="bg-card border border-border rounded-card p-5 text-foreground shadow-resting flex items-start gap-4 animate-in slide-in-from-top-2 duration-500">
                <div className="bg-accent p-2 rounded-control shrink-0">
                  <Inbox className="w-5 h-5 text-(--wv-status-passed)" />
                </div>
                <div>
                   <h4 className="font-bold text-sm mb-1 uppercase tracking-wider">Hiring Pipeline Update</h4>
                   <p className="text-sm text-foreground-secondary leading-relaxed font-medium">
                      The hiring manager has added you to the hiring pipeline and you will be contacted for an interview via email.
                   </p>
                </div>
              </div>
            )}

            <div className="bg-background p-6 rounded-xl border border-border">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-left">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Accuracy Score</p>
                  <p className="text-3xl font-black text-foreground mt-1">{percentage}%</p>
                </div>
                <div className="text-left border-l border-border">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Correct Answers</p>
                  <p className="text-3xl font-black text-foreground mt-1">{result.total_score}/{result.max_score}</p>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Button size="lg" className="w-full h-12 text-base" onClick={handleBack}>
                {isJobLink && passed 
                  ? "Continue to Job" 
                  : "Return to Dashboard"}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
