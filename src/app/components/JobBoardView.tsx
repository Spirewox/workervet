import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { JobPosting } from '../types';
import { getJobPostings } from '../services/dataStore';
import { ShareJobModal } from './ShareJobModal';
import { 
  ShieldCheck, 
  Lock, 
  Sparkles, 
  Search, 
  MapPin, 
  DollarSign, 
  Share2 
} from 'lucide-react';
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
  const [jobToShare, setJobToShare] = useState<JobPosting | null>(null);
  
  const {data : jobs, isLoading : jobsLoading} = useJobs(true,{page, limit, search : searchTerm, department: department || undefined})
  const { data: departments } = useDepartments();
  const handleSelectJob = (id: string) => {
    navigate(`/jobs/${id}`);
  };

  const handleLogin = () => {
    navigate('/login');
  };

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
            <Lock className="w-3 h-3" /> Login
          </button>
        </div>
      </nav>

      {/* Hero Section - Framer Style */}
      <div className="pt-32 pb-16 px-6 max-w-7xl mx-auto text-left">
         <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-background border border-border text-[11px] font-medium text-foreground-secondary mb-8 uppercase tracking-wider">
            <Sparkles className="w-3 h-3 text-primary" />
            <span>Character, on record</span>
         </div>
         
         <h1 className="font-display font-extrabold text-h1 md:text-hero tracking-display leading-display text-foreground mb-6 delay-100">
            Hire for character,<br />
            <span className="text-primary">not just competence.</span>
         </h1>
         
         <p className="text-lg text-muted-foreground max-w-xl mb-10 leading-relaxed delay-200">
             Take the test, get certified for character, and apply with your
             certificate. Everyone who applies has already passed.
         </p>

         {/* Minimal Search */}
         <div className="max-w-md relative group animate-in fade-in zoom-in duration-700 delay-300">
             <div className="relative flex items-center">
                 <Search className="absolute left-4 w-5 h-5 text-muted-foreground pointer-events-none" />
                 <input 
                     type="text" 
                     placeholder="Search roles..." 
                     className="w-full pl-12 pr-4 py-4 bg-background border border-transparent hover:border-border focus:border-primary focus:bg-card rounded-control text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-4 focus:ring-ring/20 transition-all shadow-sm"
                     value={searchTerm}
                     onChange={(e) => setSearchTerm(e.target.value)}
                 />
             </div>
         </div>

         {/* One chip per department */}
         <div className="wv-toolbar mt-4">
             <button type="button" className="wv-filter" aria-pressed={department === ''} onClick={() => setDepartment('')}>
                 All departments
             </button>
             {departments?.map((dept) => (
                 <button key={dept._id} type="button" className="wv-filter" aria-pressed={department === dept._id}
                     onClick={() => setDepartment(dept._id)}>
                     {dept.department_name}
                 </button>
             ))}
         </div>
      </div>

      {/* Job Grid */}
      <main className="max-w-7xl mx-auto px-6 pb-24">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {jobs?.data?.length === 0 ? (
            <div className="col-span-full py-24 text-left">
               <div className="w-12 h-12 bg-background rounded-full flex items-center justify-center mb-4 text-muted-foreground">
                  <Search className="w-5 h-5" />
               </div>
               <p className="text-muted-foreground font-medium">No roles found matching "{searchTerm}"</p>
               <button 
                 onClick={() => setSearchTerm('')} 
                 className="mt-2 text-sm text-primary hover:text-primary font-medium"
               >
                 Clear filters
               </button>
            </div>
          ) : (
            jobs?.data?.map((job) => (
              <div 
                key={job?._id} 
                className="group bg-card rounded-card border border-border p-6 hover:border-border hover:shadow-raised transition-all duration-300 cursor-pointer flex flex-col items-start relative overflow-hidden"
                onClick={() => handleSelectJob(job._id)}
              >
                <div className="flex justify-between items-start w-full mb-4">
                  <div className="flex items-center gap-3">
                     <div className="w-10 h-10 rounded-lg bg-accent flex items-center justify-center text-primary font-bold text-sm border border-border">
                       {(job.department as Department).department_name.substring(0,2).toUpperCase()}
                     </div>
                     <div>
                       <h3 className="font-semibold text-foreground leading-tight group-hover:text-primary transition-colors">
                         {job.job_title}
                       </h3>
                       <p className="text-xs text-muted-foreground mt-0.5">{(job.department as Department).department_name}</p>
                     </div>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed mb-6 flex-1">
                  {job.job_description}
                </p>

                <div className="w-full flex items-center justify-between pt-4 border-t border-border mt-auto">
                   <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {job.location}
                      </span>
                      {job.salary_range && (
                        <span className="flex items-center gap-1">
                          {job.salary_range}
                        </span>
                      )}
                   </div>
                   <button 
                      onClick={(e) => { e.stopPropagation(); setJobToShare(job); }}
                      className="text-muted-foreground hover:text-foreground-secondary transition-colors"
                   >
                     <Share2 className="w-4 h-4" />
                   </button>
                </div>
              </div>
            ))
          )}
        </div>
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
