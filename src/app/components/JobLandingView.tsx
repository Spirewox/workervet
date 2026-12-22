import React, { useState, useEffect,useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { JobPosting } from '../types';
import { getJobPostingById } from '../services/dataStore';
import { useAuth } from '../context/AuthContext';
import { ShareJobModal } from './ShareJobModal';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Check, ShieldCheck, ArrowRight, MapPin, DollarSign, Clock, Share2, FlatIcon, jobIcon } from "./brand/icons";
import { Loader } from './brand/Loader';
import { requirementPoints } from '../lib/requirements';
import { useJobs } from '../hooks/useJobs';
import { Department } from '../interface/settings.interface';
import { IJob } from '../interface/job.interface';
import { axiosPost } from '../lib/api';
import { toast } from 'react-toastify';
import { Logo } from './Logo';

export const JobLandingView: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const {data : jobs, isLoading : JobLoading} = useJobs(!!jobId,{job : jobId})
  const [showShare, setShowShare] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);

  const job  = useMemo(()=> jobs?.data?.[0] as IJob,[jobs])
  if (JobLoading) {
    return (
      <Loader full label="Opening the job" />
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center space-y-4">
        <p className="text-muted-foreground">Job not found.</p>
        <Button onClick={() => navigate('/jobs')}>Back to Job Board</Button>
      </div>
    );
  }

  const isUserCertified = job.is_certified
  const isApplied = applied || !!job.is_applied

  const actionLabel = !user
      ? "Apply with your certificate"
      : isApplied
        ? "Applied"
        : isUserCertified
          ? (applying ? "Sending your application..." : "Apply with your certificate")
          : "Take the test";

  const handleAction = async() => {
    if (!user) {
        // Not logged in — prompt to register; registration starts the exam.
        navigate('/register', { state: { job } });
        return;
    }

    if (isUserCertified) {
        if (isApplied || applying) return;
        try {
            setApplying(true);
            await axiosPost('jobs/application', { job: job._id }, true);
            toast.success(`Your application for ${job.job_title} is sent.`);
            setApplied(true);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Your application was not sent. Try again.");
        } finally {
            setApplying(false);
        }
    } else {
        try {
            await axiosPost(`assessment/candidate/departments/${(job.department as Department)._id}/`,{},true)
            navigate(`/assessment/${encodeURIComponent((job.department as Department)._id )}`);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "The test did not open. Try again.");
        }
    }
  };

  const handleBack = () => {
    // Navigate back to jobs or dashboard depending on where they likely came from
    // or just simply back to jobs list
    navigate('/jobs');
  };

  return (
    <div className="min-h-screen bg-white text-foreground font-sans pt-24 pb-12 px-6">
      {/* Sticky Nav for consistency */}
       <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
          <div className="cursor-pointer" onClick={() => navigate('/')}>
            <Logo className="h-6" />
          </div>
          <button onClick={handleBack} className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5">
             <ArrowRight className="w-3 h-3 rotate-180" /> Back
          </button>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto">
        {/* Header Section */}
        <div className="mb-10">
           <div className="flex items-center gap-3 mb-6">
              <FlatIcon name={jobIcon(job)} className="w-12 h-12" />
              <Badge variant="secondary" className="bg-muted text-foreground-secondary border-none px-3 py-1">{(job.department as Department)?.department_name}</Badge>
              {job.employer_name && <p className="font-semibold text-foreground">{job.employer_name}</p>}
           </div>
           
           <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground mb-6">{job.job_title}</h1>
           
           <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground font-medium">
              <span className="flex items-center gap-2"><MapPin className="w-4 h-4 text-muted-foreground" /> {job.location}</span>
              {job.salary_range && <span className="flex items-center gap-2"> {job.salary_range}</span>}
              {job.createdAt && !isNaN(new Date(job.createdAt).getTime()) && (
                <span className="flex items-center gap-2"><Clock className="w-4 h-4 text-muted-foreground" /> Posted {new Date(job.createdAt).toLocaleDateString()}</span>
              )}
           </div>
        </div>

        <div className="grid md:grid-cols-[1fr_280px] gap-12">
           <div className="space-y-10">
              <section>
                <h3 className="text-lg font-semibold text-foreground mb-4">About the role</h3>
                <p className="text-foreground-secondary leading-relaxed whitespace-pre-line text-lg">{job.job_description}</p>
              </section>

              {requirementPoints(job.requirements).length > 0 && (
                <section>
                  <h3 className="text-lg font-semibold text-foreground mb-4">Requirements</h3>
                  <ul className="rounded-card bg-background p-6 space-y-3">
                    {requirementPoints(job.requirements).map((point) => (
                      <li key={point} className="flex items-start gap-3 text-foreground-secondary leading-relaxed"><Check className="w-5 h-5 text-primary mt-0.5" />{point}</li>
                    ))}
                  </ul>
                </section>
              )}
           </div>

           <div className="space-y-6">
              <div className="sticky top-24 space-y-6">
                <Button size="lg" onClick={handleAction} disabled={applying || isApplied} className="w-full h-12 text-base shadow-raised">
                    {actionLabel}
                </Button>
                
                <button 
                    onClick={() => setShowShare(true)}
                    className="w-full flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors p-2 rounded-lg hover:bg-background"
                >
                    <Share2 className="w-4 h-4" /> Share this role
                </button>

                <div className="bg-accent/50 rounded-xl p-5 border border-border/50">
                    <div className="flex items-start gap-3">
                        <ShieldCheck className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                        <div>
                            <p className="text-xs font-semibold text-accent-foreground uppercase tracking-wide mb-1">The test comes first</p>
                            <p className="text-sm text-primary/80 leading-relaxed">
                                You take the character test before you apply. It is timed, and tab switches are recorded.
                            </p>
                        </div>
                    </div>
                </div>
              </div>
           </div>
        </div>
      </div>
      
      {showShare && <ShareJobModal job={job} onClose={() => setShowShare(false)} />}
    </div>
  );
};
