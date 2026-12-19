import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { cn } from './ui/utils';
import { ArrowRight, Clock, AlertTriangle, Loader2 } from 'lucide-react';
import { useSkills } from '../hooks/useSettings';
import { CandidateAssessment } from '../hooks/useAssessment';
import { formatCountdown, questionTimeSeconds } from '../lib/questionTime';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';

export interface SubmittedAnswer {
  question: string;
  selected_option: string;
  /** Seconds on the question when it was left (spec 3: checked by the server). */
  time_spent_seconds?: number;
  answered_at?: string;
}

export interface IntegrityCounts {
  tab_switches: number;
  blur_count: number;
  paste_attempts: number;
}

export interface AssessmentSubmission {
  answers: SubmittedAnswer[];
  integrity: IntegrityCounts;
}

interface AssessmentRunnerProps {
  /** Used to keep integrity counts across a reload of the same attempt. */
  attemptId?: string;
  questions: CandidateAssessment['questions'];
  department: string;
  /** Server expiry of the attempt; the runner finishes when it passes. */
  expiresAt?: string | Date | null;
  /** Server clock at load, to correct for a wrong device clock. */
  serverNow?: string;
  submitting?: boolean;
  onComplete: (submission: AssessmentSubmission) => void;
  onCancel: () => void;
}

const integrityKey = (attemptId?: string) => (attemptId ? `workervet.integrity.${attemptId}` : null);

function loadIntegrity(attemptId?: string): IntegrityCounts {
  const empty = { tab_switches: 0, blur_count: 0, paste_attempts: 0 };
  const key = integrityKey(attemptId);
  if (!key) return empty;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    return saved && typeof saved === 'object' ? { ...empty, ...saved } : empty;
  } catch {
    return empty;
  }
}

export const AssessmentRunner: React.FC<AssessmentRunnerProps> = ({
  attemptId,
  questions,
  department,
  expiresAt,
  serverNow,
  submitting = false,
  onComplete,
  onCancel,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<SubmittedAnswer[]>([]);
  const { data: skillData } = useSkills();
  const currentQuestion = questions?.[currentIndex];
  const [timeLeft, setTimeLeft] = useState(questionTimeSeconds(currentQuestion));
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [focusIndex, setFocusIndex] = useState(0);

  const questionStartedAt = useRef(Date.now());
  const finished = useRef(false);
  const integrity = useRef<IntegrityCounts>(loadIntegrity(attemptId));
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Device clock minus server clock, so the server expiry is read correctly.
  const skew = useRef(serverNow ? Date.now() - new Date(serverNow).getTime() : 0);

  const totalQuestions = questions?.length ?? 0;
  const progress = totalQuestions ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  // Spec 3 integrity signals: counted and sent with the submission; admins see them as a flag.
  useEffect(() => {
    const key = integrityKey(attemptId);
    const save = () => {
      if (!key) return;
      try {
        sessionStorage.setItem(key, JSON.stringify(integrity.current));
      } catch {
        // Storage unavailable: counts still go with this page's submission.
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') integrity.current.tab_switches += 1;
      save();
    };
    const onBlur = () => {
      integrity.current.blur_count += 1;
      save();
    };
    const onPaste = () => {
      integrity.current.paste_attempts += 1;
      save();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('paste', onPaste);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('paste', onPaste);
    };
  }, [attemptId]);

  const finishAssessment = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onComplete({ answers: answersRef.current, integrity: { ...integrity.current } });
  }, [onComplete]);

  /** Records the time spent on the current question on its answer, then moves on. */
  const leaveQuestion = useCallback(() => {
    if (!currentQuestion) return;
    const spent = Math.round((Date.now() - questionStartedAt.current) / 1000);
    const updated = answersRef.current.map(a =>
      a.question === currentQuestion.question_id ? { ...a, time_spent_seconds: spent } : a,
    );
    answersRef.current = updated;
    setAnswers(updated);
  }, [currentQuestion]);

  const handleNext = useCallback(() => {
    if (finished.current) return;
    leaveQuestion();
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      finishAssessment();
    }
  }, [currentIndex, totalQuestions, leaveQuestion, finishAssessment]);

  const selectOption = (optionId: string) => {
    if (!currentQuestion || finished.current) return;
    const question = currentQuestion.question_id;
    const entry: SubmittedAnswer = {
      question,
      selected_option: optionId,
      time_spent_seconds: Math.round((Date.now() - questionStartedAt.current) / 1000),
      answered_at: new Date().toISOString(),
    };
    setAnswers(prev => {
      const next = prev.some(a => a.question === question)
        ? prev.map(a => (a.question === question ? entry : a))
        : [...prev, entry];
      answersRef.current = next;
      return next;
    });
  };

  // New question: reset its timer and move keyboard focus to its choices before the next key
  // arrives (layout effect, so focus never sits on the now-disabled Next button).
  useLayoutEffect(() => {
    if (!currentQuestion) return;
    questionStartedAt.current = Date.now();
    setTimeLeft(questionTimeSeconds(currentQuestion));
    setFocusIndex(0);
    optionRefs.current[0]?.focus();
  }, [currentIndex, currentQuestion]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => (prev <= 1 ? 0 : prev - 1));
      // Server-side clock: never run past the attempt's expiry.
      if (expiresAt && Date.now() - skew.current >= new Date(expiresAt).getTime()) {
        leaveQuestion();
        finishAssessment();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [currentIndex, expiresAt, leaveQuestion, finishAssessment]);

  useEffect(() => {
    if (timeLeft !== 0 || !questions?.length) return;
    handleNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  if (!currentQuestion) {
    return <div className="p-8 text-center">No questions available.</div>;
  }

  const isAlarm = timeLeft <= 5;
  const currentAnswer = answers.find(ans => ans.question === currentQuestion.question_id);
  const currentSkill = skillData?.find(skill => skill._id === currentQuestion.skill);
  const isCurrentAnswered = !!currentAnswer?.selected_option;
  const options = currentQuestion.options ?? [];
  const selectedIndex = options.findIndex(o => o._id === currentAnswer?.selected_option);
  // Roving tab stop: the chosen option (or the focused one) is the single Tab stop in the group.
  const tabStop = selectedIndex >= 0 ? selectedIndex : focusIndex;
  const isLast = currentIndex === totalQuestions - 1;
  const questionHeadingId = `question-${currentIndex}-text`;
  const scenario = currentQuestion.scenario && currentQuestion.scenario.trim() !== currentQuestion.question_text?.trim()
    ? currentQuestion.scenario
    : null;

  const moveFocus = (to: number) => {
    const n = options.length;
    if (!n) return;
    const index = (to + n) % n;
    setFocusIndex(index);
    optionRefs.current[index]?.focus();
  };

  const onOptionKeyDown = (event: React.KeyboardEvent, index: number) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        event.preventDefault();
        moveFocus(index + 1);
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        event.preventDefault();
        moveFocus(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        moveFocus(0);
        break;
      case 'End':
        event.preventDefault();
        moveFocus(options.length - 1);
        break;
      case ' ':
      case 'Enter':
        event.preventDefault();
        if (options[index]?._id) selectOption(options[index]._id!);
        break;
      default:
        break;
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-12 px-4">
      {/* Header */}
      <div className="flex justify-between items-center mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{department} Assessment</h2>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <Badge variant="secondary" className="text-xs">
              Question {currentIndex + 1} of {totalQuestions}
            </Badge>
            {currentSkill?.skill_name && (
              <span className="text-sm text-slate-500">Evaluating: <span className="font-medium text-slate-900">{currentSkill.skill_name}</span></span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div
            role="timer"
            aria-label={`Time left on this question: ${timeLeft} seconds`}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full border font-mono font-bold transition-all duration-300",
              isAlarm
                ? "bg-red-50 border-red-200 text-red-600 animate-pulse ring-2 ring-red-100"
                : "bg-white border-slate-200 text-slate-700"
            )}
          >
            {isAlarm ? <AlertTriangle className="w-4 h-4" aria-hidden /> : <Clock className="w-4 h-4" aria-hidden />}
            <span>{formatCountdown(timeLeft)}</span>
          </div>
          <Button variant="ghost" onClick={() => setConfirmLeave(true)}>Cancel</Button>
        </div>
      </div>

      {/* Progress Bar */}
      <div
        className="w-full bg-slate-100 rounded-full h-2 mb-8 overflow-hidden relative"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={totalQuestions}
        aria-valuenow={currentIndex + 1}
        aria-label="Assessment progress"
      >
        <div
          className="bg-indigo-600 h-2 rounded-full transition-all duration-500 ease-in-out"
          style={{ width: `${progress}%` }}
        ></div>
      </div>

      {/* Question Card */}
      <Card className={cn("mb-8 shadow-md transition-colors duration-500", isAlarm && "border-red-200 shadow-red-50")}>
        <CardContent className="p-8">
          <div className="mb-8">
            {scenario && (
              <p className="text-lg text-slate-800 leading-relaxed font-medium">
                {scenario}
              </p>
            )}
            <div className={cn("p-4 bg-indigo-50/50 rounded-lg border-l-4 border-indigo-600", scenario && "mt-6")}>
              <h3 className="text-sm font-bold text-indigo-900 uppercase tracking-wider mb-2">Question</h3>
              <p id={questionHeadingId} className="text-slate-800 font-medium">{currentQuestion.question_text}</p>
            </div>
          </div>

          <div role="radiogroup" aria-labelledby={questionHeadingId} className="space-y-3">
            {options.map((option, idx) => {
              const isSelected = currentAnswer?.selected_option === option._id;
              return (
                <div
                  key={option._id ?? idx}
                  ref={el => { optionRefs.current[idx] = el; }}
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={idx === tabStop ? 0 : -1}
                  onClick={() => { setFocusIndex(idx); if (option._id) selectOption(option._id); }}
                  onKeyDown={event => onOptionKeyDown(event, idx)}
                  onFocus={() => setFocusIndex(idx)}
                  className={cn(
                    "p-4 rounded-lg border cursor-pointer transition-all duration-200 flex items-center group outline-none",
                    "focus-visible:ring-4 focus-visible:ring-indigo-400 focus-visible:ring-offset-2",
                    isSelected
                      ? "border-slate-900 bg-slate-900 text-white shadow-md"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  <div
                    aria-hidden
                    className={cn(
                      "w-5 h-5 rounded-full border flex items-center justify-center mr-4 transition-colors shrink-0",
                      isSelected ? "border-white" : "border-slate-300 group-hover:border-slate-400"
                    )}
                  >
                    {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-white"></div>}
                  </div>
                  <span className={cn("text-sm font-medium", isSelected ? "text-white" : "text-slate-700")}>
                    {option?.content}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Keyboard: arrow keys move between answers, Enter or Space chooses, Tab reaches {isLast ? 'Finish' : 'Next'}.
          </p>
        </CardContent>
      </Card>

      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave this assessment?</AlertDialogTitle>
            <AlertDialogDescription>
              Leaving this page does not pause the assessment. The full time keeps counting, and your result is recorded when that time runs out. You can return from your dashboard and continue until then.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction onClick={onCancel}>Leave assessment</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Actions */}
      <div className="flex justify-end">
        <Button
          disabled={!isCurrentAnswered || submitting}
          onClick={handleNext}
          className="min-w-[140px] focus-visible:ring-4 focus-visible:ring-indigo-400 focus-visible:ring-offset-2"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : isLast ? 'Finish' : 'Next'}
          {!isLast && !submitting && <ArrowRight className="w-4 h-4 ml-2" aria-hidden />}
        </Button>
      </div>
    </div>
  );
};
