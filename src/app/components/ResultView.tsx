import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AssessmentResult } from '../types';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Inbox, XCircle, ArrowRight } from "./brand/icons";

// The brand's test-result pattern: passed gets the navy plate, "Passed.",
// the score in a ring and one primary action; not passed gets the red mark,
// the score, and training as the way back.
export const ResultView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const result = location.state?.result as AssessmentResult | undefined;

  if (!result) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Button onClick={() => navigate('/dashboard')}>Back to your dashboard</Button>
      </div>
    );
  }

  const percentage = result.percentage;
  const isJobLink = !!result.jobId;
  const passed = result?.result == 'pass';

  const handleBack = () => {
    if (result.jobId && result.result == 'pass') {
      navigate(`/jobs/${result.jobId}`);
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="max-w-lg w-full overflow-hidden">
        <CardContent className="p-0">
          {/* Verdict */}
          {passed ? (
            <div className="bg-plate text-plate-foreground p-8">
              <p className="text-label tracking-label uppercase font-semibold text-(--wv-carbon)">
                {result.department_name} test
              </p>
              <h2 className="font-display font-extrabold text-h2 tracking-display leading-display mt-2">
                Passed.
              </h2>
              <p className="text-sm text-(--wv-carbon) mt-2">
                Your character is on record for {result.department_name}.
              </p>
            </div>
          ) : (
            <div className="p-8 pb-0">
              <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">
                {result.department_name} test
              </p>
              <h2 className="font-display font-extrabold text-h2 tracking-display leading-display mt-2 text-foreground">
                Not passed.
              </h2>
              <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-destructive shrink-0" />
                A retake is open once you have trained the traits you missed.
              </p>
            </div>
          )}

          <div className="p-8 space-y-6">
            {/* Score: the ring and the plain figures beside it */}
            <div className="flex items-center gap-6">
              <div
                className="wv-ring result-ring shrink-0"
                role="img"
                aria-label={`Score ${percentage} per cent`}
                style={{ ['--result-ring' as string]: percentage }}
              >
                <span>{percentage}%</span>
              </div>
              <div className="space-y-3">
                <div>
                  <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">Correct answers</p>
                  <p className="font-display font-extrabold text-2xl tracking-display mt-0.5">
                    {result.total_score}/{result.max_score}
                  </p>
                </div>
                <p className="text-sm text-muted-foreground">
                  The pass mark is 70%. Tab switches were recorded.
                </p>
              </div>
            </div>

            {/* What happens next */}
            {passed && (
              <div className="bg-accent rounded-control p-4 flex items-start gap-3">
                <Inbox className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <p className="text-sm text-foreground-secondary">
                  The hiring manager has your result. Interview invitations come by email.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Button size="lg" className="w-full" onClick={handleBack}>
                {isJobLink && passed ? 'Apply with your certificate' : 'Back to your dashboard'}
                <ArrowRight className="w-4 h-4" />
              </Button>
              {!passed && (
                <Button variant="outline" size="lg" className="w-full" onClick={() => navigate('/dashboard/training')}>
                  Train the traits you missed
                </Button>
              )}
            </div>

            {/* Record line */}
            <p className="flex items-center justify-between border-t border-border pt-3 text-label tracking-label uppercase font-semibold text-muted-foreground">
              <span>{result.department_name}</span>
              <span>{percentage}% · {passed ? 'Passed' : 'Not passed'}</span>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
