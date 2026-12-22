import { useState } from "react";
import { toast } from "react-toastify";
import { useMyInterviews, useReplyToInterview, type InterviewReply, type MyInterview } from "../../hooks/useMyInterviews";
import { ArrowRight, FlatIcon, Icon } from "../brand/icons";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const isWebAddress = (link: string) => /^https?:\/\//i.test(link);

const mapUrl = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim().replace(/\s+/g, " "))}`;

/** Interviews still to come, first on the dashboard. Nothing is shown when there are none. */
export const MyInterviews = ({ enabled }: { enabled: boolean }) => {
  const { data } = useMyInterviews(enabled);
  const coming = (Array.isArray(data) ? data : [])
    .filter((i) => (i.status === "scheduled" || i.status === "cancelled") && new Date(i.starts_at).getTime() + i.minutes * 60_000 > Date.now())
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  if (!coming.length) return null;
  return <div className="space-y-4">{coming.map((i) => <InterviewCard key={i._id} interview={i} />)}</div>;
};

const InterviewCard = ({ interview: i }: { interview: MyInterview }) => {
  const [asking, setAsking] = useState(false);
  const [when, setWhen] = useState("");
  const reply = useReplyToInterview();
  const role = i.job ? [i.job.job_title, i.job.employer_name].filter(Boolean).join(" at ") : null;
  const call = i.call_number && (
    <a href={`tel:${i.call_number.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-2 min-h-11 font-semibold text-primary hover:underline underline-offset-4">
      <Icon name="phone" className="w-4 h-4" /> Call {i.call_number}
    </a>
  );

  if (i.status === "cancelled") return (
    <section className="rounded-card bg-card shadow-resting p-6" aria-label="Cancelled interview">
      <div className="flex flex-wrap items-center gap-3"><h2 className="font-display font-extrabold text-h4 tracking-display">Your interview is cancelled.</h2><Badge variant="outline">Cancelled</Badge></div>
      <p className="mt-2 text-foreground-secondary">{role && `${role}. `}It was set for {day(i.starts_at)}. You do not need to do anything.</p>
      {call}
    </section>
  );

  const send = (answer: InterviewReply, note?: string) => reply.mutate({ id: i._id, reply: answer, note }, {
    onSuccess: () => {
      setAsking(false); setWhen("");
      toast.success(answer === "coming" ? "The HR team knows you are coming." : "Sent. The HR team will contact you about a new time.");
    },
    onError: () => { toast.error("Your answer was not sent. Try again, or call."); },
  });
  const ready = i.held === "link" && isWebAddress(i.place);

  return (
    <section className="rounded-card bg-card shadow-resting p-6 md:p-8" aria-label={`Interview on ${day(i.starts_at)}`}>
      <div className="flex items-start gap-4">
        <FlatIcon name="calendar" className="w-12 h-12 shrink-0 max-sm:hidden" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-semibold">You are invited to an interview</p>
            {i.reply === "coming" && <Badge variant="success">You are coming</Badge>}
            {i.reply === "other_time" && <Badge variant="warning">You asked for another time</Badge>}
            {i.reply === "not_coming" && <Badge variant="outline">You are not coming</Badge>}
          </div>
          <h2 className="font-display font-extrabold text-h3 tracking-display leading-display mt-2">{day(i.starts_at)}, {time(i.starts_at)}.</h2>
          <p className="mt-2 text-foreground-secondary">{[role, `about ${i.minutes} minutes`, i.interviewer && `you will meet ${i.interviewer}`].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase())}.</p>
          {i.held === "address" ? <p className="mt-3 whitespace-pre-line break-words"><span className="font-semibold">Come to:</span> {i.place}</p>
            : !ready && <p className="mt-3">The link for the interview will be sent to your email and shown here.</p>}
          {i.extra && <p className="mt-3 whitespace-pre-line break-words">{i.extra}</p>}
          {i.reply === "other_time" && <p className="mt-3">The HR team will contact you about a new time.</p>}

          {asking ? (
            <form className="mt-5 space-y-3 max-w-xl" onSubmit={(e) => { e.preventDefault(); send("other_time", when.trim()); }}>
              <label htmlFor={`when-${i._id}`} className="block font-semibold">When can you come?</label>
              <Textarea id={`when-${i._id}`} autoFocus rows={2} placeholder="Any day after 2 in the afternoon" value={when} onChange={(e) => setWhen(e.target.value)} />
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={!when.trim() || reply.isPending} className="max-sm:w-full">{reply.isPending ? "Sending" : "Send to the HR team"}</Button>
                <Button type="button" variant="ghost" onClick={() => setAsking(false)} className="max-sm:w-full">Go back</Button>
              </div>
            </form>
          ) : (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {i.reply !== "coming" && <Button onClick={() => send("coming")} disabled={reply.isPending} className="max-sm:w-full">{reply.isPending ? "Sending" : "I will be there"}</Button>}
              {ready && <Button asChild variant={i.reply === "coming" ? "default" : "outline"} className="max-sm:w-full"><a href={i.place} target="_blank" rel="noopener noreferrer">Open the interview link <ArrowRight className="w-4 h-4" /></a></Button>}
              {i.held === "address" && i.place && <Button asChild variant="outline" className="max-sm:w-full"><a href={mapUrl(i.place)} target="_blank" rel="noopener noreferrer"><Icon name="location" className="w-4 h-4" /> See it on the map</a></Button>}
              {i.reply !== "other_time" && <Button variant="outline" onClick={() => setAsking(true)} className="max-sm:w-full">Ask for another time</Button>}
              {call}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
