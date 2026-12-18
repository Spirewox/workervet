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
  if (JobLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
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
  const isApplied = !!job.is_applied || applied
  const isClosed = job.is_active === false || closed

  const actionLabel = isClosed
      ? "No longer accepting applications"
      : !user
        ? "Apply Now"
        : isApplied
          ? "Applied"
          : isUserCertified
            ? (applying ? "Submitting application..." : "Apply Now")
            : (startingAssessment ? "Starting assessment..." : "Take Assessment");

  const handleApply = async () => {
    if (!job._id) return;
    try {
      setApplying(true);
      await axiosPost('jobs/application', { job: job._id }, true);
      setApplied(true);
      toast.success(`Application submitted for ${job.job_title}`);
      refetchJob();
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
      await axiosPost(`assessment/candidate/departments/${departmentId}/`, {}, true);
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

                <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-100/50">
                    <div className="flex items-start gap-3">
                        <ShieldCheck className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
                        <div>
                            <p className="text-xs font-semibold text-blue-900 uppercase tracking-wide mb-1">Assessment Required</p>
                            <p className="text-sm text-blue-700/80 leading-relaxed">
                                You must complete a brief skill assessment to apply for this position.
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
