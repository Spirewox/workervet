import { useEffect, useId, useRef, useState } from "react";
import { toast } from "react-toastify";
import { Check, FileText, FlatIcon, LinkIcon, MapPin, Plus, Trash2, Upload } from "../brand/icons";
import { Loader, LoaderMark } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { safeUrl } from "../brand/RichContent";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { useAuth } from "../../context/AuthContext";
import { uploadCv, useProfile, useSaveProfile } from "../../hooks/useProfile";
import { PHONE_HELP, fullPhone } from "../../lib/phone";
import { emptyProfile, type CandidateProfile } from "../../interface/profile.interface";
import { AVAILABILITY_OPTIONS, CV_ACCEPT, cvFileError, EDUCATION_OPTIONS } from "../../lib/profileOptions";
import { NativeSelect } from "../ui/native-select";

const CV_LIMIT_MB = 10;

/** Adds https:// to an address typed without it. */
const tidyUrl = (value: string) => {
  const v = value.trim();
  return !v || /^[a-z][a-z\d+.-]*:/i.test(v) ? v : `https://${v}`;
};
const isLinkedIn = (value: string) => {
  const url = safeUrl(tidyUrl(value));
  return !!url && /(^|\.)linkedin\.com$/i.test(new URL(url).hostname);
};

const Field = ({ label, hint, error, children, className = "" }: {
  label: string; hint?: string; error?: string; className?: string; children: (id: string, describedBy?: string) => React.ReactNode;
}) => {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={`space-y-2 ${className}`}>
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">{label}</label>
      {children(id, note ? `${id}-note` : undefined)}
      {note && <p id={`${id}-note`} className={`text-sm ${error ? "text-destructive" : "text-muted-foreground"}`}>{note}</p>}
    </div>
  );
};

const Section = ({ icon, title, children, note, action }: { icon: string; title: string; note: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <section className="rounded-card bg-card shadow-resting p-5 sm:p-8">
    <div className="flex items-start gap-4 mb-6">
      <FlatIcon name={icon} className="w-11 h-11" />
      <div className="flex-1 min-w-0">
        <h2 className="font-display font-extrabold text-h4 tracking-display">{title}</h2>
        <p className="text-sm text-muted-foreground mt-1">{note}</p>
      </div>
      {action}
    </div>
    {children}
  </section>
);

/** Rows a candidate can add to and take from: links, jobs, schools. */
function Rows<T>({ rows, blank, onChange, name, children }: {
  rows: T[]; blank: T; onChange: (rows: T[]) => void; name: string;
  children: (row: T, set: (patch: Partial<T>) => void, i: number) => React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      {rows.map((row, i) => (
        <div key={i} className="rounded-control border border-border p-4 sm:p-5 flex gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex-1 min-w-0">{children(row, (patch) => onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r))), i)}</div>
          <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${name} ${i + 1}`} title="Remove" onClick={() => onChange(rows.filter((_, k) => k !== i))}>
            <Trash2 className="w-5 h-5" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" onClick={() => onChange([...rows, blank])}><Plus className="w-4 h-4" /> Add {rows.length ? "another" : ""} {name}</Button>
    </div>
  );
}

export const ProfilePage = () => {
  const { user } = useAuth();
  const { data, isLoading } = useProfile();
  const save = useSaveProfile();
  const [draft, setDraft] = useState<CandidateProfile>(emptyProfile);
  const [saved, setSaved] = useState("");
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  // Fill the form once the record arrives; the CV and phone may come from registration.
  useEffect(() => {
    if (!data || saved) return;
    const start = { ...data, cv: data.cv ?? user?.cv ?? null, phone: data.phone || user?.phone || "" };
    setDraft(start);
    setSaved(JSON.stringify(start));
  }, [data, saved, user]);

  if (isLoading) return <Loader label="Opening your profile" />;

  const set = (patch: Partial<CandidateProfile>) => setDraft((d) => ({ ...d, ...patch }));
  const linkedInError = draft.linkedin && !isLinkedIn(draft.linkedin) ? "Use the address of your LinkedIn page, such as linkedin.com/in/your-name." : undefined;
  const badLink = draft.links.findIndex((l) => l.url && !safeUrl(tidyUrl(l.url)));
  const phoneError = draft.phone.trim() && !fullPhone(draft.phone) ? PHONE_HELP : undefined;
  const changed = saved !== JSON.stringify(draft);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (linkedInError || badLink >= 0) return toast.error("One of your links is not a web address. Correct it, then save.");
    if (phoneError) return toast.error("Your phone number is not whole. Correct it, then save.");
    if (!draft.location.trim()) return toast.error("Add your town or city, then save.");
    // Rows left empty are not kept.
    const next: CandidateProfile = {
      ...draft,
      phone: draft.phone.trim() ? `+${fullPhone(draft.phone)}` : "",
      linkedin: tidyUrl(draft.linkedin),
      links: draft.links.filter((l) => l.url.trim()).map((l) => ({ label: l.label.trim(), url: tidyUrl(l.url) })),
      experience: draft.experience.filter((w) => w.role.trim() || w.employer.trim()),
      education: draft.education.filter((s) => s.course.trim() || s.school.trim()),
    };
    // The server keeps a CV, a phone and a town once given; send only what can be stored.
    const { cv, phone, updated_at: _u, ...rest } = next;
    const body: Partial<CandidateProfile> = { ...rest, ...(cv ? { cv } : {}), ...(phone ? { phone } : {}) };
    save.mutate(body, {
      onSuccess: () => { setDraft(next); setSaved(JSON.stringify(next)); toast.success("Profile saved."); },
      onError: (err) => toast.error(err instanceof Error ? err.message : "Your profile was not saved. Try again."),
    });
  };

  const chooseCv = async (chosen?: File) => {
    if (file.current) file.current.value = "";
    if (!chosen) return;
    // Spec 4's rule: PDF or .docx (an old .doc gets its own message), up to 10 MB.
    const problem = cvFileError(chosen);
    if (problem) return toast.error(problem);
    try {
      setUploading(true);
      const cv = await uploadCv(chosen);
      await save.mutateAsync({ cv });
      set({ cv });
      setSaved((was) => JSON.stringify({ ...(JSON.parse(was || "{}") as object), cv }));
      toast.success("CV saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Your CV was not saved. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const parts: [string, boolean][] = [
    ["Headline", !!draft.headline.trim()],
    ["About you", !!draft.about.trim()],
    ["Phone", !!draft.phone.trim() && !phoneError],
    ["CV", !!draft.cv],
    ["LinkedIn", !!draft.linkedin && !linkedInError],
    ["Work history", draft.experience.some((w) => w.role.trim())],
    ["Education", draft.education.some((s) => s.course.trim() || s.school.trim())],
  ];
  const filled = parts.filter(([, ok]) => ok).length;
  const cvUrl = safeUrl(draft.cv?.url);
  const linkedin = safeUrl(tidyUrl(draft.linkedin));

  return (
    <form onSubmit={submit} className="space-y-6">
      <PageHead icon="profile" label="Your profile" title="My profile."
        action={<Button type="submit" disabled={!changed || save.isPending}>{save.isPending && <LoaderMark />}{save.isPending ? "Saving" : changed ? "Save profile" : "Saved"}</Button>}>
        What the hiring team sees beside your test results.
      </PageHead>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
        <div className="space-y-6 min-w-0">
          <Section icon="document" title="Your CV." note={`A PDF or Word (.docx) file, up to ${CV_LIMIT_MB} MB. A PDF opens fastest for the hiring team.`}>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-control bg-accent p-4 sm:p-5">
              <FileText className="w-6 h-6 text-primary" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-foreground truncate">{draft.cv?.filename ?? "No CV yet"}</p>
                {cvUrl ? <a href={cvUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline underline-offset-4">Open it</a>
                  : <p className="text-sm text-muted-foreground">{draft.cv ? "On record" : "The hiring team looks for one."}</p>}
              </div>
              <input ref={file} type="file" accept={CV_ACCEPT} className="sr-only" aria-label="Choose your CV" tabIndex={-1} onChange={(e) => void chooseCv(e.target.files?.[0])} />
              <Button type="button" variant="outline" disabled={uploading} onClick={() => file.current?.click()}>
                {uploading ? <LoaderMark /> : <Upload className="w-4 h-4" />} {uploading ? "Saving your CV" : draft.cv ? "Replace the CV" : "Add your CV"}
              </Button>
            </div>
          </Section>

          <Section icon="profile" title="About you." note="A line on what you do, then a few on how you work.">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Headline" className="sm:col-span-2" hint="For example: Care assistant with four years in elderly care.">
                {(id, by) => <Input id={id} aria-describedby={by} maxLength={90} value={draft.headline} onChange={(e) => set({ headline: e.target.value })} />}
              </Field>
              <Field label="About you" className="sm:col-span-2" hint={`${draft.about.length} of 600 characters`}>
                {(id, by) => <Textarea id={id} aria-describedby={by} maxLength={600} rows={5} value={draft.about} onChange={(e) => set({ about: e.target.value })} />}
              </Field>
              <Field label="Phone" error={phoneError} hint="The HR team calls or messages you here about interviews.">{(id, by) => <Input id={id} aria-describedby={by} aria-invalid={!!phoneError} type="tel" autoComplete="tel" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} />}</Field>
              <Field label="Town or city">{(id) => <Input id={id} autoComplete="address-level2" value={draft.location} onChange={(e) => set({ location: e.target.value })} />}</Field>
            </div>
          </Section>

          <Section icon="results" title="Work facts." note="Recruiters filter candidates by these.">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Years of experience">
                {(id) => <Input id={id} type="number" inputMode="numeric" min={0} max={60} step={1} value={draft.years_experience ?? ""}
                  onChange={(e) => set({ years_experience: e.target.value === "" ? null : Number(e.target.value) })} />}
              </Field>
              <Field label="Highest education">
                {(id) => (
                  <NativeSelect id={id} value={draft.highest_education ?? ""} onChange={(e) => set({ highest_education: e.target.value || null })}>
                    <option value="">Not given</option>
                    {EDUCATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </NativeSelect>
                )}
              </Field>
              <Field label="Available to start">
                {(id) => (
                  <NativeSelect id={id} value={draft.availability ?? ""} onChange={(e) => set({ availability: e.target.value || null })}>
                    <option value="">Not given</option>
                    {AVAILABILITY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </NativeSelect>
                )}
              </Field>
              <Field label="Expected monthly pay (₦)">
                {(id) => <Input id={id} type="number" inputMode="numeric" min={0} step={1000} value={draft.expected_salary ?? ""}
                  onChange={(e) => set({ expected_salary: e.target.value === "" ? null : Number(e.target.value) })} />}
              </Field>
            </div>
          </Section>

          <Section icon="communication" title="Links." note="Your LinkedIn page first, then anything that shows your work.">
            <Field label="LinkedIn" className="mb-6" error={linkedInError}>
              {(id, by) => <Input id={id} aria-describedby={by} aria-invalid={!!linkedInError} type="text" inputMode="url" placeholder="linkedin.com/in/your-name" value={draft.linkedin} onChange={(e) => set({ linkedin: e.target.value })} />}
            </Field>
            <Rows name="link" rows={draft.links} blank={{ label: "", url: "" }} onChange={(links) => set({ links })}>
              {(link, edit, i) => (
                <div className="grid gap-4 sm:grid-cols-[1fr_1.6fr]">
                  <Field label="Name">{(id) => <Input id={id} placeholder="Portfolio" value={link.label} onChange={(e) => edit({ label: e.target.value })} />}</Field>
                  <Field label="Address" error={badLink === i ? "This is not a web address." : undefined}>
                    {(id, by) => <Input id={id} aria-describedby={by} inputMode="url" placeholder="https://" value={link.url} onChange={(e) => edit({ url: e.target.value })} />}
                  </Field>
                </div>
              )}
            </Rows>
          </Section>

          <Section icon="jobs" title="Work history." note="Your latest job first.">
            <Rows name="job" rows={draft.experience} blank={{ role: "", employer: "", from: "", to: "", summary: "" }} onChange={(experience) => set({ experience })}>
              {(work, edit) => (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Role">{(id) => <Input id={id} value={work.role} onChange={(e) => edit({ role: e.target.value })} />}</Field>
                  <Field label="Employer">{(id) => <Input id={id} value={work.employer} onChange={(e) => edit({ employer: e.target.value })} />}</Field>
                  <Field label="From">{(id) => <Input id={id} placeholder="March 2023" value={work.from} onChange={(e) => edit({ from: e.target.value })} />}</Field>
                  <Field label="To">{(id) => <Input id={id} placeholder="Present" value={work.to} onChange={(e) => edit({ to: e.target.value })} />}</Field>
                  <Field label="What you did" className="sm:col-span-2">{(id) => <Textarea id={id} rows={3} maxLength={400} value={work.summary} onChange={(e) => edit({ summary: e.target.value })} />}</Field>
                </div>
              )}
            </Rows>
          </Section>

          <Section icon="course" title="Education." note="School, trade or professional training.">
            <Rows name="course" rows={draft.education} blank={{ course: "", school: "", year: "" }} onChange={(education) => set({ education })}>
              {(study, edit) => (
                <div className="grid gap-4 sm:grid-cols-[1.4fr_1.4fr_.7fr]">
                  <Field label="Course">{(id) => <Input id={id} value={study.course} onChange={(e) => edit({ course: e.target.value })} />}</Field>
                  <Field label="School">{(id) => <Input id={id} value={study.school} onChange={(e) => edit({ school: e.target.value })} />}</Field>
                  <Field label="Year">{(id) => <Input id={id} inputMode="numeric" value={study.year} onChange={(e) => edit({ year: e.target.value })} />}</Field>
                </div>
              )}
            </Rows>
          </Section>
        </div>

        {/* The card as an employer reads it, filled in as the form is */}
        <aside className="lg:sticky lg:top-24 space-y-6">
          <div className="rounded-card overflow-hidden bg-card shadow-resting">
            <div className="wv-plate wv-plate--registry p-6">
              <p className="wv-label text-(--wv-carbon)!">What the hiring team sees</p>
              <p className="font-display font-extrabold text-h3 tracking-display leading-display mt-3">{user?.full_name ?? "Candidate"}</p>
              <p className="text-(--wv-carbon) mt-2">{draft.headline || "Your headline goes here."}</p>
            </div>
            <div className="p-6 space-y-3 text-sm">
              {draft.location && <p className="flex items-center gap-2"><MapPin className="w-5 h-5 text-primary" />{draft.location}</p>}
              {draft.cv && <p className="flex items-center gap-2 min-w-0"><FileText className="w-5 h-5 text-primary" /><span className="truncate">{draft.cv.filename}</span></p>}
              {linkedin && !linkedInError && <a href={linkedin} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary underline underline-offset-4"><LinkIcon className="w-5 h-5" />LinkedIn</a>}
              {draft.about && <p className="text-foreground-secondary leading-relaxed whitespace-pre-line pt-1">{draft.about}</p>}
            </div>
          </div>

          <div className="rounded-card bg-card shadow-resting p-6">
            <h2 className="font-display font-extrabold text-h4 tracking-display">{filled === parts.length ? "Your profile is complete." : `${filled} of ${parts.length} parts filled.`}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {parts.map(([name, ok]) => (
                <li key={name} className={`flex items-center gap-3 ${ok ? "" : "text-muted-foreground"}`}>
                  {ok ? <Check className="w-5 h-5 text-primary" /> : <span className="w-5 h-5 grid place-items-center"><span className="w-3 h-3 rounded-full border-2 border-border-strong" /></span>}
                  {name}<span className="sr-only">{ok ? ", filled" : ", empty"}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </form>
  );
};
