// @vitest-environment jsdom
// Spec 7 S6: the flashbar component: stacking, dismiss rules, actions and accessibility.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Flashbar } from "../src/app/components/candidate/Flashbar";
import { applyNudgeItem, arrange, interviewItem, phoneItem, type InterviewLike } from "../src/app/lib/flashbar";

afterEach(cleanup);

const NOW = new Date("2026-12-24T09:00:00Z").getTime();
const interview = (over: Partial<InterviewLike> = {}): InterviewLike => ({
  _id: "i1", job: { job_title: "Care assistant", employer_name: "Sample Care Home" }, starts_at: "2026-12-28T10:00:00Z",
  minutes: 30, held: "address", place: "12 Allen Avenue, Ikeja", reply: "waiting", status: "scheduled",
  updated_at: "2026-12-23T08:00:00Z", ...over,
});

const invite = interviewItem(interview(), undefined, NOW)!;
const coming = interviewItem(interview({ _id: "i2", reply: "coming", updated_at: "2026-12-24T07:00:00Z" }), undefined, NOW)!;
const cancelled = interviewItem(interview({ _id: "i3", status: "cancelled", updated_at: "2026-12-24T08:00:00Z" }), undefined, NOW)!;
const nudge = applyNudgeItem({ _id: "j2", job_title: "Driver", createdAt: "2026-12-01T00:00:00Z" })!;
const phone = phoneItem(false, false)!;

const handlers = () => ({ onAction: vi.fn(), onDetails: vi.fn(), onDismiss: vi.fn() });

describe("Flashbar", () => {
  it("draws nothing when there is nothing to say", () => {
    const { container } = render(<Flashbar items={[]} {...handlers()} />);
    expect(container.innerHTML).toBe("");
  });

  it("is a labelled region; one item shows whole with no stack toggle", () => {
    render(<Flashbar items={[invite]} {...handlers()} />);
    const region = screen.getByRole("region", { name: "Notifications" });
    expect(within(region).getByText("Interview invitation")).toBeTruthy();
    expect(within(region).getByRole("button", { name: "I will be there" })).toBeTruthy();
    expect(within(region).getByRole("button", { name: /View details/ })).toBeTruthy();
    expect(screen.queryByRole("button", { expanded: false })).toBeNull();
  });

  it("folds more than one into a stack with the count of each kind, and opens by keyboard", () => {
    const items = arrange([invite, coming, cancelled, nudge], new Set());
    render(<Flashbar items={items} {...handlers()} />);
    // Folded: only the newest item is drawn.
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Interview cancelled")).toBeTruthy();
    const toggle = screen.getByRole("button", { name: /4 notifications/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent).toContain("1 cancellation");
    expect(toggle.textContent).toContain("2 new");
    expect(toggle.textContent).toContain("1 confirmed");
    toggle.focus();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    // Newest first.
    expect(screen.getAllByRole("listitem").map((li) => li.getAttribute("data-source"))).toEqual(["interview-cancelled", "interview-coming", "interview-invite", "apply-nudge"]);
  });

  it("offers a dismiss button only on items that may be dismissed", () => {
    render(<Flashbar items={[invite, coming, phone, nudge]} defaultExpanded {...handlers()} />);
    expect(screen.queryByRole("button", { name: "Dismiss: Interview invitation" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Dismiss: Add your phone number" })).toBeNull();
    expect(screen.getByRole("button", { name: "Dismiss: You are coming" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dismiss: You can apply" })).toBeTruthy();
  });

  it("calls the handlers in place, with at most two inline actions", () => {
    const h = handlers();
    render(<Flashbar items={[invite, nudge]} defaultExpanded {...h} />);
    fireEvent.click(screen.getByRole("button", { name: "I will be there" }));
    expect(h.onAction).toHaveBeenCalledWith(invite);
    fireEvent.click(screen.getByRole("button", { name: /View details.*You can apply/ }));
    expect(h.onDetails).toHaveBeenCalledWith(nudge);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss: You can apply" }));
    expect(h.onDismiss).toHaveBeenCalledWith(nudge);
    screen.getAllByRole("listitem").forEach((li) => {
      const actions = li.querySelector(".wv-flash__actions")!;
      expect(actions.querySelectorAll("a, button").length).toBeLessThanOrEqual(2);
    });
  });

  it("opens links (map, interview link) in a new tab instead of calling back", () => {
    render(<Flashbar items={[coming]} {...handlers()} />);
    const map = screen.getByRole("link", { name: /See the map/ });
    expect(map.getAttribute("target")).toBe("_blank");
    expect(map.getAttribute("rel")).toContain("noopener");
  });

  it("uses role=alert for warnings and errors, status for the rest", () => {
    render(<Flashbar items={[cancelled, phone, invite]} defaultExpanded {...handlers()} />);
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });

  it("shows a sending state, then turns the item to success when the action is done", () => {
    const { rerender } = render(<Flashbar items={[invite]} busyId={invite.id} {...handlers()} />);
    const busy = screen.getByRole("button", { name: "Sending" }) as HTMLButtonElement;
    expect(busy.disabled).toBe(true);
    rerender(<Flashbar items={[invite]} done={{ id: invite.id, message: "The HR team knows you are coming." }} {...handlers()} />);
    const row = screen.getByRole("listitem");
    expect(row.getAttribute("data-type")).toBe("success");
    expect(row.textContent).toContain("The HR team knows you are coming.");
    expect(screen.queryByRole("button", { name: "I will be there" })).toBeNull();
  });
});
