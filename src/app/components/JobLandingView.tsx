import React, { useState, useEffect,useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { JobPosting } from '../types';
import { getJobPostingById } from '../services/dataStore';
import { useAuth } from '../context/AuthContext';
import { ShareJobModal } from './ShareJobModal';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { 
  ShieldCheck,
  ArrowRight,
  MapPin,
  DollarSign,
  Clock,
  Share2,
  Loader2
} from 'lucide-react';
import { useJobs } from '../hooks/useJobs';
import { Department } from '../interface/settings.interface';
import { IJob } from '../interface/job.interface';
import { axiosPost } from '../lib/api';
import { toast } from 'react-toastify';
import { useQueryClient } from '@tanstack/react-query';
import { MY_APPLICATIONS_KEY, useMyApplications } from '../hooks/useMyApplications';
import { rememberAssessmentJob } from '../lib/assessmentJob';
import { ApplicationStatusChip, MY_APPLICATIONS_PATH } from './candidate/MyApplications';

export const JobLandingView: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const {data : jobs, isLoading : JobLoading, refetch: refetchJob} = useJobs(!!jobId,{job : jobId})
  const [showShare, setShowShare] = useState(false);
  const [startingAssessment, setStartingAssessment] = useState(false);
  const [applying, setApplying] = useState(false);
  // Outcomes learned from the server that the cached job may not reflect yet.
  const [applied, setApplied] = useState(false);
  const [needsAssessment, setNeedsAssessment] = useState(false);
  const [closed, setClosed] = useState(false);

  const job  = useMemo(()=> jobs?.data?.[0] as IJob,[jobs])
  const queryClient = useQueryClient();
  const isCandidate = user?.role === 'candidate';
  const { data: myApplications, isLoading: applicationsLoading } = useMyApplications(!!isCandidate);
  const application = myApplications?.find(a => a.job_id === jobId);
  if (JobLoading || (isCandidate && applicationsLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!job && application) {
    // Closed roles are hidden from the board, but the candidate still sees where their application stands.
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Closed</p>
        <h1 className="text-2xl font-bold text-slate-900">{application.job_title ?? 'This role'}</h1>
        <p className="text-slate-500 max-w-md">This role is no longer accepting applications. You applied on {application.applied_at ? new Date(application.applied_at).toLocaleDateString() : 'an earlier date'}.</p>
        <ApplicationStatusChip application={application} />
        <div className="flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={() => navigate(MY_APPLICATIONS_PATH)}>My applications</Button>
          <Button onClick={() => navigate('/jobs')}>Browse open roles</Button>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center space-y-4">
        <p className="text-slate-500">Job not found.</p>
        <Button onClick={() => navigate('/jobs')}>Back to Job Board</Button>
      </div>
    );
  }

  const isUserCertified = !!job.is_certified && !needsAssessment
  const isApplied = !!job.is_applied || applied || !!application
  const isClosed = job.is_active === false || closed

  const actionLabel = isClosed
      ? "Closed"
      : !user
        ? "Apply Now"
        : isApplied
          ? "Applied"
          : isUserCertified
            ? (applying ? "Submitting application..." : "Apply Now")
            : (startingAssessment ? "Starting assessment..." : "Take the assessment");
  const departmentName = (job.department as Department)?.department_name;

  const handleApply = async () => {
    if (!job._id) return;
    try {
      setApplying(true);
      await axiosPost('jobs/application', { job: job._id }, true);
      setApplied(true);
      toast.success(`Application submitted for ${job.job_title}`);
      refetchJob();
      queryClient.invalidateQueries({ queryKey: MY_APPLICATIONS_KEY });
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (/already applied/i.test(message)) {
        setApplied(true);
        toast.info('You have already applied for this job.');
      } else if (/assessment required/i.test(message)) {
        setNeedsAssessment(true);
        toast.error("You need to pass this department's assessment before applying.");
      } else if (/not available/i.test(message)) {
        setClosed(true);
        toast.error('This job is no longer accepting applications.');
      } else {
        toast.error(message || 'Failed to submit application');
      }
    } finally {
      setApplying(false);
    }
  };

  const handleAction = async() => {
    if (!user) {
        // Remember the job across sign-up/login and the assessment, so the result page can offer to apply.
        const deptId = typeof job.department === 'string' ? job.department : job.department?._id;
        if (job._id && deptId) rememberAssessmentJob({ jobId: job._id, departmentId: deptId, departmentName });
        // Redirect to login with job context
        navigate('/login', { state: { job } });
        return;
    }
    
    if (isClosed || isApplied) return;

    if (isUserCertified) {
        await handleApply();
        return;
    }

    const departmentId = typeof job.department === 'string'
      ? job.department
      : job.department?._id;
    if (!departmentId) {
      toast.error('This role is missing a department.');
      return;
    }

    try {
      setStartingAssessment(true);
      // Spec 3: the assessment page shows the start page; the attempt begins on its "Start" button.
      rememberAssessmentJob({ jobId: job._id!, departmentId, departmentName });
      navigate(`/assessment/${encodeURIComponent(departmentId)}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to start the assessment');
    } finally {
      setStartingAssessment(false);
    }
  };

  const handleBack = () => {
    // Navigate back to jobs or dashboard depending on where they likely came from
    // or just simply back to jobs list
    navigate('/jobs');
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans pt-24 pb-12 px-6">
      {/* Sticky Nav for consistency */}
       <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-100/50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
            <div className="w-6 h-6 bg-slate-900 rounded-md flex items-center justify-center">
                <ShieldCheck className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-semibold text-sm tracking-tight">Workervet</span>
          </div>
          <button onClick={handleBack} className="text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors flex items-center gap-1.5">
             <ArrowRight className="w-3 h-3 rotate-180" /> Back
          </button>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Header Section */}
        <div className="mb-10">
           <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-900 font-bold text-lg">
                  {(job.department as Department)?.department_name?.substring(0,2).toUpperCase()}
              </div>
              <Badge variant="secondary" className="bg-slate-100 text-slate-600 border-none px-3 py-1">{(job.department as Department)?.department_name}</Badge>
           </div>
           
           <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-slate-900 mb-6">{job.job_title}</h1>
           
           <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-500 font-medium">
              <span className="flex items-center gap-2"><MapPin className="w-4 h-4 text-slate-400" /> {job.location}</span>
              {job.salary_range && <span className="flex items-center gap-2"> {job.salary_range}</span>}
              <span className="flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" /> Posted {new Date(job.createdAt).toLocaleDateString()}</span>
           </div>
        </div>

        <div className="grid md:grid-cols-[1fr_280px] gap-12">
           <div className="space-y-10">
              <section>
                <h3 className="text-lg font-semibold text-slate-900 mb-4">About the role</h3>
                <p className="text-slate-600 leading-relaxed whitespace-pre-line text-lg">{job.job_description}</p>
              </section>

              {job?.requirements && (
                <section>
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">Requirements</h3>
                  <div className="text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50 rounded-2xl p-6 border border-slate-100">
                    {job.requirements}
                  </div>
                </section>
              )}
           </div>

           <div className="space-y-6">
              <div className="sticky top-24 space-y-6">
                <Button size="lg" onClick={handleAction} disabled={startingAssessment || applying || isClosed || (!!user && isApplied)} className="w-full h-12 text-base shadow-lg shadow-slate-200">
                    {actionLabel}
                </Button>
                
                <button 
                    onClick={() => setShowShare(true)}
                    className="w-full flex items-center justify-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors p-2 rounded-lg hover:bg-slate-50"
                >
                    <Share2 className="w-4 h-4" /> Share this role
                </button>

                {!isClosed && user && isApplied && (
                  <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <p className="text-xs font-semibold text-slate-900 uppercase tracking-wide">Your application</p>
                      {application && <ApplicationStatusChip application={application} />}
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      You've applied for this role. We'll update its status as the hiring team reviews it.
                    </p>
                    <button onClick={() => navigate(MY_APPLICATIONS_PATH)} className="mt-3 text-sm font-medium text-slate-900 underline underline-offset-4">
                      Track it in My applications
                    </button>
                  </div>
                )}

                {!isClosed && user && !isApplied && isUserCertified && (
                  <div className="bg-emerald-50/60 rounded-2xl p-5 border border-emerald-100">
                    <div className="flex items-start gap-3">
                      <ShieldCheck className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-emerald-900 uppercase tracking-wide mb-1">You're certified</p>
                        <p className="text-sm text-emerald-800/80 leading-relaxed">
                          You've passed the {departmentName ?? 'department'} assessment, so you can apply straight away.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {!isClosed && (!user || (!isApplied && !isUserCertified)) && (
                  <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-100/50">
                    <div className="flex items-start gap-3">
                      <ShieldCheck className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-blue-900 uppercase tracking-wide mb-1">Assessment required</p>
                        <p className="text-sm text-blue-700/80 leading-relaxed">
                          {user
                            ? `Pass the short ${departmentName ?? 'department'} skill assessment, then you can apply for this role.`
                            : `Applicants pass a short ${departmentName ?? 'department'} skill assessment before applying. If you're already certified, log in to apply.`}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {isClosed && (
                  <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200">
                    <p className="text-xs font-semibold text-slate-900 uppercase tracking-wide mb-1">Closed</p>
                    <p className="text-sm text-slate-600 leading-relaxed">This role is no longer accepting applications.</p>
                    {application && <ApplicationStatusChip application={application} className="mt-3" />}
                  </div>
                )}
              </div>
           </div>
        </div>
      </div>
      
      {showShare && <ShareJobModal job={job} onClose={() => setShowShare(false)} />}
    </div>
  );
};
