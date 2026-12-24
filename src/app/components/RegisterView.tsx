import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { User } from '../types';
import { useAuth } from '../context/AuthContext';
import { PasswordInput } from './PasswordInput';
import { LogoMark } from './Logo';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Dropdown } from './brand/Dropdown';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from './ui/card';
import { ShieldCheck, ChevronLeft, Briefcase, LogIn } from "./brand/icons";
import { useDepartments } from '../hooks/useSettings';
import { LoaderMark } from './brand/Loader';
import { axiosPost } from '../lib/api';
import { toast } from 'react-toastify';
import { PHONE_HELP, fullPhone } from '../lib/phone';
import { IJob } from '../interface/job.interface';
import { Department } from '../interface/settings.interface';
import { NativeSelect } from './ui/native-select';
import {
  AVAILABILITY_OPTIONS,
  CV_ACCEPT,
  cvFileError,
  EDUCATION_OPTIONS,
  formatLocation,
  isValidLinkedIn,
  isValidPhone,
  NIGERIAN_STATES,
  normalisePhone,
  PHONE_HINT,
} from '../lib/profileOptions';

export const RegisterView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const jobContext = location.state?.job as IJob | undefined;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneWrong, setPhoneWrong] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [department, setDepartment] = useState<string>((jobContext?.department as Department)?._id || '');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  // Optional profile facts (can be added later on My profile).
  const [yearsExperience, setYearsExperience] = useState('');
  const [education, setEducation] = useState('');
  const [availability, setAvailability] = useState('');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [linkedin, setLinkedin] = useState('');

  const { data: departments } = useDepartments();

  // Spec 3/5: back to the job they came from (it offers its test's start page); nothing starts on its own.
  const handleAuthSuccess = (user: User) => {
    login(user);
    if (jobContext) {
      navigate(`/jobs/${jobContext?._id}`);
    } else {
      navigate('/dashboard');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // The HR team calls and messages candidates on this number, so it has to be whole.
    const number = fullPhone(phone);
    setPhoneWrong(!number);
    if (!number) {
      document.getElementById('phone')?.focus();
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (!isValidPhone(phone)) {
      setError(`Enter a valid phone number (${PHONE_HINT}).`);
      return;
    }

    if (!stateName || !city.trim()) {
      setError('Enter your city or town and pick your state.');
      return;
    }

    if (linkedin.trim() && !isValidLinkedIn(linkedin)) {
      setError('LinkedIn link must start with https://www.linkedin.com/');
      return;
    }

    if (!cvFile) {
      setError('Please upload your CV to proceed.');
      return;
    }

    const fileProblem = cvFileError(cvFile);
    if (fileProblem) {
      setCvError(fileProblem);
      setError(fileProblem);
      return;
    }

    try {
      setLoading(true);

      const formData = new FormData();
      formData.append('file', cvFile);
      const { secure_url, file_name } = await axiosPost('uploads/cv', formData, true);

      const user = await axiosPost(
        `users/candidate`,
        {
          full_name: name,
          email,
          password,
          target_department: department,
          cv: { filename: file_name || `${name}'s cv`, url: secure_url },
          phone: normalisePhone(phone),
          location: formatLocation(city, stateName),
          ...(yearsExperience !== '' && { years_experience: Number(yearsExperience) }),
          ...(education && { highest_education: education }),
          ...(availability && { availability }),
          ...(expectedSalary !== '' && { expected_salary: Number(expectedSalary) }),
          ...(linkedin.trim() && { linkedin_url: linkedin.trim() }),
        },
        true,
      );

      handleAuthSuccess(user);
      toast.success('Your account is ready.');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Something went wrong. Please try again.');
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setCvFile(null);
      setCvError(null);
      return;
    }
    // Reject types the server would refuse before uploading anything.
    const problem = cvFileError(file);
    setCvError(problem);
    if (problem) {
      e.target.value = '';
      setCvFile(null);
      return;
    }
    setCvFile(file);
  };

  const renderTitle = () => {
    if (jobContext) return `Apply for ${jobContext.job_title}`;
    return 'Create an account';
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background/50 p-4">
      <div className="w-full max-w-lg">
      {jobContext && (
        <button
          type="button"
          onClick={() => navigate(jobContext._id ? `/jobs/${jobContext._id}` : '/jobs')}
          className="group mb-3 inline-flex max-w-full items-center gap-1.5 rounded-control px-2 py-1.5 -ml-2 min-h-11 text-sm font-semibold text-foreground-secondary hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
        >
          <ChevronLeft className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5" />
          <span className="truncate">Back to {jobContext.job_title}</span>
        </button>
      )}
      <Card className="w-full shadow-xl border-border">
        <CardHeader className="space-y-1 text-left pb-2 relative">
          <div className="mb-4">
            <LogoMark className="h-12" />
          </div>
          <CardTitle className="text-2xl">{renderTitle()}</CardTitle>
          <CardDescription>Complete your profile to start assessments.</CardDescription>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={handleRegisterSubmit}
            className="space-y-4 animate-in fade-in slide-in-from-left-4 duration-300"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="0803 123 4567"
                  value={phone}
                  onChange={(e) => { setPhone(e.target.value); setPhoneWrong(false); }}
                  aria-invalid={phoneWrong}
                  aria-describedby="phone-note"
                  required
                />
                <p id="phone-note" role={phoneWrong ? 'alert' : undefined} className={`text-sm ${phoneWrong ? 'text-destructive' : 'text-muted-foreground'}`}>
                  {phoneWrong ? PHONE_HELP : 'We call or message you here about interviews.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City / town</Label>
                <Input
                  id="city"
                  placeholder="e.g. Ikeja"
                  autoComplete="address-level2"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={60}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="state">State</Label>
                <NativeSelect id="state" value={stateName} onChange={(e) => setStateName(e.target.value)} required>
                  <option value="">Select state…</option>
                  {NIGERIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="john@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="reg-password">Password</Label>
                <PasswordInput
                  id="reg-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-confirm">Confirm</Label>
                <PasswordInput
                  id="reg-confirm"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
            </div>

            {!jobContext && (
              <div className="space-y-2">
                <Label htmlFor="department">Department</Label>
                <Dropdown id="department" value={department} onChange={setDepartment} required placeholder="Choose a department"
                  options={(departments ?? []).filter((d) => d?.assessment_ready !== false).map((d) => ({ value: d._id, label: d.department_name }))} />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="cv">Upload CV</Label>
              <Input
                id="cv"
                type="file"
                className="file:bg-muted file:text-foreground-secondary file:border-0 file:rounded-md file:mr-4 file:px-2 file:text-xs hover:file:bg-muted cursor-pointer text-muted-foreground"
                accept={CV_ACCEPT}
                onChange={handleFileChange}
                aria-invalid={!!cvError}
                aria-describedby="cv-help"
              />
              <p id="cv-help" className={cvError ? 'text-xs font-medium text-destructive' : 'text-xs text-muted-foreground'}>
                {cvError ?? 'PDF or Word (.docx), up to 10 MB.'}
              </p>
            </div>

            <details className="group rounded-lg border border-border bg-muted px-3 py-2 [&_summary::-webkit-details-marker]:hidden">
              <summary className="cursor-pointer list-none py-1 text-sm font-medium text-foreground-secondary flex items-center justify-between gap-2">
                <span>
                  More about you <span className="font-normal text-muted-foreground">(optional, helps recruiters find you)</span>
                </span>
                <span className="text-muted-foreground transition-transform group-open:rotate-180" aria-hidden>▾</span>
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 pb-1">
                <div className="space-y-2">
                  <Label htmlFor="years">Years of experience</Label>
                  <Input
                    id="years"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={60}
                    step={1}
                    placeholder="e.g. 3"
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="education">Highest education</Label>
                  <NativeSelect id="education" value={education} onChange={(e) => setEducation(e.target.value)}>
                    <option value="">Select…</option>
                    {EDUCATION_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="availability">Available to start</Label>
                  <NativeSelect id="availability" value={availability} onChange={(e) => setAvailability(e.target.value)}>
                    <option value="">Select…</option>
                    {AVAILABILITY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="salary">Expected monthly pay (₦)</Label>
                  <Input
                    id="salary"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1000}
                    placeholder="e.g. 150000"
                    value={expectedSalary}
                    onChange={(e) => setExpectedSalary(e.target.value)}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="linkedin">LinkedIn profile</Label>
                  <Input
                    id="linkedin"
                    type="url"
                    placeholder="https://www.linkedin.com/in/your-name"
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                  />
                </div>
              </div>
            </details>

            {error && <p className="text-sm text-destructive font-medium">{error}</p>}

            <Button type="submit" className="w-full mt-6" size="lg" disabled={loading}>
              {loading && <LoaderMark />}
              {jobContext ? 'Create Account & Start' : 'Register & Enter'}
            </Button>
          </form>

          {/* CTA — already have an account */}
          <div className="mt-6 border-t border-border pt-5 space-y-3 text-left">
            <p className="text-sm text-muted-foreground">Already have an account?</p>
            <Button
              variant="outline"
              className="w-full text-primary border-border hover:bg-accent"
              onClick={() =>
                navigate('/login', jobContext ? { state: { job: jobContext } } : undefined)
              }
            >
              <LogIn className="w-4 h-4 mr-2" />
              Sign in instead
            </Button>
          </div>

          {!jobContext && (
            <div className="mt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/jobs')}
                className="w-full"
              >
                <Briefcase className="w-4 h-4 mr-2" /> View Open Positions
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      </div>

      <div className="text-left w-full max-w-lg">
        <p className="text-xs text-muted-foreground">Protected by Workervet Academic Integrity Policy.</p>
      </div>
    </div>
  );
};
