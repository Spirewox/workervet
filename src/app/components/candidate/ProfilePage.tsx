import React, { useEffect, useState } from "react";
import { Loader2, FileText, CheckCircle2 } from "lucide-react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { useDepartments } from "../../hooks/useSettings";
import { axiosPost } from "../../lib/api";
import {
  AVAILABILITY_OPTIONS,
  CandidateProfile,
  CV_ACCEPT,
  cvFileError,
  EDUCATION_OPTIONS,
  formatLocation,
  isValidLinkedIn,
  isValidPhone,
  missingProfileFields,
  NIGERIAN_STATES,
  normalisePhone,
  parseLocation,
  PHONE_HINT,
  updateProfile,
} from "../../lib/profileOptions";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { NativeSelect } from "../ui/native-select";

interface FormState {
  full_name: string;
  phone: string;
  city: string;
  state: string;
  target_department: string;
  years_experience: string;
  highest_education: string;
  availability: string;
  expected_salary: string;
  linkedin_url: string;
}

const toForm = (p: CandidateProfile): FormState => {
  const { city, state } = parseLocation(p.location);
  const dept = p.target_department;
  return {
    full_name: p.full_name ?? "",
    phone: p.phone ?? "",
    city,
    state,
    target_department: typeof dept === "string" ? dept : dept?._id ?? "",
    years_experience: p.years_experience != null ? String(p.years_experience) : "",
    highest_education: p.highest_education ?? "",
    availability: p.availability ?? "",
    expected_salary: p.expected_salary != null ? String(p.expected_salary) : "",
    linkedin_url: p.linkedin_url ?? "",
  };
};

/** Candidate "My profile": edit the facts recruiters filter on. Password and email are not editable here. */
export const ProfilePage = () => {
  const { user, refetch } = useAuth();
  const profile = user as unknown as CandidateProfile | undefined;
  const { data: departments } = useDepartments();

  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);

  useEffect(() => {
    if (profile && !form) setForm(toForm(profile));
  }, [profile, form]);

  if (!profile || !form) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm({ ...form, [key]: e.target.value });
    setSavedAt(null);
  };

  const onCvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    const problem = file ? cvFileError(file) : null;
    setCvError(problem);
    if (problem) e.target.value = "";
    setCvFile(problem ? null : file);
    setSavedAt(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.full_name.trim()) return setError("Enter your full name.");
    if (!isValidPhone(form.phone)) return setError(`Enter a valid phone number (${PHONE_HINT}).`);
    if (!form.city.trim() || !form.state) return setError("Enter your city or town and pick your state.");
    if (form.linkedin_url.trim() && !isValidLinkedIn(form.linkedin_url))
      return setError("LinkedIn link must start with https://www.linkedin.com/");
    const years = form.years_experience === "" ? null : Number(form.years_experience);
    if (years !== null && (!Number.isInteger(years) || years < 0 || years > 60))
      return setError("Years of experience must be a whole number from 0 to 60.");
    const salary = form.expected_salary === "" ? null : Number(form.expected_salary);
    if (salary !== null && (!Number.isFinite(salary) || salary < 0)) return setError("Expected pay must be a positive number.");

    try {
      setSaving(true);
      let cv: CandidateProfile["cv"] | undefined;
      if (cvFile) {
        const data = new FormData();
        data.append("file", cvFile);
        const { secure_url, file_name } = await axiosPost("uploads/cv", data, true);
        cv = { filename: file_name || cvFile.name, url: secure_url };
      }
      await updateProfile(profile._id, {
        full_name: form.full_name.trim(),
        phone: normalisePhone(form.phone),
        location: formatLocation(form.city, form.state),
        ...(form.target_department && { target_department: form.target_department }),
        years_experience: years,
        highest_education: (form.highest_education || null) as CandidateProfile["highest_education"],
        availability: (form.availability || null) as CandidateProfile["availability"],
        expected_salary: salary,
        linkedin_url: form.linkedin_url.trim() || null,
        ...(cv && { cv }),
      });
      await refetch();
      setCvFile(null);
      setSavedAt(Date.now());
      toast.success("Profile saved");
    } catch (err) {
      setError((err as Error).message || "Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const missing = missingProfileFields(profile);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My profile</h1>
        <p className="text-sm text-slate-500 mt-1">
          {missing.length
            ? "Recruiters filter candidates by these details. A complete profile is easier to find."
            : "Your profile is complete. Keep it up to date when things change."}
        </p>
      </div>

      <form onSubmit={submit} className="space-y-6" noValidate>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contact</CardTitle>
            <CardDescription>Your email is your login and can't be changed here.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="p-name">Full name</Label>
              <Input id="p-name" value={form.full_name} onChange={set("full_name")} autoComplete="name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-email">Email</Label>
              <Input id="p-email" value={profile.email} disabled readOnly />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-phone">Phone</Label>
              <Input
                id="p-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0803 123 4567"
                value={form.phone}
                onChange={set("phone")}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-dept">Target department</Label>
              <NativeSelect id="p-dept" value={form.target_department} onChange={set("target_department")}>
                <option value="">Select…</option>
                {departments?.filter((d) => d.assessment_ready !== false || d._id === form.target_department).map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.department_name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-city">City / town</Label>
              <Input id="p-city" placeholder="e.g. Ikeja" value={form.city} onChange={set("city")} maxLength={60} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-state">State</Label>
              <NativeSelect id="p-state" value={form.state} onChange={set("state")} required>
                <option value="">Select state…</option>
                {NIGERIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Experience and availability</CardTitle>
            <CardDescription>Optional, but recruiters use these to shortlist.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="p-years">Years of experience</Label>
              <Input
                id="p-years"
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                step={1}
                placeholder="e.g. 3"
                value={form.years_experience}
                onChange={set("years_experience")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-edu">Highest education</Label>
              <NativeSelect id="p-edu" value={form.highest_education} onChange={set("highest_education")}>
                <option value="">Not set</option>
                {EDUCATION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-avail">Available to start</Label>
              <NativeSelect id="p-avail" value={form.availability} onChange={set("availability")}>
                <option value="">Not set</option>
                {AVAILABILITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-salary">Expected monthly pay (₦)</Label>
              <Input
                id="p-salary"
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                placeholder="e.g. 150000"
                value={form.expected_salary}
                onChange={set("expected_salary")}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="p-linkedin">LinkedIn profile</Label>
              <Input
                id="p-linkedin"
                type="url"
                placeholder="https://www.linkedin.com/in/your-name"
                value={form.linkedin_url}
                onChange={set("linkedin_url")}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">CV</CardTitle>
            <CardDescription>
              {profile.cv?.url ? (
                <a
                  href={profile.cv.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-indigo-600 hover:underline break-all"
                >
                  <FileText className="h-4 w-4 shrink-0" /> {profile.cv.filename || "Current CV"}
                </a>
              ) : (
                "No CV on file."
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Label htmlFor="p-cv">Replace CV</Label>
            <Input
              id="p-cv"
              type="file"
              accept={CV_ACCEPT}
              onChange={onCvChange}
              aria-invalid={!!cvError}
              aria-describedby="p-cv-help"
              className="file:bg-slate-100 file:text-slate-700 file:border-0 file:rounded-md file:mr-4 file:px-2 file:text-xs hover:file:bg-slate-200 cursor-pointer text-slate-500"
            />
            <p id="p-cv-help" className={cvError ? "text-xs font-medium text-red-600" : "text-xs text-slate-500"}>
              {cvError ?? "PDF or Word (.docx), up to 10 MB."}
            </p>
          </CardContent>
        </Card>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
          {error && (
            <p role="alert" className="text-sm font-medium text-red-600 sm:mr-auto">
              {error}
            </p>
          )}
          {savedAt && !error && (
            <p className="text-sm text-emerald-700 inline-flex items-center gap-1.5 sm:mr-auto" role="status">
              <CheckCircle2 className="h-4 w-4" /> Saved
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => {
              setForm(toForm(profile));
              setError(null);
              setCvFile(null);
              setCvError(null);
            }}
          >
            Reset
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save profile
          </Button>
        </div>
      </form>
    </div>
  );
};
