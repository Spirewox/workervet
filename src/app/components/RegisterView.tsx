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

  const { data: departments } = useDepartments();

  const handleAuthSuccess = async (user: User) => {
    login(user);
    const deptId = (jobContext?.department as Department)?._id || department;
    // If they registered against a job/department, drop them straight into
    // the assessment for it.
    if (deptId) {
      try {
        await axiosPost(`assessment/candidate/departments/${deptId}`, {}, true);
        navigate(`/assessment/${encodeURIComponent(deptId)}`);
        return;
      } catch {
        navigate(jobContext ? `/jobs/${jobContext._id}` : '/dashboard');
        return;
      }
    }
    navigate('/dashboard');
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

    if (!cvFile) {
      toast.error('Please upload your CV to proceed.');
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
          phone: `+${number}`,
          password,
          target_department: department,
          cv: { filename: file_name || `${name}'s cv`, url: secure_url },
        },
        true,
      );

      handleAuthSuccess(user);
      toast.success('Candidate account created successfully');
    } catch (err: any) {
      console.error(err);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setCvFile(e.target.files[0]);
    }
  };

  const renderTitle = () => {
    if (jobContext) return `Apply for ${jobContext.job_title}`;
    return 'Create an account';
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background/50 p-4">
      <Card className="w-full max-w-lg shadow-xl border-border">
        <CardHeader className="space-y-1 text-left pb-2 relative">
          {jobContext && (
            <button
              onClick={() => navigate('/jobs')}
              className="absolute top-0 left-0 text-muted-foreground hover:text-foreground-secondary text-xs flex items-center"
            >
              <ChevronLeft className="w-3 h-3 mr-1" /> Back
            </button>
          )}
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
                  autoComplete="tel"
                  placeholder="0803 000 0001"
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
                  options={(departments ?? []).map((d) => ({ value: d._id, label: d.department_name }))} />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="cv">Upload CV</Label>
              <Input
                id="cv"
                type="file"
                className="file:bg-muted file:text-foreground-secondary file:border-0 file:rounded-md file:mr-4 file:px-2 file:text-xs hover:file:bg-muted cursor-pointer text-muted-foreground"
                accept=".pdf,.doc,.docx"
                onChange={handleFileChange}
              />
            </div>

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

      <div className="text-left w-full max-w-lg">
        <p className="text-xs text-muted-foreground">Protected by Workervet Academic Integrity Policy.</p>
      </div>
    </div>
  );
};
