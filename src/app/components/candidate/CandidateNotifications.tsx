// Spec 7 S6: feeds the sticky flashbar from the candidate's own records, and opens the details drawer.
// Replaces the interview cards, the job-invite notices, spec 5's ApplyNudge cards and the phone ask.
// The Invitations page and My applications stay full lists.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { MyInterview, useMyInterviews, useReplyToInterview } from "../../hooks/useMyInterviews";
import { MyInvitation, useAcceptInvitation, useDeclineInvitation, useMyInvitations } from "../../hooks/useInvitations";
import { useJobs } from "../../hooks/useJobs";
import { MY_APPLICATIONS_KEY } from "../../hooks/useMyApplications";
import { axiosPatch, axiosPost } from "../../lib/api";
import { isOn } from "../../lib/features";
import { PHONE_HELP, fullPhone } from "../../lib/phone";
import { CandidateProfile, missingProfileFields, PROFILE_CHECKS } from "../../lib/profileOptions";
import {
  applyNudgeItem, arrange, interviewItem, invitationItem, isWebLink, mapLink, readDismissed, readSeen, selfItems,
  roleLine, saveDismissed, saveSeen, snapshotOf, withNewBaselines, type FlashItem, type InterviewSnapshot,
} from "../../lib/flashbar";
import { Flashbar } from "./Flashbar";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../ui/sheet";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { Icon } from "../brand/icons";

const longWhen = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
};
const dayOnly = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const REPLY_WORDS: Record<MyInterview["reply"], string> = {
  waiting: "Not answered yet",
  coming: "You said you are coming",
  other_time: "You asked for another time",
  not_coming: "You said you cannot come",
};

export const CandidateNotifications = () => {
  const { user, refetch } = useAuth();
  const userId = user?._id ?? "";
  const enabled = !!userId && user?.role === "candidate";
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: interviews } = useMyInterviews(enabled);
  const { data: invitations } = useMyInvitations(enabled);
  const { data: jobs } = useJobs(enabled, { page: 1, limit: 50 });
  const reply = useReplyToInterview();
  const accept = useAcceptInvitation();
  const decline = useDeclineInvitation();

  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [seen, setSeen] = useState<Record<string, InterviewSnapshot>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; message: string; item: FlashItem } | null>(null);
  const [open, setOpen] = useState<FlashItem | null>(null);

  useEffect(() => {
    if (!userId) return;
    setDismissed(readDismissed(userId));
    setSeen(readSeen(userId));
  }, [userId]);

  const list = Array.isArray(interviews) ? interviews : [];
  // First sight of an interview is its baseline; only later changes show as "moved" or "link added".
  useEffect(() => {
    if (!userId || !list.length) return;
    const stored = readSeen(userId);
    const next = withNewBaselines(list, stored);
    if (next !== stored) { saveSeen(userId, next); setSeen(next); }
  }, [userId, interviews]); // eslint-disable-line react-hooks/exhaustive-deps

  const pendingInvites = (invitations?.data ?? []).filter((i) => i.status === "pending");
  const invitedJobs = new Set(pendingInvites.map((i) => i.job?._id).filter(Boolean) as string[]);
  const nudgeJobs = (jobs?.data ?? []).filter((j) => j._id && j.is_certified && !j.is_applied && j.is_active !== false && !invitedJobs.has(j._id));
  const phone = user?.phone?.trim() ?? "";
  // Spec 4's profile checks (from the session record), shown as one notification, never a card.
  const missing = user ? missingProfileFields(user as unknown as CandidateProfile) : [];
  const profile = user ? {
    percent: Math.round(((PROFILE_CHECKS.length - missing.length) / PROFILE_CHECKS.length) * 100),
    missing: missing.filter((m) => m !== "phone number"),
  } : null;

  const items = useMemo(() => arrange([
    ...list.map((i) => interviewItem(i, seen[i._id])),
    ...pendingInvites.map(invitationItem),
    ...nudgeJobs.map(applyNudgeItem),
    ...(isOn("profileEdit") && user ? selfItems(!!fullPhone(phone), !!phone, profile) : []),
  ], dismissed), [list, seen, pendingInvites, nudgeJobs, phone, user, dismissed, profile?.percent, missing.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  // A finished action stays on screen as success for a moment, even when its source is gone (applied, accepted).
  // If the record is still there under a new version (an interview now "You are coming"), the success takes its place.
  const shown = !done || items.some((i) => i.id === done.id) ? items
    : items.some((i) => i.ref && i.ref === done.item.ref) ? items.map((i) => (i.ref && i.ref === done.item.ref ? done.item : i))
    : [done.item, ...items];

  const markSeen = (interviewId?: string) => {
    const i = list.find((x) => x._id === interviewId);
    if (!i || !userId) return;
    const next = { ...readSeen(userId), [i._id]: snapshotOf(i) };
    saveSeen(userId, next);
    setSeen(next);
  };

  const dismiss = (item: FlashItem) => {
    if (!item.dismissible) return;
    const next = new Set<string>(dismissed).add(item.id);
    setDismissed(next);
    saveDismissed(userId, next);
    if (item.source.startsWith("interview")) markSeen(item.ref);
  };

  const finish = (item: FlashItem, message: string) => {
    setDone({ id: item.id, message, item });
    window.setTimeout(() => setDone((d) => (d?.id === item.id ? null : d)), 3000);
  };

  const run = async (item: FlashItem) => {
    const kind = item.primary?.kind;
    if (kind === "add-phone") { setOpen(item); return; }
    if (kind === "open-profile") { navigate("/dashboard/profile"); return; }
    setBusyId(item.id);
    try {
      if (kind === "reply-coming" && item.ref) {
        await reply.mutateAsync({ id: item.ref, reply: "coming" });
        markSeen(item.ref);
        finish(item, "The HR team knows you are coming.");
      } else if (kind === "accept-invitation" && item.ref) {
        const r = await accept.mutateAsync({ id: item.ref });
        finish(item, r.application_id ? "Accepted. Your application is in." : "Accepted.");
      } else if (kind === "apply" && item.ref) {
        await axiosPost("jobs/application", { job: item.ref }, true);
        finish(item, "Applied. Track it in My applications.");
        void queryClient.invalidateQueries({ queryKey: ["jobs"] });
        void queryClient.invalidateQueries({ queryKey: MY_APPLICATIONS_KEY });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not go through. Try again.");
    } finally {
      setBusyId(null);
    }
  };

  if (!enabled) return null;
  return (
    <>
      <Flashbar items={shown} onAction={(i) => void run(i)} onDetails={setOpen} onDismiss={dismiss} busyId={busyId} done={done} />
      <Sheet open={!!open} onOpenChange={(o) => { if (!o) setOpen(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
          {open && (
            <Details
              item={open}
              interview={list.find((i) => i._id === open.ref)}
              invitation={pendingInvites.find((i) => i._id === open.ref)}
              job={nudgeJobs.find((j) => j._id === open.ref)}
              phone={phone}
              profile={profile}
              onClose={() => setOpen(null)}
              onAction={async (body) => {
                try {
                  if (body.kind === "reply" && open.ref) {
                    await reply.mutateAsync({ id: open.ref, reply: body.reply, note: body.note });
                    markSeen(open.ref);
                    toast.success(body.reply === "coming" ? "The HR team knows you are coming." : body.reply === "other_time" ? "Sent. The HR team will contact you about a new time." : "Sent. The HR team knows you cannot come.");
                  } else if (body.kind === "accept" && open.ref) {
                    await accept.mutateAsync({ id: open.ref, availability: body.note });
                    toast.success("Invitation accepted.");
                  } else if (body.kind === "decline" && open.ref) {
                    await decline.mutateAsync({ id: open.ref, reason: body.note });
                    toast.success("Invitation declined.");
                  } else if (body.kind === "apply" && open.ref) {
                    await run(open);
                  } else if (body.kind === "phone") {
                    await axiosPatch("users/candidate/profile", { phone: body.note }, true);
                    await refetch();
                    toast.success("Phone number saved.");
                  }
                  setOpen(null);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "That did not go through. Try again.");
                }
              }}
              onGo={(to) => { setOpen(null); navigate(to); }}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
};

type DetailAction =
  | { kind: "reply"; reply: "coming" | "other_time" | "not_coming"; note?: string }
  | { kind: "accept" | "decline" | "apply" | "phone"; note?: string };

const Details = ({ item, interview, invitation, job, phone, profile, onAction, onGo, onClose }: {
  item: FlashItem;
  interview?: MyInterview;
  invitation?: MyInvitation;
  job?: { _id?: string; job_title: string; department?: unknown };
  phone: string;
  profile: { percent: number; missing: string[] } | null;
  onAction: (a: DetailAction) => Promise<void>;
  onGo: (to: string) => void;
  onClose: () => void;
}) => {
  const [text, setText] = useState("");
  const [asking, setAsking] = useState<null | "other_time" | "decline">(null);
  const [sending, setSending] = useState(false);
  const [wrong, setWrong] = useState(false);
  const send = async (a: DetailAction) => { setSending(true); try { await onAction(a); } finally { setSending(false); } };

  const head = (
    <SheetHeader className="px-6 pt-6">
      <SheetTitle className="font-display font-extrabold text-h4 tracking-display">{item.title}.</SheetTitle>
      <SheetDescription>{item.summary}</SheetDescription>
    </SheetHeader>
  );

  if (item.source === "phone-missing") {
    return (
      <div>
        {head}
        <form className="px-6 pb-6 space-y-3" noValidate onSubmit={(e) => {
          e.preventDefault();
          const n = fullPhone(text || phone);
          setWrong(!n);
          if (n) void send({ kind: "phone", note: `+${n}` });
        }}>
          <label htmlFor="flash-phone" className="block font-semibold">Phone number</label>
          <Input id="flash-phone" type="tel" autoComplete="tel" placeholder="0803 000 0001" defaultValue={phone}
            aria-invalid={wrong} aria-describedby={wrong ? "flash-phone-note" : undefined}
            onChange={(e) => { setText(e.target.value); setWrong(false); }} />
          {wrong && <p id="flash-phone-note" role="alert" className="text-sm text-destructive">{PHONE_HELP}</p>}
          <Button type="submit" disabled={sending} className="w-full">{sending ? "Saving" : "Save the number"}</Button>
        </form>
        {profile && profile.percent < 100 && (
          <div className="mx-6 mb-6 rounded-control bg-muted p-4 text-sm">
            <p className="font-semibold text-foreground">Your profile is {profile.percent}% done.</p>
            {profile.missing.length > 0 && <p className="mt-1 text-foreground-secondary">Also add your {profile.missing.join(", ")}.</p>}
            <Button variant="outline" className="mt-3 w-full" onClick={() => onGo("/dashboard/profile")}>Complete profile</Button>
          </div>
        )}
      </div>
    );
  }

  if (interview) {
    const i = interview;
    const linkReady = i.held === "link" && isWebLink(i.place);
    const open = i.status === "scheduled";
    return (
      <div>
        {head}
        <dl className="wv-flash-details px-6">
          <dt>When</dt><dd>{longWhen(i.starts_at)} · about {i.minutes} minutes</dd>
          {roleLine(i.job) && (<><dt>The job</dt><dd>{roleLine(i.job)}</dd></>)}
          {i.interviewer && (<><dt>You will meet</dt><dd>{i.interviewer}</dd></>)}
          <dt>{i.held === "address" ? "Where" : "How"}</dt>
          <dd>
            {i.held === "address" ? (
              <>
                {i.place}
                {i.place && (
                  <a className="mt-2 flex items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline" href={mapLink(i.place)} target="_blank" rel="noopener noreferrer">
                    <Icon name="location" className="w-4 h-4" /> See it on the map<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )}
              </>
            ) : linkReady ? (
              <a className="font-semibold text-primary underline-offset-4 hover:underline break-all" href={i.place} target="_blank" rel="noopener noreferrer">Open the interview link</a>
            ) : "Online. The link will be sent to your email and shown here."}
          </dd>
          {i.extra && (<><dt>What to bring and know</dt><dd>{i.extra}</dd></>)}
          {i.call_number && (
            <>
              <dt>Questions</dt>
              <dd><a className="font-semibold text-primary" href={`tel:${i.call_number.replace(/[^\d+]/g, "")}`}>Call {i.call_number}</a></dd>
            </>
          )}
          <dt>Your answer</dt><dd>{i.status === "cancelled" ? "This interview is cancelled. You do not need to do anything." : REPLY_WORDS[i.reply]}</dd>
        </dl>
        {open && (
          <div className="px-6 pb-6 space-y-3">
            {asking === "other_time" ? (
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void send({ kind: "reply", reply: "other_time", note: text.trim() }); }}>
                <label htmlFor="flash-when" className="block font-semibold">When can you come?</label>
                <Textarea id="flash-when" autoFocus rows={2} placeholder="Any day after 2 in the afternoon" value={text} onChange={(e) => setText(e.target.value)} />
                <Button type="submit" className="w-full" disabled={!text.trim() || sending}>{sending ? "Sending" : "Send to the HR team"}</Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => setAsking(null)}>Go back</Button>
              </form>
            ) : (
              <>
                {i.reply !== "coming" && <Button className="w-full" disabled={sending} onClick={() => void send({ kind: "reply", reply: "coming" })}>{sending ? "Sending" : "I will be there"}</Button>}
                {i.reply !== "other_time" && <Button variant="outline" className="w-full" onClick={() => { setText(""); setAsking("other_time"); }}>Ask for another time</Button>}
                {i.reply !== "not_coming" && <Button variant="ghost" className="w-full" disabled={sending} onClick={() => void send({ kind: "reply", reply: "not_coming" })}>I cannot come</Button>}
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  if (invitation) {
    const inv = invitation;
    return (
      <div>
        {head}
        <dl className="wv-flash-details px-6">
          {inv.job && (<><dt>The job</dt><dd>{inv.job.job_title}{inv.job.department_name ? ` · ${inv.job.department_name}` : ""}</dd></>)}
          {inv.from && (<><dt>From</dt><dd>{inv.from}</dd></>)}
          {inv.message && (<><dt>Their message</dt><dd>{inv.message}</dd></>)}
          <dt>Answer by</dt><dd>{dayOnly(inv.expires_at)}</dd>
        </dl>
        <div className="px-6 pb-6 space-y-3">
          {asking === "decline" ? (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void send({ kind: "decline", note: text.trim() }); }}>
              <label htmlFor="flash-reason" className="block font-semibold">Why not? (optional)</label>
              <Textarea id="flash-reason" autoFocus rows={2} value={text} onChange={(e) => setText(e.target.value)} />
              <Button type="submit" variant="outline" className="w-full" disabled={sending}>{sending ? "Sending" : "Decline the invitation"}</Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => setAsking(null)}>Go back</Button>
            </form>
          ) : (
            <>
              {inv.type === "interview" && (
                <>
                  <label htmlFor="flash-availability" className="block font-semibold">When are you free? (optional)</label>
                  <Textarea id="flash-availability" rows={2} placeholder="Weekday mornings" value={text} onChange={(e) => setText(e.target.value)} />
                </>
              )}
              <Button className="w-full" disabled={sending} onClick={() => void send({ kind: "accept", note: text.trim() || undefined })}>
                {sending ? "Sending" : inv.type === "interview" ? "Accept" : "Accept and apply"}
              </Button>
              <Button variant="outline" className="w-full" onClick={() => { setText(""); setAsking("decline"); }}>Decline</Button>
              <Button variant="ghost" className="w-full" onClick={() => onGo(`/dashboard/invitations/${inv._id}`)}>Open in Invitations</Button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (job?._id) {
    return (
      <div>
        {head}
        <p className="px-6 text-foreground-secondary">Passing the test is not an application. Apply to be considered for {job.job_title}.</p>
        <div className="px-6 py-6 space-y-3">
          <Button className="w-full" disabled={sending} onClick={() => void send({ kind: "apply" })}>{sending ? "Applying" : "Apply now"}</Button>
          <Button variant="outline" className="w-full" onClick={() => onGo(`/jobs/${job._id}`)}>View the job</Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {head}
      <div className="px-6 pb-6"><Button variant="outline" className="w-full" onClick={onClose}>Close</Button></div>
    </div>
  );
};
