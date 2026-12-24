// Spec 7 S6: the candidate's notification stack (a sticky flashbar, like the AWS console's).
// Pure rules only, so they can be tested without a browser: which source becomes which kind of
// notification, the order, what may be dismissed, and what changed since the last visit.
// Tested in tests/flashbar.test.ts; drawn by components/candidate/Flashbar.tsx.

export type FlashType = "info" | "success" | "warning" | "error";

/** Where a notification comes from. Each source maps to one kind (see `kindOf`). */
export type FlashSource =
  | "interview-invite" // an interview the candidate has not answered
  | "interview-coming" // they said they will come
  | "interview-other-time" // they asked for another time
  | "interview-moved" // moved, or the place or how it is held changed, since the last visit
  | "interview-link" // the link was added since the last visit
  | "interview-cancelled"
  | "job-invitation" // spec 6 invitations/me, pending
  | "apply-nudge" // spec 5: certified for an open job, not applied
  | "phone-missing" // no whole number on record (also carries the profile percentage)
  | "profile-incomplete"; // spec 4's profile facts, when the phone is fine

export type FlashActionKind = "reply-coming" | "open-link" | "open-map" | "accept-invitation" | "apply" | "add-phone" | "open-profile";

export interface FlashAction {
  kind: FlashActionKind;
  label: string;
  /** For links: where it goes (opened in a new tab). */
  href?: string;
}

export interface FlashItem {
  /** Stable for this version of the notification, so a dismissal never hides a later change. */
  id: string;
  source: FlashSource;
  type: FlashType;
  title: string;
  summary: string;
  /** For newest-first ordering (ms since epoch). */
  at: number;
  dismissible: boolean;
  /** The one inline action beside "View details". */
  primary?: FlashAction;
  /** The record behind it (interview, invitation or job id). */
  ref?: string;
}

const KINDS: Record<FlashSource, { type: FlashType; dismissible: boolean }> = {
  "interview-invite": { type: "info", dismissible: false },
  "interview-coming": { type: "success", dismissible: true },
  "interview-other-time": { type: "info", dismissible: true },
  "interview-moved": { type: "warning", dismissible: true },
  "interview-link": { type: "info", dismissible: true },
  "interview-cancelled": { type: "error", dismissible: true },
  "job-invitation": { type: "info", dismissible: false },
  "apply-nudge": { type: "info", dismissible: true },
  "phone-missing": { type: "warning", dismissible: false },
  "profile-incomplete": { type: "info", dismissible: true },
};

/** The colour and dismiss rule for a source. Unanswered asks cannot be dismissed, only collapsed. */
export const kindOf = (source: FlashSource) => KINDS[source];

/** role="alert" interrupts a screen reader, so only warnings and errors use it. */
export const roleFor = (type: FlashType): "alert" | "status" => (type === "warning" || type === "error" ? "alert" : "status");

/* ------------------------------ the sources ------------------------------ */

export interface InterviewLike {
  _id: string;
  job?: { job_title: string; employer_name?: string } | null;
  starts_at: string;
  minutes: number;
  held: "link" | "address";
  place: string;
  interviewer?: string;
  reply: "waiting" | "coming" | "other_time" | "not_coming";
  status: "scheduled" | "done" | "missed" | "cancelled";
  created_at?: string | null;
  updated_at?: string | null;
}

/** What the candidate last saw of an interview, to tell what changed since. */
export interface InterviewSnapshot {
  starts_at: string;
  held: string;
  place: string;
  status: string;
}

export const snapshotOf = (i: InterviewLike): InterviewSnapshot => ({
  starts_at: new Date(i.starts_at).toISOString(),
  held: i.held,
  place: i.place ?? "",
  status: i.status,
});

export const isWebLink = (place?: string) => !!place && /^https?:\/\//i.test(place.trim());

export const mapLink = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim().replace(/\s+/g, " "))}`;

/** "Thu 24 Dec, 10:00" in the candidate's own time zone. */
export const shortWhen = (iso: string, locale = "en-GB") => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
  const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
};

export const roleLine = (job?: { job_title: string; employer_name?: string } | null) =>
  job ? [job.job_title, job.employer_name].filter(Boolean).join(" at ") : "";

const join = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" · ");

const time = (value?: string | null, fallback = 0) => {
  const t = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(t) ? fallback : t;
};

/** Still to come (or cancelled but its time not yet passed). Done and missed ones are history. */
export const isUpcoming = (i: InterviewLike, now = Date.now()) =>
  (i.status === "scheduled" || i.status === "cancelled") && time(i.starts_at) + (i.minutes || 0) * 60_000 > now;

/**
 * What changed since the candidate last saw this interview. A new interview has no snapshot and
 * so no change; it is an invitation.
 */
export const changeOf = (i: InterviewLike, seen?: InterviewSnapshot): "moved" | "link" | "cancelled" | null => {
  if (!seen) return null;
  const now = snapshotOf(i);
  if (now.status === "cancelled" && seen.status !== "cancelled") return "cancelled";
  if (now.starts_at !== seen.starts_at || now.held !== seen.held) return "moved";
  if (now.place !== seen.place) {
    if (now.held === "link" && isWebLink(now.place) && !isWebLink(seen.place)) return "link";
    return "moved";
  }
  return null;
};

/** One notification per upcoming interview. */
export function interviewItem(i: InterviewLike, seen?: InterviewSnapshot, now = Date.now()): FlashItem | null {
  if (!isUpcoming(i, now)) return null;
  const role = roleLine(i.job);
  const when = shortWhen(i.starts_at);
  const at = time(i.updated_at, time(i.created_at, time(i.starts_at)));
  const change = changeOf(i, seen);
  const linkReady = i.held === "link" && isWebLink(i.place);
  const goAction: FlashAction | undefined = linkReady
    ? { kind: "open-link", label: "Open the link", href: i.place.trim() }
    : i.held === "address" && i.place.trim()
      ? { kind: "open-map", label: "See the map", href: mapLink(i.place) }
      : undefined;
  const version = `${snapshotOf(i).starts_at}|${i.held}|${i.place}|${i.status}|${i.reply}`;
  const make = (source: FlashSource, title: string, summary: string, primary?: FlashAction): FlashItem => ({
    id: `interview:${i._id}:${source}:${hash(version)}`,
    source,
    ...kindOf(source),
    title,
    summary,
    at,
    primary,
    ref: i._id,
  });

  if (i.status === "cancelled") return make("interview-cancelled", "Interview cancelled", join(when, role, "You do not need to do anything"));
  if (i.reply === "not_coming") return null;
  if (change === "moved") {
    // The HR team moved it; the server asks the candidate again (reply back to waiting).
    const ask = i.reply === "waiting" ? { kind: "reply-coming" as const, label: "I will be there" } : goAction;
    return { ...make("interview-moved", "Interview moved", join(`Now ${when}`, role)), primary: ask, dismissible: i.reply !== "waiting" };
  }
  if (change === "link" && i.reply !== "waiting") return make("interview-link", "Interview link added", join(when, role), goAction);
  if (i.reply === "waiting") {
    return make("interview-invite", "Interview invitation", join(when, role), { kind: "reply-coming", label: "I will be there" });
  }
  if (i.reply === "other_time") return make("interview-other-time", "You asked for another time", join(when, role, "The HR team will contact you"));
  return make("interview-coming", "You are coming", join(when, role), goAction);
}

export interface InvitationLike {
  _id: string;
  type: "apply" | "interview";
  status: string;
  createdAt: string;
  expires_at?: string;
  from?: string;
  job: { _id: string; job_title: string; department_name?: string | null; is_open?: boolean } | null;
}

export function invitationItem(inv: InvitationLike): FlashItem | null {
  if (inv.status !== "pending" || !inv.job) return null;
  const source: FlashSource = "job-invitation";
  return {
    id: `invitation:${inv._id}`,
    source,
    ...kindOf(source),
    title: inv.type === "interview" ? "Invited to interview" : "Invited to apply",
    summary: join(inv.job.job_title, inv.from && `From ${inv.from}`),
    at: time(inv.createdAt),
    primary: { kind: "accept-invitation", label: inv.type === "interview" ? "Accept" : "Accept and apply" },
    ref: inv._id,
  };
}

export interface NudgeJobLike {
  _id?: string;
  job_title: string;
  createdAt?: string | Date;
  department?: unknown;
}

export function applyNudgeItem(job: NudgeJobLike): FlashItem | null {
  if (!job._id) return null;
  const source: FlashSource = "apply-nudge";
  const dept = (job.department as { department_name?: string } | undefined)?.department_name;
  return {
    id: `apply:${job._id}`,
    source,
    ...kindOf(source),
    title: "You can apply",
    summary: join(job.job_title, dept && `You passed the ${dept} test`),
    at: time(job.createdAt ? String(job.createdAt) : null),
    primary: { kind: "apply", label: "Apply now" },
    ref: job._id,
  };
}

/** How complete the profile is (spec 4's checks), for the phone ask and the profile nudge. */
export interface ProfileProgress {
  /** Whole percent, 0 to 100. */
  percent: number;
  /** What is still missing, in words ("location", "years of experience"). Excludes the phone. */
  missing: string[];
}

const listWords = (words: string[]) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

/**
 * The one ask about the candidate's own details. With no whole phone number it is the amber phone
 * item (which also says how complete the profile is), never a second item asking for the same thing.
 */
export function phoneItem(hasNumber: boolean, partial: boolean, profile?: ProfileProgress): FlashItem | null {
  if (hasNumber) return null;
  const source: FlashSource = "phone-missing";
  const base = partial ? "The number we have is not whole, so the HR team cannot reach you" : "The HR team calls or messages you about interviews";
  return {
    id: "phone",
    source,
    ...kindOf(source),
    title: partial ? "Check your phone number" : "Add your phone number",
    summary: profile && profile.percent < 100 ? `${base} · Profile ${profile.percent}% done` : base,
    // Kept last: it is a standing ask, not news.
    at: 0,
    primary: { kind: "add-phone", label: partial ? "Fix it" : "Add it" },
  };
}

/** Spec 4's "Complete your profile", as a notification. Only when the phone is fine (else the phone item says it). */
export function profileItem(profile: ProfileProgress | null | undefined): FlashItem | null {
  if (!profile || profile.percent >= 100 || !profile.missing.length) return null;
  const source: FlashSource = "profile-incomplete";
  return {
    // Keyed to what is missing, so a dismissal does not hide it when something else goes missing later.
    id: `profile:${hash(profile.missing.join("|"))}`,
    source,
    ...kindOf(source),
    title: "Complete your profile",
    summary: `${profile.percent}% done · Add your ${listWords(profile.missing)}`,
    at: 0,
    primary: { kind: "open-profile", label: "Complete profile" },
  };
}

/** The candidate's own asks: one phone item, or else the profile nudge. */
export function selfItems(hasNumber: boolean, partial: boolean, profile?: ProfileProgress | null): FlashItem[] {
  const phone = phoneItem(hasNumber, partial, profile ?? undefined);
  if (phone) return [phone];
  const nudge = profileItem(profile);
  return nudge ? [nudge] : [];
}

/* ---------------------------- the stack itself ---------------------------- */

/** Newest first; dismissed ones out; one per id. */
export function arrange(items: (FlashItem | null | undefined)[], dismissed: ReadonlySet<string>): FlashItem[] {
  const seen = new Set<string>();
  return items
    .filter((i): i is FlashItem => !!i)
    .filter((i) => !(i.dismissible && dismissed.has(i.id)))
    .filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)))
    .sort((a, b) => b.at - a.at);
}

/** "3 notifications" and the count of each kind, for the collapsed stack. */
export function stackSummary(items: FlashItem[]) {
  const counts: Record<FlashType, number> = { error: 0, warning: 0, info: 0, success: 0 };
  items.forEach((i) => { counts[i.type] += 1; });
  return {
    label: `${items.length} notification${items.length === 1 ? "" : "s"}`,
    counts: (["error", "warning", "info", "success"] as FlashType[]).filter((t) => counts[t] > 0).map((t) => ({ type: t, count: counts[t] })),
  };
}

export const TYPE_NAMES: Record<FlashType, [string, string]> = {
  error: ["cancellation", "cancellations"],
  warning: ["warning", "warnings"],
  info: ["new", "new"],
  success: ["confirmed", "confirmed"],
};

/* --------------------------- remembered per user --------------------------- */

const dismissKey = (userId: string) => `workervet.flashbar.dismissed.${userId}`;
const seenKey = (userId: string) => `workervet.flashbar.seen.${userId}`;

type Store = Pick<Storage, "getItem" | "setItem">;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

const readJson = <T>(key: string, fallback: T, s = store()): T => {
  try {
    const raw = s?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (key: string, value: unknown, s = store()) => {
  try {
    s?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable (private window, blocked): the choice lasts for this page view.
  }
};

export const readDismissed = (userId: string, s?: Store | null) => new Set(readJson<string[]>(dismissKey(userId), [], s ?? store()));
export const saveDismissed = (userId: string, ids: ReadonlySet<string>, s?: Store | null) =>
  writeJson(dismissKey(userId), [...ids].slice(-200), s ?? store());

export const readSeen = (userId: string, s?: Store | null) =>
  readJson<Record<string, InterviewSnapshot>>(seenKey(userId), {}, s ?? store());
export const saveSeen = (userId: string, seen: Record<string, InterviewSnapshot>, s?: Store | null) =>
  writeJson(seenKey(userId), seen, s ?? store());

/** Interviews never seen before are recorded as they are now, so only later changes show as changes. */
export function withNewBaselines(interviews: InterviewLike[], seen: Record<string, InterviewSnapshot>) {
  let changed = false;
  const next = { ...seen };
  interviews.forEach((i) => {
    if (!next[i._id]) { next[i._id] = snapshotOf(i); changed = true; }
  });
  return changed ? next : seen;
}

/** A short stable hash for ids (FNV-1a). */
export function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}
