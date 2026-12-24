import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { ArrowRight, CheckCircle2, Clock, Loader2, Mail, UserPlus, XCircle } from "../brand/icons";
import { Clock as CalendarCheck } from "../brand/icons";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";
import { useAuth } from "../../context/AuthContext";
import { MyInvitation, useAcceptInvitation, useDeclineInvitation, useMyInvitations } from "../../hooks/useInvitations";
import { MY_APPLICATIONS_PATH } from "./MyApplications";

export const INVITATIONS_PATH = "/dashboard/invitations";

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

const STATUS_TEXT: Record<MyInvitation["status"], string> = {
  pending: "Waiting for your answer",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
};

/**
 * One invitation from the hiring team. Accept creates the application (an interview invite asks
 * for availability first); Decline records the answer. Nothing happens until the candidate answers.
 */
export const InvitationCard = ({ invitation, highlighted }: { invitation: MyInvitation; highlighted?: boolean }) => {
  const navigate = useNavigate();
  const accept = useAcceptInvitation();
  const decline = useDeclineInvitation();
  const [mode, setMode] = useState<"idle" | "accepting" | "declining">("idle");
  const [availability, setAvailability] = useState("");
  const [reason, setReason] = useState("");
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (highlighted) ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlighted]);

  const isInterview = invitation.type === "interview";
  const pending = invitation.status === "pending";
  const jobTitle = invitation.job?.job_title ?? "a role";
  const busy = accept.isPending || decline.isPending;

  const doAccept = async () => {
    if (isInterview && !availability.trim()) {
      toast.error("Tell the hiring team when you're available for an interview.");
      return;
    }
    try {
      await accept.mutateAsync({ id: invitation._id, availability: availability.trim() });
      toast.success(
        isInterview
          ? `Accepted. Your application for ${jobTitle} is at the interview stage.`
          : `Accepted. You've applied for ${jobTitle}.`,
      );
      setMode("idle");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not accept the invitation");
    }
  };

  const doDecline = async () => {
    try {
      await decline.mutateAsync({ id: invitation._id, reason: reason.trim() });
      toast.info(`Declined the invitation for ${jobTitle}.`);
      setMode("idle");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not decline the invitation");
    }
  };

  return (
    <article
      ref={ref}
      id={`invitation-${invitation._id}`}
      aria-label={`Invitation: ${jobTitle}`}
      className={cn(
        "rounded-card border bg-card p-4 sm:p-5 space-y-3 scroll-mt-40",
        pending ? (isInterview ? "border-border" : "border-border") : "border-border",
        highlighted && "ring-2 ring-ring",
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div
          className={cn(
            "hidden sm:flex w-10 h-10 shrink-0 rounded-lg items-center justify-center",
            isInterview ? "bg-accent text-primary" : "bg-accent text-(--wv-status-passed)",
          )}
        >
          {isInterview ? <CalendarCheck className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className={cn("text-xs font-semibold uppercase tracking-wide", isInterview ? "text-primary" : "text-(--wv-status-passed)")}>
            {isInterview ? "Invitation to interview" : "Invitation to apply"}
          </p>
          <h3 className="text-lg font-semibold text-foreground leading-snug">{jobTitle}</h3>
          <p className="text-sm text-muted-foreground">
            {[invitation.job?.department_name, `From ${invitation.from.toLowerCase()}`, `Sent ${formatDate(invitation.createdAt)}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <span
          className={cn(
            "self-start inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
            pending && "bg-card text-(--wv-status-waiting) border-border",
            invitation.status === "accepted" && "bg-accent text-(--wv-status-passed) border-border",
            invitation.status === "declined" && "bg-muted text-foreground-secondary border-border",
            invitation.status === "expired" && "bg-muted text-muted-foreground border-border",
          )}
        >
          {pending ? <Clock className="w-3 h-3" /> : invitation.status === "accepted" ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
          {STATUS_TEXT[invitation.status]}
        </span>
      </div>

      <p className="text-sm text-foreground-secondary">
        You passed the <strong>{invitation.job?.department_name ?? "department"}</strong> test and the hiring team thinks you
        {isInterview ? " are a strong fit. They'd like to interview you." : " might be a good fit. They'd like you to apply."}
      </p>

      {invitation.message && (
        <blockquote className="rounded-lg bg-muted border border-border px-4 py-3 text-sm text-foreground-secondary whitespace-pre-line">
          {invitation.message}
        </blockquote>
      )}

      {pending && !invitation.job?.is_open && (
        <p className="text-sm text-(--wv-status-waiting)">This role has closed, so the invitation can't be accepted.</p>
      )}

      {pending && mode === "accepting" && isInterview && (
        <label className="block text-sm">
          <span className="font-medium text-foreground-secondary">When are you available for an interview?</span>
          <textarea
            autoFocus
            className="mt-1 min-h-20 w-full rounded-md border border-border p-2 text-sm"
            placeholder="e.g. Weekdays after 2pm, or any time on Monday and Tuesday"
            maxLength={500}
            value={availability}
            onChange={e => setAvailability(e.target.value)}
          />
        </label>
      )}

      {pending && mode === "declining" && (
        <label className="block text-sm">
          <span className="font-medium text-foreground-secondary">Reason <span className="font-normal text-muted-foreground">(optional, shared with the hiring team)</span></span>
          <textarea
            autoFocus
            className="mt-1 min-h-16 w-full rounded-md border border-border p-2 text-sm"
            maxLength={500}
            value={reason}
            onChange={e => setReason(e.target.value)}
          />
        </label>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:justify-between">
        <p className="text-xs text-muted-foreground">
          {pending
            ? `Open until ${formatDate(invitation.expires_at)}. Nothing is submitted until you accept.`
            : invitation.status === "accepted"
              ? `You accepted on ${formatDate(invitation.responded_at)}.`
              : invitation.status === "declined"
                ? `You declined on ${formatDate(invitation.responded_at)}.`
                : `This invitation expired on ${formatDate(invitation.expires_at)}.`}
        </p>
        <div className="flex flex-wrap gap-2">
          {pending && invitation.job?.is_open && mode === "idle" && (
            <>
              <Button variant="outline" size="sm" onClick={() => setMode("declining")} disabled={busy}>
                Decline
              </Button>
              <Button size="sm" onClick={() => (isInterview ? setMode("accepting") : doAccept())} disabled={busy}>
                {accept.isPending ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
                {isInterview ? "Accept interview" : "Accept and apply"}
              </Button>
            </>
          )}
          {pending && mode === "accepting" && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setMode("idle")} disabled={busy}>Cancel</Button>
              <Button size="sm" onClick={doAccept} disabled={busy}>
                {accept.isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />} Confirm and accept
              </Button>
            </>
          )}
          {pending && mode === "declining" && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setMode("idle")} disabled={busy}>Cancel</Button>
              <Button variant="destructive" size="sm" onClick={doDecline} disabled={busy}>
                {decline.isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />} Decline invitation
              </Button>
            </>
          )}
          {invitation.status === "accepted" && (
            <Button variant="outline" size="sm" onClick={() => navigate(MY_APPLICATIONS_PATH)}>
              Track it in My applications <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          )}
          {invitation.job?.is_open && !pending && (
            <Button variant="ghost" size="sm" onClick={() => navigate(`/jobs/${invitation.job!._id}`)}>View role</Button>
          )}
        </div>
      </div>
    </article>
  );
};

/** Pending invitations, for the top of the dashboard. Renders nothing when there are none. */
export const PendingInvitations = ({ enabled }: { enabled: boolean }) => {
  const navigate = useNavigate();
  const { data } = useMyInvitations(enabled);
  const pending = (data?.data ?? []).filter(i => i.status === "pending");
  if (!enabled || pending.length === 0) return null;
  return (
    <section aria-labelledby="pending-invitations-heading" className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 id="pending-invitations-heading" className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" /> Invitations
          </h2>
          <p className="text-sm text-muted-foreground">The hiring team invited you. Accept or decline below.</p>
        </div>
        <button type="button" className="text-sm font-medium text-primary hover:underline whitespace-nowrap" onClick={() => navigate(INVITATIONS_PATH)}>
          All invitations
        </button>
      </div>
      <div className="space-y-3">
        {pending.map(inv => <InvitationCard key={inv._id} invitation={inv} />)}
      </div>
    </section>
  );
};

/** /dashboard/invitations[/:invitationId]: every invitation, the linked one highlighted (email deep link). */
export const InvitationsPage = () => {
  const { invitationId } = useParams();
  const { user, loading, isRefetching } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const signedIn = !!user?._id;
  const { data, isLoading, isError } = useMyInvitations(signedIn);

  // From the email while signed out: log in, then come straight back here. Right after login the
  // session check is still re-running, so wait for it before deciding the candidate is signed out.
  useEffect(() => {
    if (!loading && !isRefetching && !signedIn) navigate("/login", { replace: true, state: { returnTo: location.pathname } });
  }, [loading, isRefetching, signedIn, navigate, location.pathname]);

  const invitations = data?.data ?? [];
  const linkedMissing = !!invitationId && !isLoading && !!data && !invitations.some(i => i._id === invitationId);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Invitations</h1>
        <p className="text-muted-foreground">Roles the hiring team invited you to after you passed a test.</p>
      </div>

      {linkedMissing && (
        <p className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-(--wv-status-waiting)">
          We couldn't find that invitation for this account. It may have been withdrawn, or it was sent to a different email address.
        </p>
      )}

      {!signedIn || isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading your invitations…
        </div>
      ) : isError ? (
        <p className="text-sm text-destructive py-6">We couldn't load your invitations. Refresh the page to try again.</p>
      ) : invitations.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-card border border-dashed border-border">
          <Mail className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-foreground-secondary font-medium">No invitations yet.</p>
          <p className="text-sm text-muted-foreground mb-4">When the hiring team invites you to a role, it shows up here and in your email.</p>
          <Button variant="outline" onClick={() => navigate("/dashboard/jobs")}>
            Browse the job board <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {invitations.map(inv => (
            <InvitationCard key={inv._id} invitation={inv} highlighted={inv._id === invitationId} />
          ))}
        </div>
      )}
    </div>
  );
};
