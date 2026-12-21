import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AssessmentResult } from '../types';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { XCircle, ArrowRight } from "./brand/icons";
import { TestNextSteps, TraitMarks } from "./candidate/TestOutcome";
import { passedTraits } from "../lib/traits";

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
  // A retake after training tests one trait; its name is the test's name.
  const testName = result.skill_name ?? result.department_name;
  const kept = passedTraits(result.skills).length;

  const handleBack = () => {
    if (result.jobId && result.result == 'pass') {
      navigate(`/jobs/${result.jobId}`);
    } else {
      navigate('/dashboard');
    }
  };

  // After a pass this is the way on. After a miss, training is.
  const back = (
    <Button size="lg" variant={passed ? 'default' : 'ghost'} className="w-full" onClick={handleBack}>
      {isJobLink && passed ? 'Apply with your certificate' : 'Back to your dashboard'}
      {passed && <ArrowRight className="w-4 h-4" />}
    </Button>
  );

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="max-w-lg w-full overflow-hidden">
        <CardContent className="p-0">
          {/* Verdict */}
          {passed ? (
            <div className="bg-plate text-plate-foreground p-8">
              <p className="text-label tracking-label uppercase font-semibold text-(--wv-carbon)">
                {testName} test
              </p>
              <h2 className="font-display font-extrabold text-h2 tracking-display leading-display mt-2">
                Passed.
              </h2>
              <p className="text-sm text-(--wv-carbon) mt-2">
                {result.skill_name ? `${result.skill_name} is on your record. It joins the traits on your certificate.` : `Your character is on record for ${result.department_name}.`}
              </p>
            </div>
          ) : (
            <div className="p-8 pb-0">
              <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">
                {testName} test
              </p>
              <h2 className="font-display font-extrabold text-h2 tracking-display leading-display mt-2 text-foreground">
                Not passed.
              </h2>
              <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-destructive shrink-0" />
                {kept > 0 ? `You passed ${kept} trait${kept === 1 ? '' : 's'}. Train the rest, then take a test on each.` : result.skills?.length === 1 ? `Train ${result.skills[0].skill_name.toLowerCase()}, then take this test again.` : 'Train the traits you missed, then take a test on each.'}
              </p>
            </div>
          )}

          <div className="p-6 sm:p-8 space-y-6">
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
                  The pass mark is 70%, for the test and for each trait.
                </p>
              </div>
            </div>

            <TraitMarks traits={result.skills} />

            {/* What happens next */}
            <div className="flex flex-col gap-2 pt-6">
              {passed && back}
              {/* A trait passed on its own joins the certificate for the whole test, so it is not sold alone. */}
              {!(result.skill_name && passed) && (
                <TestNextSteps assessmentId={result.assessment_id} testName={testName} traits={result.skills} passed={passed} lead={!passed} />
              )}
              {!passed && back}
            </div>

            {/* Record line */}
            <p className="flex items-center justify-between border-t border-border pt-3 text-label tracking-label uppercase font-semibold text-muted-foreground">
              <span>{testName}</span>
              <span>{percentage}% · {passed ? 'Passed' : 'Not passed'}</span>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
