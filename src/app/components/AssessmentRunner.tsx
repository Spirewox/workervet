import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Question } from '../types';
import { useSkills } from '../hooks/useSettings';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { ArrowRight, Check, Clock, FlatIcon, X, traitIcon } from './brand/icons';
import { EmptyState } from './brand/EmptyState';
import { Loader } from './brand/Loader';
import symbol from '../../wv/graphics/symbol-blue.svg';

export interface TestAnswer { question: string; selected_option: string }

interface AssessmentRunnerProps {
  questions?: TestQuestion[];
  /** What the test is on: a department, or a trait on a retake. */
  department: string;
  onComplete: (answers: TestAnswer[]) => Promise<void> | void;
  onCancel: () => void;
}

// The API names some of these fields differently from the app's own type.
export type TestQuestion = Partial<Question> & {
  question_id: string;
  question_text?: string;
  skill?: string;
  options: { _id: string; content: string }[];
};

const DEFAULT_SECONDS = 20;
/** When the card starts to say that time is short, and when it counts down. */
const SHORT = 10;
const LAST = 5;
/** How long "Time is up" stays before the next question. */
const TIME_UP_MS = 1100;

const secondsFor = (q?: TestQuestion) => q?.timeLimit || DEFAULT_SECONDS;
const KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** One question on its card. The leaving card is the same drawing, held still. */
const QuestionCard = ({ question, trait, picked, onPick, seconds, left, timeUp, leaving }: {
  question: TestQuestion;
  trait?: string;
  picked?: string;
  onPick?: (id: string) => void;
  seconds: number;
  left: number;
  timeUp?: boolean;
  leaving?: boolean;
}) => {
  const short = !leaving && left <= SHORT;
  const last = !leaving && left <= LAST;
  const text = question.question_text ?? question.questionText;
  return (
    <section
      className="wv-qcard"
      data-short={short || undefined}
      data-last={last || undefined}
      data-timeup={timeUp || undefined}
      data-leaving={leaving || undefined}
      aria-hidden={leaving || undefined}
    >
      {/* The time left, as an edge that draws in */}
      <span className="wv-qcard__edge" aria-hidden="true">
        <span style={{ animationDuration: `${seconds}s`, animationPlayState: leaving || timeUp ? 'paused' : 'running' }} />
      </span>

      <div className="wv-qcard__head">
        {trait && (
          <span className="wv-qcard__trait">
            <FlatIcon name={traitIcon(trait)} className="w-10 h-10" />
            <span className="wv-label">{trait}</span>
          </span>
        )}
        {/* The last seconds, said large. Each number drops in as the one before leaves. */}
        {(last || timeUp) && (
          <span className="wv-qcard__count" aria-hidden="true">
            {timeUp ? <span className="wv-qcard__up">Time is up.</span> : <span key={left}>{left}</span>}
          </span>
        )}
      </div>

      {question.scenario && <p className="wv-qcard__scenario">{question.scenario}</p>}

      <fieldset className="wv-answers" disabled={leaving || timeUp}>
        <legend className="wv-question">{text}</legend>
        {question.options.map((option, i) => {
          const on = picked === option._id;
          return (
            <label key={option._id} className="wv-option wv-qcard__option" style={{ '--i': i } as React.CSSProperties}>
              <input
                type="radio"
                className="sr-only"
                name={leaving ? undefined : question.question_id}
                checked={on}
                readOnly={leaving}
                onChange={() => onPick?.(option._id)}
              />
              <span className="wv-option__key" data-on={on || undefined}>
                <span>{KEYS[i]}</span>
                <Check className="w-4 h-4" />
              </span>
              <span>{option.content}</span>
            </label>
          );
        })}
      </fieldset>
    </section>
  );
};

export const AssessmentRunner: React.FC<AssessmentRunnerProps> = ({ questions = [], department, onComplete, onCancel }) => {
  const total = questions.length;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [left, setLeft] = useState(() => secondsFor(questions[0]));
  const [timeUp, setTimeUp] = useState(false);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [asking, setAsking] = useState<'submit' | 'leave' | null>(null);
  const [sending, setSending] = useState<'no' | 'yes' | 'failed'>('no');
  const { data: skills } = useSkills();

  const question = questions[index];
  const seconds = secondsFor(question);
  const isLast = index === total - 1;
  const traitOf = (q?: TestQuestion) => skills?.find((s) => s._id === q?.skill)?.skill_name;

  // Kept in a ref so the clock always files the latest answers.
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const submit = useCallback(async () => {
    setAsking(null);
    setSending('yes');
    try {
      await onComplete(Object.entries(answersRef.current).map(([q, selected_option]) => ({ question: q, selected_option })));
    } catch {
      setSending('failed');
    }
  }, [onComplete]);

  const moveOn = useCallback(() => {
    setAsking((a) => (a === 'submit' ? null : a));
    if (index >= total - 1) { void submit(); return; }
    setLeaving(index);
    setTimeUp(false);
    setIndex(index + 1);
    setLeft(secondsFor(questions[index + 1]));
  }, [index, total, questions, submit]);
  const moveOnRef = useRef(moveOn);
  moveOnRef.current = moveOn;

  // One clock per question, read against the time it ends, so a tab in the
  // background cannot stretch it.
  const running = total > 0 && sending === 'no';
  useEffect(() => {
    if (!running) return;
    const ends = Date.now() + seconds * 1000;
    let after: number | undefined;
    const clock = window.setInterval(() => {
      const now = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
      setLeft(now);
      if (now > 0) return;
      window.clearInterval(clock);
      setTimeUp(true);
      after = window.setTimeout(() => moveOnRef.current(), TIME_UP_MS);
    }, 200);
    return () => { window.clearInterval(clock); window.clearTimeout(after); };
  }, [index, seconds, running]);

  // The filed card is gone once its movement is over.
  useEffect(() => {
    if (leaving === null) return;
    const done = window.setTimeout(() => setLeaving(null), 340);
    return () => window.clearTimeout(done);
  }, [leaving]);

  const picked = question ? answers[question.question_id] : undefined;
  const pick = (id: string) => { if (!timeUp) setAnswers((a) => ({ ...a, [question.question_id]: id })); };
  const next = () => { if (picked && !timeUp) { if (isLast) setAsking('submit'); else moveOn(); } };

  // A to D choose an answer.
  useEffect(() => {
    if (!running || !question) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || asking) return;
      const option = question.options[KEYS.indexOf(e.key.toUpperCase())];
      if (option) pick(option._id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!question) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <EmptyState figure="test" title="This test has no questions yet."
          action={<Button variant="outline" onClick={onCancel}>Back to your dashboard</Button>}>
          Try again later, or take another test.
        </EmptyState>
      </div>
    );
  }

  if (sending === 'yes') return <Loader full label="Filing your answers" />;

  if (sending === 'failed') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <EmptyState figure="searching" title="Your answers were not sent."
          action={<Button onClick={() => void submit()}>Send them again</Button>}>
          They are still on this page. Check your connection, then send them again.
        </EmptyState>
      </div>
    );
  }

  const short = left <= SHORT;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const behind = Math.min(2, total - 1 - index);

  return (
    <div className="wv-test">
      <header className="wv-testbar">
        <img className="wv-testbar__mark" src={symbol} alt="Workervet" />
        <h1 className="wv-testbar__name">{department} test</h1>
        <span className="wv-testbar__count">Question {index + 1} of {total}</span>
        <span className="wv-timer wv-test__timer" role="timer" aria-label={`${left} seconds left`} data-short={short || undefined}>
          <Clock className="w-4 h-4" />
          {timeUp ? 'Time is up' : short ? `${left} second${left === 1 ? '' : 's'} left` : `${clock} left`}
        </span>
      </header>

      {/* One mark for each question: filed, open, to come */}
      <div className="wv-test__rail" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index + 1} aria-label={`Question ${index + 1} of ${total}`}>
        {questions.map((q, i) => (
          <span key={q.question_id} data-state={i < index ? 'filed' : i === index ? 'open' : undefined} />
        ))}
      </div>
      <span className="sr-only" role="status">
        {timeUp ? 'Time is up.' : left <= LAST ? `${LAST} seconds left.` : short ? `${SHORT} seconds left.` : ''}
      </span>

      <main className="wv-test__page">
        <div className="wv-test__stack" data-behind={behind}>
          {leaving !== null && (
            <QuestionCard
              key={`filed-${leaving}`}
              leaving
              question={questions[leaving]}
              trait={traitOf(questions[leaving])}
              picked={answers[questions[leaving].question_id]}
              seconds={secondsFor(questions[leaving])}
              left={SHORT + 1}
            />
          )}
          <QuestionCard
            key={question.question_id}
            question={question}
            trait={traitOf(question)}
            picked={picked}
            onPick={pick}
            seconds={seconds}
            left={left}
            timeUp={timeUp}
          />
        </div>

        <div className="wv-testfoot wv-test__foot">
          <Button variant="ghost" onClick={() => setAsking('leave')}>Leave the test</Button>
          <p className="text-sm text-muted-foreground" data-short={(short && !picked) || undefined}>
            {timeUp
              ? picked ? 'Your answer is kept.' : 'No answer was chosen.'
              : picked ? 'You can change your answer until you move on.' : short ? 'Choose an answer now.' : 'Choose one answer.'}
          </p>
          <Button onClick={next} disabled={!picked || timeUp} className="wv-test__next" data-ready={(!!picked && !timeUp) || undefined}>
            {isLast ? 'Submit the test' : 'Next question'}
            {!isLast && <ArrowRight className="w-4 h-4" />}
          </Button>
        </div>
      </main>

      <Dialog open={asking !== null} onOpenChange={(open) => { if (!open) setAsking(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{asking === 'leave' ? 'Leave the test?' : 'Submit the test?'}</DialogTitle>
            <DialogDescription>
              {asking === 'leave'
                ? 'Your answers so far are not sent. The clock keeps running while this is open.'
                : 'Your answers are sent and cannot be changed after this.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" onClick={() => setAsking(null)}>{asking === 'leave' ? 'Stay on the test' : 'Go back'}</Button>
            {asking === 'leave'
              ? <Button onClick={onCancel}><X className="w-4 h-4" /> Leave the test</Button>
              : <Button onClick={() => void submit()}>Submit the test</Button>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
