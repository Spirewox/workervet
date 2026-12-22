// wv-ok-file words: "unlocked" identifiers below mirror the API contract's field name, not interface copy
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  ArrowLeft, ArrowRight, Check, CreditCard, Download, FileText, FlatIcon, LinkIcon, ListChecks, Lock, PlayCircle, X, traitIcon,
} from "../brand/icons";
import { Loader, LoaderMark } from "../brand/Loader";
import { isWritten, RichContent, safeUrl, VideoFrame, videoSource } from "../brand/RichContent";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Progress } from "../ui/progress";
import { useAuth } from "../../context/AuthContext";
import { useCompleteTraining, usePurchaseTraining, useTrainingAccess, useTrainingCourse } from "../../hooks/useTraining";
import { formatPrice, getTrainingCourse, type TrainingCourse as Course, type TrainingResource } from "../../lib/trainingContent";
import { generateCertificatePdf } from "../../lib/certificate";

const resourceIcon = { pdf: FileText, article: FileText, video: PlayCircle, link: LinkIcon };

const ResourceRow = ({ resource }: { resource: TrainingResource }) => {
  const Icon = resourceIcon[resource.type] ?? LinkIcon;
  const href = safeUrl(resource.url);
  const inside = (
    <>
      <Icon className="w-5 h-5 text-primary" />
      <span className="flex-1 min-w-0">{resource.label}</span>
      {href ? <ArrowRight className="w-4 h-4 text-muted-foreground" /> : <span className="text-sm text-muted-foreground">Not added yet</span>}
    </>
  );
  const row = "flex items-center gap-3 min-h-11 py-2 border-b border-border last:border-0";
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={`${row} hover:text-primary`}>{inside}</a>
    : <div className={row}>{inside}</div>;
};

const Included = ({ course }: { course: Course }) => (
  <ul className="space-y-3">
    {([
      [PlayCircle, `${course.modules.length} module${course.modules.length === 1 ? "" : "s"}, with video and reading`],
      [FileText, `${course.resources.length} resource${course.resources.length === 1 ? "" : "s"}`],
      [ListChecks, `${course.quiz.length} question${course.quiz.length === 1 ? "" : "s"} at the end`],
    ] as const).map(([Icon, words]) => (
      <li key={words} className="flex items-center gap-3"><Icon className="w-5 h-5 text-primary" />{words}</li>
    ))}
  </ul>
);

export const TrainingCourse = ({ skillName, onBack, onTakeTest }: {
  /** The character trait this course trains. */
  skillName: string;
  onBack: () => void;
  onTakeTest: () => void;
}) => {
  const { user } = useAuth();
  // Prefer the course an administrator wrote; fall back to the built-in library.
  const { data: remote, isLoading: courseLoading } = useTrainingCourse(skillName);
  const course = useMemo<Course>(() => {
    const source = remote ?? getTrainingCourse(skillName);
    return {
      ...source,
      passMark: source.passMark ?? 0.67,
      // Courses from the API name their parts _id.
      modules: source.modules.map((m, i) => ({ ...m, id: m.id ?? (m as { _id?: string })._id ?? `module-${i}` })),
      quiz: source.quiz.map((q, i) => ({ ...q, id: q.id ?? (q as { _id?: string })._id ?? `question-${i}` })),
    };
  }, [remote, skillName]);

  // Only a course that has been paid for opens.
  const { data: access, isLoading: accessLoading } = useTrainingAccess();
  const purchase = usePurchaseTraining();
  const complete = useCompleteTraining();
  const unlocked = !!access?.unlocked?.includes(skillName);
  const trained = !!access?.completed?.includes(skillName);
  const price = formatPrice(course.price);

  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [watched, setWatched] = useState<Record<string, boolean>>({});
  const [read, setRead] = useState<Record<string, boolean>>({});
  const [checking, setChecking] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [drawing, setDrawing] = useState(false);

  const module = course.modules[index];
  const written = isWritten(module?.content);
  const doneCount = course.modules.filter((m) => trained || done[m.id]).length;
  const allDone = doneCount === course.modules.length;
  const isOpen = (i: number) => trained || i === 0 || !!done[course.modules[i - 1].id];

  // A lesson counts as read when its end has been on screen.
  const end = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!written || !end.current || !unlocked || checking) return;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) setRead((r) => ({ ...r, [module.id]: true })); });
    seen.observe(end.current);
    return () => seen.disconnect();
  }, [module?.id, written, unlocked, checking]);

  const back = (
    <button type="button" onClick={onBack} className="flex items-center gap-1.5 min-h-11 text-sm font-semibold text-muted-foreground hover:text-foreground">
      <ArrowLeft className="w-4 h-4" /> Back to the training centre
    </button>
  );

  if (accessLoading || courseLoading) return <div>{back}<Loader label="Opening the course" hint={skillName} /></div>;

  const buy = () =>
    purchase.mutate(skillName, {
      onSuccess: () => toast.success(`${course.title} is now yours.`),
      onError: (e) => toast.error(e instanceof Error ? e.message : "The payment did not go through. Try again."),
    });

  if (!unlocked) {
    return (
      <div className="space-y-4">
        {back}
        <div className="rounded-card overflow-hidden bg-card shadow-resting grid lg:grid-cols-[1.2fr_1fr]">
          <div className="wv-plate wv-plate--registry p-6 sm:p-8 flex flex-col gap-4">
            <FlatIcon name={traitIcon(skillName)} className="w-16 h-16 rounded-control bg-card p-2" />
            <p className="wv-label mt-auto text-(--wv-carbon)!">{skillName}</p>
            <h1 className="font-display font-extrabold text-h2 tracking-display leading-display">{course.title.replace(/\.?$/, ".")}</h1>
            <p className="text-(--wv-carbon) leading-relaxed">{course.description}</p>
          </div>
          <div className="p-6 sm:p-8 flex flex-col gap-6">
            <Included course={course} />
            <p className="text-foreground-secondary">When you pass the questions, a test on {skillName.toLowerCase()} opens for you.</p>
            <div className="mt-auto border-t border-border pt-6">
              <p className="font-display font-extrabold text-h2 tracking-display">{price}</p>
              <p className="text-sm text-muted-foreground mb-4">Paid once</p>
              <Button size="lg" className="w-full" onClick={buy} disabled={purchase.isPending}>
                {purchase.isPending ? <LoaderMark /> : <CreditCard className="w-4 h-4" />}
                {purchase.isPending ? "Taking payment" : `Buy this course · ${price}`}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!module) return <div>{back}<p className="text-foreground-secondary">This course has no modules yet.</p></div>;

  // Only a video file can report that it was watched to the end.
  const mustWatch = videoSource(module.videoUrl)?.kind === "file";
  const finished = trained || !!done[module.id];
  const canFinish = finished || ((!mustWatch || !!watched[module.id]) && (!written || !!read[module.id]));

  const finish = () => {
    if (!canFinish) return;
    setDone((d) => ({ ...d, [module.id]: true }));
    if (index < course.modules.length - 1) { setIndex(index + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else openCheck();
  };
  const openCheck = () => { setChecking(true); setSubmitted(false); setAnswers({}); window.scrollTo({ top: 0 }); };

  const correct = course.quiz.filter((q) => answers[q.id] === q.answerIndex).length;
  const score = course.quiz.length ? Math.round((correct / course.quiz.length) * 100) : 100;
  // Marked on the whole percentages shown, so 2 of 3 meets a pass mark of 67%.
  const passedCheck = score >= Math.round(course.passMark * 100);
  const answered = course.quiz.every((q) => answers[q.id] != null);

  const submitCheck = () => {
    setSubmitted(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (passedCheck) complete.mutate(skillName, { onError: () => toast.error("Your pass was not saved. Submit your answers again.") });
  };

  const downloadCertificate = async () => {
    try {
      setDrawing(true);
      await generateCertificatePdf({
        name: user?.full_name || "Candidate",
        traits: [{ skill_name: skillName, percentage: score }],
        source: course.title,
        kind: "course",
        certId: `WV-C${(user?._id ?? "").replace(/[^a-z0-9]/gi, "").slice(-5).toUpperCase()}${skillName.slice(0, 3).toUpperCase()}`,
        issued: new Date(),
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The certificate did not download. Try again.");
    } finally {
      setDrawing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        {back}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mt-2">
          <div className="flex items-start gap-4 min-w-0">
            <FlatIcon name={traitIcon(skillName)} className="w-14 h-14 hidden sm:block" />
            <div className="min-w-0">
              <p className="wv-label">{skillName}</p>
              <h1 className="font-display font-extrabold text-h2 tracking-display leading-display mt-1">{course.title.replace(/\.?$/, ".")}</h1>
            </div>
          </div>
          <div className="sm:w-64 shrink-0">
            <p className="text-sm text-muted-foreground mb-2">{doneCount} of {course.modules.length} modules done</p>
            <Progress value={(doneCount / course.modules.length) * 100} />
          </div>
        </div>
      </div>

      {trained && !checking && (
        <div className="rounded-card bg-accent p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <p className="flex-1 text-foreground">You passed this course's questions. The test on {skillName.toLowerCase()} is open.</p>
          <Button onClick={onTakeTest}>Take the {skillName.toLowerCase()} test <ArrowRight className="w-4 h-4" /></Button>
        </div>
      )}

      {!checking ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
          <article key={module.id} className="rounded-card bg-card shadow-resting overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
            {module.videoUrl && (
              <div className="[&_.wv-video]:rounded-none">
                <VideoFrame url={module.videoUrl} title={module.title} onEnded={() => setWatched((w) => ({ ...w, [module.id]: true }))} />
              </div>
            )}
            <div className="p-6 sm:p-8">
              <p className="wv-label">Module {index + 1} of {course.modules.length}{module.durationLabel && ` · ${module.durationLabel}`}</p>
              <h2 className="font-display font-extrabold text-h3 tracking-display leading-display mt-2">{module.title}</h2>
              <p className="text-lg text-foreground-secondary leading-relaxed mt-3 max-w-prose">{module.description}</p>
              {written && <RichContent doc={module.content!} className="mt-8 pt-8 border-t border-border" />}
              <span ref={end} className="block h-px" aria-hidden="true" />
              <div className="mt-8 pt-6 border-t border-border flex flex-col sm:flex-row sm:items-center gap-3">
                <Button variant={trained ? "outline" : "default"} onClick={finish} disabled={!canFinish}>
                  {index < course.modules.length - 1 ? "Next module" : "Start the questions"} <ArrowRight className="w-4 h-4" />
                </Button>
                {!canFinish && (
                  <p className="text-sm text-muted-foreground">
                    {mustWatch && !watched[module.id] ? "Watch the video to the end to go on." : "Read to the end of the lesson to go on."}
                  </p>
                )}
              </div>
            </div>
          </article>

          <aside className="space-y-6">
            <div className="rounded-card bg-card shadow-resting p-5">
              <h3 className="font-display font-extrabold text-h4 tracking-display mb-3">In this course.</h3>
              <ol className="space-y-1">
                {course.modules.map((m, i) => {
                  const open = isOpen(i);
                  return (
                    <li key={m.id}>
                      <button type="button" disabled={!open} onClick={() => setIndex(i)} aria-current={i === index ? "step" : undefined}
                        className="wv-step text-sm">
                        {trained || done[m.id] ? <Check className="w-5 h-5 text-primary" /> : open ? <PlayCircle className="w-5 h-5 text-primary" /> : <Lock className="w-5 h-5" />}
                        <span className="flex-1 leading-snug">{m.title}</span>
                        <span className="text-muted-foreground font-normal whitespace-nowrap">{m.durationLabel}</span>
                      </button>
                    </li>
                  );
                })}
                <li>
                  <button type="button" disabled={!allDone} onClick={openCheck}
                    className="wv-step text-sm">
                    {allDone ? <ListChecks className="w-5 h-5 text-primary" /> : <Lock className="w-5 h-5" />}
                    <span className="flex-1">Questions</span>
                    <span className="tabular-nums">{course.quiz.length}</span>
                  </button>
                </li>
              </ol>
            </div>
            {course.resources.length > 0 && (
              <div className="rounded-card bg-card shadow-resting p-5 text-sm">
                <h3 className="font-display font-extrabold text-h4 tracking-display mb-2">Resources.</h3>
                {course.resources.map((r) => <ResourceRow key={r.label} resource={r} />)}
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="max-w-3xl space-y-6">
          {submitted && (
            <div className={passedCheck ? "wv-plate wv-plate--registry rounded-card p-6 sm:p-8" : "rounded-card bg-card shadow-resting p-6 sm:p-8"}>
              <Badge variant={passedCheck ? "success" : "destructive"} className="gap-1">
                {passedCheck ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />} {correct} of {course.quiz.length} correct
              </Badge>
              <h2 className="font-display font-extrabold text-h2 tracking-display leading-display mt-3">{passedCheck ? "Course complete." : "Not passed yet."}</h2>
              <p className={`mt-2 ${passedCheck ? "text-(--wv-carbon)" : "text-foreground-secondary"}`}>
                {passedCheck
                  ? `Now take the test on ${skillName.toLowerCase()}. Pass it and the trait joins your certificate.`
                  : "Read the answers below, go over the modules, then answer the questions again."}
              </p>
              <div className="flex flex-col sm:flex-row gap-3 mt-6">
                {passedCheck ? (
                  <>
                    <Button onClick={onTakeTest} disabled={complete.isPending}>Take the {skillName.toLowerCase()} test <ArrowRight className="w-4 h-4" /></Button>
                    <Button variant="outline" className="text-foreground" onClick={() => void downloadCertificate()} disabled={drawing}>
                      {drawing ? <LoaderMark /> : <Download className="w-4 h-4" />} Course certificate
                    </Button>
                  </>
                ) : (
                  <>
                    <Button onClick={openCheck}>Answer the questions again</Button>
                    <Button variant="outline" onClick={() => { setChecking(false); setIndex(0); }}>Go over the modules</Button>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="rounded-card bg-card shadow-resting p-6 sm:p-8 space-y-10">
            {!submitted && (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display font-extrabold text-h3 tracking-display">Questions.</h2>
                  <p className="text-muted-foreground mt-1">{course.quiz.length} question{course.quiz.length === 1 ? "" : "s"}. Pass at {Math.round(course.passMark * 100)}%.</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setChecking(false)}>Back to the course</Button>
              </div>
            )}
            {course.quiz.map((q, qi) => (
              <fieldset key={q.id} className="wv-answers" disabled={submitted}>
                <legend className="font-semibold text-lg p-0 mb-3">{qi + 1}. {q.question}</legend>
                {q.options.map((option, oi) => {
                  const mine = answers[q.id] === oi;
                  const right = submitted && q.answerIndex === oi;
                  const wrong = submitted && mine && !right;
                  return (
                    <label key={oi} className={`wv-option ${right ? "wv-option--correct" : wrong ? "wv-option--wrong" : ""}`}>
                      <input type="radio" name={q.id} checked={mine} onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))} />
                      <span>{option}</span>
                      {(right || wrong) && (
                        <span className="wv-option__end">
                          {right ? <Check className="w-4 h-4 text-(--wv-status-passed)" /> : <X className="w-4 h-4 text-destructive" />}
                          {right ? "Correct" : "Not correct"}
                        </span>
                      )}
                    </label>
                  );
                })}
              </fieldset>
            ))}
            {!submitted && (
              <div className="flex items-center gap-4 flex-wrap">
                <Button onClick={submitCheck} disabled={!answered}>Submit your answers</Button>
                {!answered && <p className="text-sm text-muted-foreground">Answer every question to submit.</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
