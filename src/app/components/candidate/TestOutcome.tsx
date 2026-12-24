import { useNavigate } from "react-router-dom";
import { Check, GraduationCap, RotateCcw, X } from "../brand/icons";
import { Button } from "../ui/button";
import { missedTraits, PASS_MARK, type TraitScore } from "../../lib/traits";
import { CertificateAction } from "./CertificateAction";
import { isOn } from "../../lib/features";

/** Each trait a test measured, with its mark and score. */
export const TraitMarks = ({ traits, passMark = PASS_MARK }: { traits?: TraitScore[]; passMark?: number }) =>
  !traits?.length ? null : (
    <ul className="wv-traits" aria-label={`Traits, against a pass mark of ${passMark}%`}>
      {traits.map((t) => {
        const passed = t.percentage >= passMark;
        return (
          <li key={t.skill_name} data-passed={passed || undefined}>
            {passed ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
            <span>{t.skill_name}<span className="sr-only">{passed ? ", passed" : ", not passed"}</span></span>
            <span className="wv-traits__score">{t.percentage}%</span>
          </li>
        );
      })}
    </ul>
  );

/** What follows a test: a certificate for the traits passed, and training for each one missed. */
export const TestNextSteps = ({ assessmentId, testName, traits, passed, lead, onRetake, retaking, passMark = PASS_MARK }: {
  assessmentId?: string;
  testName: string;
  traits?: TraitScore[];
  passed: boolean;
  /** Training is the main action here, not one of several on a card. */
  lead?: boolean;
  /** Takes the whole test again. */
  onRetake?: () => void;
  retaking?: boolean;
  passMark?: number;
}) => {
  const navigate = useNavigate();
  const missed = isOn("training") ? missedTraits(traits, passMark) : [];
  return (
    <div className="w-full flex flex-col gap-2">
      {assessmentId && <CertificateAction assessmentId={assessmentId} testName={testName} className="w-full" />}
      {missed.length === 1 && (
        <Button variant={lead ? "default" : "outline"} size={lead ? "lg" : "default"} className="w-full" onClick={() => navigate(`/dashboard/training?trait=${encodeURIComponent(missed[0].skill_name)}`)}>
          <GraduationCap className="w-4 h-4" /> Train {missed[0].skill_name.toLowerCase()}
        </Button>
      )}
      {(missed.length > 1 || (isOn("training") && !passed && !traits?.length)) && (
        <Button variant={lead ? "default" : "outline"} size={lead ? "lg" : "default"} className="w-full" onClick={() => navigate("/dashboard/training")}>
          <GraduationCap className="w-4 h-4" /> {missed.length ? `Train the ${missed.length} traits you missed` : "Open training"}
        </Button>
      )}
      {!passed && onRetake && (
        <Button variant="ghost" className="w-full text-foreground-secondary" onClick={onRetake} disabled={retaking}>
          <RotateCcw className="w-4 h-4" /> {retaking ? "Starting the test" : "Retake the whole test"}
        </Button>
      )}
    </div>
  );
};
