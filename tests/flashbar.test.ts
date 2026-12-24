// Spec 7 S6: the flashbar's rules (type mapping, order, dismiss rules, changes since the last visit).
import { describe, expect, it } from "vitest";
import {
  applyNudgeItem, arrange, changeOf, interviewItem, invitationItem, kindOf, phoneItem, profileItem, readDismissed, readSeen, selfItems,
  roleFor, saveDismissed, saveSeen, snapshotOf, stackSummary, withNewBaselines, type InterviewLike,
} from "../src/app/lib/flashbar";

const NOW = new Date("2026-12-24T09:00:00Z").getTime();
const interview = (over: Partial<InterviewLike> = {}): InterviewLike => ({
  _id: "i1",
  job: { job_title: "Care assistant", employer_name: "Sample Care Home" },
  starts_at: "2026-12-28T10:00:00Z",
  minutes: 30,
  held: "address",
  place: "12 Allen Avenue, Ikeja",
  interviewer: "Mrs Bello",
  reply: "waiting",
  status: "scheduled",
  updated_at: "2026-12-23T08:00:00Z",
  ...over,
});

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe("type mapping", () => {
  it("gives each source one colour, as the spec says", () => {
    expect(kindOf("interview-invite").type).toBe("info");
    expect(kindOf("job-invitation").type).toBe("info");
    expect(kindOf("interview-coming").type).toBe("success");
    expect(kindOf("interview-moved").type).toBe("warning");
    expect(kindOf("phone-missing").type).toBe("warning");
    expect(kindOf("interview-cancelled").type).toBe("error");
  });

  it("announces warnings and errors as alerts, the rest as status", () => {
    expect(roleFor("warning")).toBe("alert");
    expect(roleFor("error")).toBe("alert");
    expect(roleFor("info")).toBe("status");
    expect(roleFor("success")).toBe("status");
  });

  it("an unanswered interview is an invitation with 'I will be there'", () => {
    const item = interviewItem(interview(), undefined, NOW)!;
    expect(item).toMatchObject({ source: "interview-invite", type: "info", title: "Interview invitation", dismissible: false });
    expect(item.primary).toEqual({ kind: "reply-coming", label: "I will be there" });
    expect(item.summary).toContain("Care assistant at Sample Care Home");
  });

  it("'You are coming' is success, with the map for an in-person interview", () => {
    const item = interviewItem(interview({ reply: "coming" }), snapshotOf(interview({ reply: "coming" })), NOW)!;
    expect(item).toMatchObject({ source: "interview-coming", type: "success", dismissible: true });
    expect(item.primary?.kind).toBe("open-map");
    expect(item.primary?.href).toContain("google.com/maps/search");
  });

  it("an online interview offers its link only once it is a web address", () => {
    const waitingLink = interviewItem(interview({ held: "link", place: "", reply: "coming" }), undefined, NOW)!;
    expect(waitingLink.primary).toBeUndefined();
    const ready = interviewItem(interview({ held: "link", place: "https://meet.example.com/x", reply: "coming" }), undefined, NOW)!;
    expect(ready.primary).toMatchObject({ kind: "open-link", href: "https://meet.example.com/x" });
  });

  it("a cancelled interview is red and can be dismissed; past and done ones are not shown", () => {
    expect(interviewItem(interview({ status: "cancelled" }), undefined, NOW)).toMatchObject({ type: "error", dismissible: true });
    expect(interviewItem(interview({ starts_at: "2026-12-20T10:00:00Z" }), undefined, NOW)).toBeNull();
    expect(interviewItem(interview({ status: "done" }), undefined, NOW)).toBeNull();
    expect(interviewItem(interview({ reply: "not_coming" }), undefined, NOW)).toBeNull();
  });

  it("job invitations, the apply nudge and the phone ask", () => {
    const inv = invitationItem({ _id: "v1", type: "apply", status: "pending", createdAt: "2026-12-22T00:00:00Z", from: "E2E Admin", job: { _id: "j1", job_title: "Cleaner" } })!;
    expect(inv).toMatchObject({ type: "info", dismissible: false, title: "Invited to apply", primary: { kind: "accept-invitation" } });
    expect(invitationItem({ _id: "v2", type: "apply", status: "accepted", createdAt: "", job: { _id: "j1", job_title: "Cleaner" } })).toBeNull();
    const nudge = applyNudgeItem({ _id: "j2", job_title: "Driver", department: { department_name: "Logistics" } })!;
    expect(nudge).toMatchObject({ type: "info", dismissible: true, primary: { kind: "apply", label: "Apply now" } });
    expect(nudge.summary).toContain("You passed the Logistics test");
    expect(phoneItem(true, true)).toBeNull();
    expect(phoneItem(false, false)).toMatchObject({ type: "warning", dismissible: false, title: "Add your phone number" });
    expect(phoneItem(false, true)?.title).toBe("Check your phone number");
  });
});

describe("changes since the last visit", () => {
  it("a new interview has no change; moving it makes it amber", () => {
    const first = interview({ reply: "coming" });
    expect(changeOf(first, undefined)).toBeNull();
    const moved = interview({ reply: "coming", starts_at: "2026-12-29T14:00:00Z" });
    expect(changeOf(moved, snapshotOf(first))).toBe("moved");
    const item = interviewItem(moved, snapshotOf(first), NOW)!;
    expect(item).toMatchObject({ source: "interview-moved", type: "warning", title: "Interview moved", dismissible: true });
  });

  it("a move that asks for a new answer cannot be dismissed and offers 'I will be there'", () => {
    const seen = snapshotOf(interview({ reply: "coming" }));
    const item = interviewItem(interview({ reply: "waiting", held: "link", place: "" }), seen, NOW)!;
    expect(item).toMatchObject({ source: "interview-moved", dismissible: false, primary: { kind: "reply-coming" } });
  });

  it("a link added to an online interview is its own notice", () => {
    const before = interview({ held: "link", place: "", reply: "coming" });
    const after = interview({ held: "link", place: "https://meet.example.com/x", reply: "coming" });
    expect(changeOf(after, snapshotOf(before))).toBe("link");
    expect(interviewItem(after, snapshotOf(before), NOW)).toMatchObject({ source: "interview-link", title: "Interview link added" });
  });

  it("first sight records a baseline; later sights keep it", () => {
    const seen = withNewBaselines([interview()], {});
    expect(seen.i1).toEqual(snapshotOf(interview()));
    expect(withNewBaselines([interview({ starts_at: "2027-01-02T10:00:00Z" })], seen)).toBe(seen);
  });
});

describe("stacking and dismissals", () => {
  const items = [
    applyNudgeItem({ _id: "j2", job_title: "Driver", createdAt: "2026-12-01T00:00:00Z" }),
    interviewItem(interview(), undefined, NOW),
    phoneItem(false, false),
    interviewItem(interview({ _id: "i2", reply: "coming", updated_at: "2026-12-24T07:00:00Z" }), undefined, NOW),
  ];

  it("orders newest first, with the standing phone ask last", () => {
    expect(arrange(items, new Set()).map((i) => i.source)).toEqual(["interview-coming", "interview-invite", "apply-nudge", "phone-missing"]);
  });

  it("drops dismissed items, but never ones that wait for an answer", () => {
    const all = arrange(items, new Set());
    const dismissed = new Set(all.map((i) => i.id));
    expect(arrange(items, dismissed).map((i) => i.source)).toEqual(["interview-invite", "phone-missing"]);
  });

  it("a dismissal keyed to one version does not hide a later change", () => {
    const coming = interviewItem(interview({ reply: "coming" }), undefined, NOW)!;
    const movedLater = interviewItem(interview({ reply: "coming", starts_at: "2026-12-30T10:00:00Z" }), snapshotOf(interview({ reply: "coming" })), NOW)!;
    expect(movedLater.id).not.toBe(coming.id);
    expect(arrange([movedLater], new Set([coming.id]))).toHaveLength(1);
  });

  it("counts each kind for the folded stack", () => {
    expect(stackSummary(arrange(items, new Set()))).toEqual({
      label: "4 notifications",
      counts: [{ type: "warning", count: 1 }, { type: "info", count: 2 }, { type: "success", count: 1 }],
    });
  });

  it("remembers dismissals and snapshots per candidate", () => {
    const store = memory();
    saveDismissed("ada", new Set(["apply:j2"]), store);
    expect([...readDismissed("ada", store)]).toEqual(["apply:j2"]);
    expect([...readDismissed("bola", store)]).toEqual([]);
    saveSeen("ada", { i1: snapshotOf(interview()) }, store);
    expect(readSeen("ada", store).i1.place).toBe("12 Allen Avenue, Ikeja");
  });

  it("survives storage that throws", () => {
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(() => saveDismissed("ada", new Set(["x"]), broken)).not.toThrow();
    expect(readDismissed("ada", broken).size).toBe(0);
  });
});

describe("the candidate's own details: one ask, never two", () => {
  const half = { percent: 40, missing: ["location", "years of experience", "availability"] };

  it("an incomplete profile is one dismissible info line with 'Complete profile'", () => {
    const item = profileItem(half)!;
    expect(item).toMatchObject({ source: "profile-incomplete", type: "info", dismissible: true, title: "Complete your profile" });
    expect(item.summary).toBe("40% done · Add your location, years of experience and availability");
    expect(item.primary).toEqual({ kind: "open-profile", label: "Complete profile" });
    expect(profileItem({ percent: 100, missing: [] })).toBeNull();
  });

  it("with no phone, only the amber phone item shows, carrying the profile percentage", () => {
    const items = selfItems(false, false, { percent: 20, missing: ["location"] });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ source: "phone-missing", type: "warning", dismissible: false });
    expect(items[0].summary).toContain("Profile 20% done");
  });

  it("with a whole phone, the profile nudge shows instead; with everything filled, nothing", () => {
    expect(selfItems(true, true, half).map((i) => i.source)).toEqual(["profile-incomplete"]);
    expect(selfItems(true, true, { percent: 100, missing: [] })).toEqual([]);
    expect(phoneItem(false, false, { percent: 100, missing: [] })?.summary).not.toContain("Profile");
  });

  it("a dismissed nudge comes back when something else goes missing", () => {
    const a = profileItem(half)!;
    const b = profileItem({ percent: 60, missing: ["availability"] })!;
    expect(a.id).not.toBe(b.id);
    expect(arrange([b], new Set([a.id]))).toHaveLength(1);
  });
});
