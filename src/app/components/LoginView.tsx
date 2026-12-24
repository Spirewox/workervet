import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { User } from '../types';
import { useAuth } from '../context/AuthContext';
import { PasswordInput } from './PasswordInput';
import { LogoMark } from './Logo';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from './ui/card';
import { ShieldCheck, ChevronLeft, Briefcase, UserPlus } from "./brand/icons";
import { LoaderMark } from './brand/Loader';
import { axiosPost } from '../lib/api';
import { toast } from 'sonner';
import { IJob } from '../interface/job.interface';

export const LoginView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const jobContext = location.state?.job as IJob | undefined;
  // Spec 6: an invitation link opened while signed out comes back here after login (same-app paths only).
  const returnTo = typeof location.state?.returnTo === 'string' && /^\/(?!\/)/.test(location.state.returnTo)
    ? (location.state.returnTo as string)
    : null;

  const [loginStep, setLoginStep] = useState<'email' | 'password'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleAuthSuccess = (user: User) => {
    const sessionReady = login(user);
    if (returnTo) {
      // The page we return to needs the refreshed session, so wait for it (spec 6 invitation links).
      void Promise.resolve(sessionReady).finally(() => navigate(returnTo, { replace: true }));
    } else if (jobContext) {
      // Navigate back to the job they were trying to apply for
      navigate(`/jobs/${jobContext?._id}`);
    } else {
      navigate('/dashboard');
    }
  };

  const handleSignInFlow = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (loginStep === 'email') {
      // Step 1: Check if user exists
      setLoading(true)
      const {signedUp} = await axiosPost(`auth/candidate/check`,{ email},true);
      setLoading(false)
      if (!signedUp) {
        setError("No account found with this email. Please register.");
        return;
      }
      setLoginStep('password');
      
      // if (user.password) {
      //   setLoginStep('password');
      // } else {
      //   // User exists but has no password (Legacy user from before feature)
      //   setLoginStep('create-password');
      // }
    } else if (loginStep === 'password') {
      setLoading(true);
      const { user } = await axiosPost(`auth/candidate/login`, { email, password }, true);
      if (user) {
        handleAuthSuccess(user);
      } else {
        setError('Incorrect password.');
      }
      setLoading(false);
    }
  };

  // const handleQuickLogin = () => {
  //   setLoading(true);
  //   setTimeout(() => {
  //      // Check if Alex exists
  //      let user = getUserByEmail('alex.j@example.com');
  //      if (!user) {
  //         // Create if not exists (fallback)
  //         user = {
  //           name: "Alex Johnson",
  //           email: "alex.j@example.com",
  //           phone: "555-0101",
  //           targetDepartment: "Sales & Customer Management",
  //           password: "password123",
  //           assessments: []
  //         };
  //         addUser(user);
  //      } else if (!user.password) {
  //        // Ensure alex has password for subsequent logins
  //        updateUserPassword(user.email, "password123");
  //        user.password = "password123";
  //      }
  //      setLoading(false);
  //      handleAuthSuccess(user);
  //   }, 600);
  // };

  const renderTitle = () => {
    if (jobContext) return `Sign in to apply for ${jobContext.job_title}`;
    return 'Welcome back.';
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background/50 p-4">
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
          <CardDescription>Sign in to see your tests, certificates and applications.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSignInFlow} className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
            {loginStep === 'email' && (
              <div className="space-y-2">
                <Label htmlFor="login-email">Email address</Label>
                <Input
                  id="login-email"
                  type="email"
                  placeholder="john@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            )}

            {loginStep === 'password' && (
              <>
                <div className="p-3 bg-background rounded-md flex items-center justify-between mb-4">
                  <span className="text-sm text-foreground-secondary font-medium">{email}</span>
                  <button
                    type="button"
                    onClick={() => { setLoginStep('email'); setPassword(''); }}
                    className="text-xs text-primary hover:underline"
                  >
                    Change
                  </button>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">Password</Label>
                  <PasswordInput
                    id="login-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </>
            )}

            {error && <p className="text-sm text-destructive font-medium">{error}</p>}

            <Button type="submit" className="w-full mt-2 cursor-pointer" size="lg" disabled={loading}>
              {loading && <LoaderMark />}
              {loginStep === 'email' ? 'Find my account' : 'Sign in'}
            </Button>
          </form>

          {/* CTA — no account yet */}
          <div className="mt-6 border-t border-border pt-5 space-y-3 text-left">
            <p className="text-sm text-muted-foreground">Don't have an account yet?</p>
            <Button
              variant="outline"
              className="w-full text-primary border-border hover:bg-accent"
              onClick={() =>
                navigate('/register', jobContext ? { state: { job: jobContext } } : undefined)
              }
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Create a free account
            </Button>
          </div>

          {!jobContext && (
            <div className="mt-3">
              <Button variant="outline" size="sm" onClick={() => navigate('/jobs')} className="w-full">
                <Briefcase className="w-4 h-4 mr-2" /> View open jobs
              </Button>
            </div>
          )}

        </CardContent>
        {/* <CardFooter className="flex justify-center border-t border-border pt-6">
          <p className="text-xs text-muted-foreground">
            Administrator? <button className="text-primary hover:underline" onClick={() => navigate('/admin/login')}>Login here</button>
          </p>
        </CardFooter> */}
      </Card>
      </div>
      
      <div className="absolute bottom-4 text-left w-full">
         <p className="text-xs text-muted-foreground">
           Workervet · Candidate sign in
         </p>
      </div>
    </div>
  );
};
