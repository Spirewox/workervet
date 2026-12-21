import { useAuth } from '../context/AuthContext';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IJob } from '../interface/job.interface';
import { getJobPostings } from '../services/dataStore';
import { ShareJobModal } from './ShareJobModal';
import { FlatIcon, Lock, MapPin, Search, Share2, jobIcon } from "./brand/icons";
import { DataTable } from "./brand/DataTable";
import { EmptyState } from "./brand/EmptyState";
import { Dropdown } from "./brand/Dropdown";
import { FilterPanel } from "./brand/FilterPanel";
import { LoadingCards } from "./brand/Loader";
import { ViewToggle, useViewMode } from "./brand/ViewToggle";
import { Button } from "./ui/button";
import hired from "../assets/illustration/hired.webp";
import { useJobs } from '../hooks/useJobs';
import { useDepartments } from '../hooks/useSettings';
import { Department } from '../interface/settings.interface';
import { Logo } from './Logo';

export const JobBoardView: React.FC = () => {
  const navigate = useNavigate();
  const [page , setPage] = useState(1)
  const limit = 20
  const [searchTerm, setSearchTerm] = useState('');
  const [department, setDepartment] = useState('');
  const [jobToShare, setJobToShare] = useState<IJob | null>(null);
  
  const {data : jobs, isLoading : jobsLoading} = useJobs(true,{page, limit, search : searchTerm, department: department || undefined})
  const { data: departments } = useDepartments();
  const [view, setView] = useViewMode('open-jobs');
  const hasFilters = searchTerm !== '' || department !== '';
  const clearFilters = () => { setSearchTerm(''); setDepartment(''); setPage(1); };
  const handleSelectJob = (id: string) => {
    navigate(`/jobs/${id}`);
  };

  const { user } = useAuth();
  const handleLogin = () => navigate(user ? '/dashboard' : '/login');

  return (
    <div className="min-h-screen bg-white text-foreground font-sans selection:bg-muted">
      {/* Navigation - Minimal */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
          <Logo className="h-6" />
          <button 
            onClick={handleLogin} 
            className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5"
          >
            {user ? "Your dashboard" : <><Lock className="w-3 h-3" /> Login</>}
          </button>
        </div>
      </nav>

      {/* Hero Section - Framer Style */}
      <div className="pt-28 pb-14 px-6 max-w-7xl mx-auto text-left grid gap-10 lg:grid-cols-[1fr_440px] lg:items-stretch">
        <div className="lg:py-8">
         <p className="text-label tracking-label uppercase font-semibold text-muted-foreground mb-4">Character, on record</p>
         
         <h1 className="font-display font-extrabold text-h1 md:text-hero tracking-display leading-display text-foreground mb-6 delay-100">
            Get hired for character,<br />
            <span className="text-primary">not just competence.</span>
         </h1>
         
         <p className="text-lg text-muted-foreground max-w-xl mb-10 leading-relaxed delay-200">
             Find a job, take its character test, and apply with your
             certificate. Employers see that you passed before they meet you.
         </p>

         {/* Minimal Search */}
         <div className="max-w-md relative group animate-in fade-in zoom-in duration-700 delay-300">
             <div className="relative flex items-center">
                 <Search className="absolute left-4 w-5 h-5 text-muted-foreground pointer-events-none" />
                 <input 
                     type="text" 
                     placeholder="Search jobs" 
                     className="w-full pl-12 pr-4 py-4 bg-background border border-transparent hover:border-border focus:border-primary focus:bg-card rounded-control text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-4 focus:ring-ring/20 transition-all shadow-sm"
                     value={searchTerm}
                     onChange={(e) => setSearchTerm(e.target.value)}
                 />
             </div>
         </div>

        </div>
        <div className="hidden lg:flex items-end justify-center rounded-card bg-(--wv-carbon) overflow-hidden px-6 pt-8">
          <img src={hired} alt="" className="w-[135%] max-w-none" />
        </div>
      </div>

      {/* Job Grid */}
      <main className="max-w-7xl mx-auto px-6 pb-24 space-y-6">
        <FilterPanel
          list="open-jobs"
          start={<h2 className="font-display font-extrabold text-h3 tracking-display">Open jobs.</h2>}
          end={<ViewToggle view={view} onChange={setView} />}
          applied={department ? [departments?.find((d) => d._id === department)?.department_name ?? "Department"] : []}
          onClear={() => setDepartment('')}
        >
          <label className="wv-filters__field max-w-sm"><span>Department</span>
              <Dropdown value={department} onChange={setDepartment}
                  options={[{ value: "", label: "All departments" }, ...(departments ?? []).map((d) => ({ value: d._id, label: d.department_name }))]} />
          </label>
        </FilterPanel>
        {jobsLoading ? (
          <LoadingCards count={6} label="Loading open jobs" />
        ) : !jobs?.data?.length ? (
          <EmptyState
            figure={hasFilters ? "searching" : "jobs"}
            title={hasFilters ? "No jobs match." : "No open jobs today."}
            action={hasFilters && <Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
          >
            {hasFilters ? "Try another word or department." : "New roles are posted here."}
          </EmptyState>
        ) : view === "table" ? (
          <DataTable
            label="Open jobs"
            rows={jobs.data}
            rowKey={(j) => j._id!}
            columns={[
              { key: "job", head: "Job", cell: (j) => (
                <div className="flex items-center gap-3">
                  <FlatIcon name={jobIcon(j)} className="w-10 h-10" />
                  <span className="font-semibold text-foreground">{j.job_title}</span>
                </div>
              ) },
              { key: "employer", head: "Employer", cell: (j) => j.employer_name || "—" },
              { key: "department", head: "Department", cell: (j) => (j.department as Department).department_name },
              { key: "location", head: "Location", cell: (j) => j.location || "—" },
              { key: "salary", head: "Salary", cell: (j) => <span className="whitespace-nowrap tabular-nums">{j.salary_range || "—"}</span> },
              { key: "actions", head: "Actions", actions: true, cell: (j) => (
                <>
                  <Button size="sm" variant="outline" onClick={() => handleSelectJob(j._id!)}>View job</Button>
                  <Button size="icon" variant="outline" className="size-9" aria-label={`Share ${j.job_title}`} onClick={() => setJobToShare(j)}>
                    <Share2 className="w-4 h-4" />
                  </Button>
                </>
              ) },
            ]}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {jobs.data.map((job) => {
              const dept = (job.department as Department).department_name;
              return (
                <article key={job._id} className="rounded-card bg-card p-6 shadow-resting hover:shadow-raised transition-shadow flex flex-col">
                  <div className="flex items-start gap-3">
                    <FlatIcon name={jobIcon(job)} className="w-10 h-10" />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-foreground leading-tight">{job.job_title}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{[job.employer_name, dept].filter(Boolean).join(", ")}</p>
                    </div>
                  </div>
                  <p className="text-sm text-foreground-secondary line-clamp-2 leading-relaxed mt-4">{job.job_description}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mt-4 mb-5">
                    {job.location && <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {job.location}</span>}
                    {job.salary_range && <span className="tabular-nums">{job.salary_range}</span>}
                  </div>
                  <div className="mt-auto border-t border-border pt-4 flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => handleSelectJob(job._id!)}>View job</Button>
                    <Button variant="outline" size="icon" aria-label={`Share ${job.job_title}`} onClick={() => setJobToShare(job)}>
                      <Share2 className="w-4 h-4" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-border py-12 text-left">
         <p className="text-muted-foreground text-sm">© {new Date().getFullYear()} Workervet. All rights reserved.</p>
      </footer>

      {jobToShare && (
        <ShareJobModal job={jobToShare} onClose={() => setJobToShare(null)} />
      )}
    </div>
  );
};
