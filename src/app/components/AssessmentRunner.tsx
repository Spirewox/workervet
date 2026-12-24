import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { ArrowRight, Check, Clock, AlertTriangle, Loader2, FlatIcon, traitIcon } from './brand/icons';
import symbol from '../../wv/graphics/symbol-blue.svg';

const KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];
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
    return <div className="p-8 text-center text-muted-foreground">This test has no questions yet.</div>;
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

  const short = timeLeft <= 10;
  const behind = Math.min(2, totalQuestions - 1 - currentIndex);

  return (
    <div className="wv-test">
      <header className="wv-testbar">
        <img className="wv-testbar__mark" src={symbol} alt="Workervet" />
        <h1 className="wv-testbar__name">{department} test</h1>
        <span className="wv-testbar__count">Question {currentIndex + 1} of {totalQuestions}</span>
        <span
          className="wv-timer wv-test__timer"
          role="timer"
          aria-label={`Time left on this question: ${timeLeft} seconds`}
          data-short={short || undefined}
        >
          {isAlarm ? <AlertTriangle className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
          {formatCountdown(timeLeft)}
        </span>
      </header>

      {/* One mark for each question: filed, open, to come */}
      <div className="wv-test__rail" role="progressbar" aria-valuemin={1} aria-valuemax={totalQuestions} aria-valuenow={currentIndex + 1} aria-label="Test progress">
        {questions.map((q, i) => (
          <span key={q.question_id} data-state={i < currentIndex ? 'filed' : i === currentIndex ? 'open' : undefined} />
        ))}
      </div>

      <main className="wv-test__page">
        <div className="wv-test__stack" data-behind={behind}>
          <section key={currentQuestion.question_id} className="wv-qcard" data-short={short || undefined} data-last={isAlarm || undefined}>
            <span className="wv-qcard__edge" aria-hidden="true">
              <span style={{ animationDuration: `${questionTimeSeconds(currentQuestion)}s` }} />
            </span>
            <div className="wv-qcard__head">
              {currentSkill?.skill_name && (
                <span className="wv-qcard__trait">
                  <FlatIcon name={traitIcon(currentSkill.skill_name)} className="w-10 h-10" />
                  <span className="wv-label">{currentSkill.skill_name}</span>
                </span>
              )}
            </div>
            {scenario && <p className="wv-qcard__scenario">{scenario}</p>}
            <p id={questionHeadingId} className="wv-question">{currentQuestion.question_text}</p>

            <div role="radiogroup" aria-labelledby={questionHeadingId} className="wv-answers mt-4 space-y-3">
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
                    className="wv-option wv-qcard__option"
                    style={{ '--i': idx } as React.CSSProperties}
                  >
                    <span className="wv-option__key" data-on={isSelected || undefined} aria-hidden="true">
                      <span>{KEYS[idx]}</span>
                      <Check className="w-4 h-4" />
                    </span>
                    <span>{option?.content}</span>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Keyboard: arrow keys move between answers, Enter or Space chooses, Tab reaches {isLast ? 'Submit' : 'Next'}.
            </p>
          </section>
        </div>

        <div className="wv-testfoot wv-test__foot">
          {/* Spec 3: Tab goes from the answers straight to Next; Leave comes after it in focus order, though it sits first. */}
          <p className="text-sm text-muted-foreground" data-short={(short && !isCurrentAnswered) || undefined}>
            {isCurrentAnswered ? 'You can change your answer until you move on.' : short ? 'Choose an answer now.' : 'Choose one answer.'}
          </p>
          <Button
            disabled={!isCurrentAnswered || submitting}
            onClick={handleNext}
            className="wv-test__next"
            data-ready={(isCurrentAnswered && !submitting) || undefined}
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : isLast ? 'Submit the test' : 'Next question'}
            {!isLast && !submitting && <ArrowRight className="w-4 h-4" aria-hidden />}
          </Button>
          <Button variant="ghost" style={{ order: -1 }} onClick={() => setConfirmLeave(true)}>Leave the test</Button>
        </div>
      </main>

      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave the test?</AlertDialogTitle>
            <AlertDialogDescription>
              Leaving does not pause the test. The clock keeps counting, and your result is recorded when the time runs out. You can come back from your dashboard and go on until then.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay on the test</AlertDialogCancel>
            <AlertDialogAction onClick={onCancel}>Leave the test</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
