import { Briefcase, MapPin, Search, Share2, ShieldCheck, X } from "lucide-react";
import { useJobs } from "../../hooks/useJobs";
import { useDepartments } from "../../hooks/useSettings";
import { IJob } from "../../interface/job.interface";
import {useEffect, useState} from "react"
import { useNavigate } from "react-router-dom";
import { Department } from "../../interface/settings.interface";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { toast } from "react-toastify";
import { axiosPost } from "../../lib/api";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "../ui/pagination";

export const JobBoardPage = () => {
    const [page , setPage] = useState(1)
    const limit = 20
    const [jobToShare, setJobToShare] = useState<IJob | null>(null);
    const [applyingJobId, setApplyingJobId] = useState<string | null>(null);

    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [department, setDepartment] = useState("");

    const { data: departments } = useDepartments();

    // Debounce the search box so we don't refetch on every keystroke.
    useEffect(() => {
        const handle = setTimeout(() => setSearch(searchInput.trim()), 400);
        return () => clearTimeout(handle);
    }, [searchInput]);

    // Any filter change should send us back to the first page.
    useEffect(() => {
        setPage(1);
    }, [search, department]);

    const hasFilters = search !== "" || department !== "";

    const clearFilters = () => {
        setSearchInput("");
        setSearch("");
        setDepartment("");
    };

    const {data : jobs, isLoading : jobsLoading, refetch: refetchJobs} = useJobs(true,{page, limit, search: search || undefined, department: department || undefined})

    const totalPages = jobs?.meta?.totalPages || 1;

    // Function to generate an array of page numbers with ellipsis
    const getPageNumbers = () => {
        const pages = [];
        for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
        }
        return pages;
    };
    const navigate = useNavigate();
    const handleApply = async (job: IJob) => {
        if (!job._id) return;

        try {
            setApplyingJobId(job._id);
            await axiosPost('jobs/application', { job: job._id }, true);
            toast.success(`Application submitted for ${job.job_title}`);
            refetchJobs();
        } catch (error) {
            if (error instanceof Error) {
                toast.error(error.message);
                return;
            }

            toast.error('Failed to submit application');
        } finally {
            setApplyingJobId(null);
        }
    };

    const handleSelectDepartment = async (dept: string) => {
        try {
            await axiosPost(`assessment/candidate/departments/${dept}`,{},true)
            navigate(`/assessment/${encodeURIComponent(dept)}`);
        } catch (error) {
            toast.error(error.message)
        }
    };
  return (
    <div className="space-y-6">
        <div>
            <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">Open roles</p>
            <h1 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground mt-1">Job board.</h1>
            <p className="text-muted-foreground mt-2">Every role here hires on character. The test comes with the job.</p>
        </div>

        {/* Toolbar: search, then one chip per department */}
        <div className="space-y-3">
            <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search by title or keyword"
                    className="pl-9 h-10"
                />
            </div>
            <div className="wv-toolbar">
                <button type="button" className="wv-filter" aria-pressed={department === ""} onClick={() => setDepartment("")}>
                    All departments
                </button>
                {departments?.map((dept) => (
                    <button
                        key={dept._id}
                        type="button"
                        className="wv-filter"
                        aria-pressed={department === dept._id}
                        onClick={() => setDepartment(dept._id)}
                    >
                        {dept.department_name}
                    </button>
                ))}
                {hasFilters && (
                    <button type="button" className="wv-filter" onClick={clearFilters}>
                        <X className="w-3.5 h-3.5" /> Clear
                    </button>
                )}
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {jobs?.data?.length === 0 ? (
        <div className="text-left py-12 bg-white rounded-xl border border-dashed border-border col-span-full">
            <Briefcase className="w-12 h-12 text-muted-foreground mb-3" />
            <p className="text-muted-foreground mb-4">
                {hasFilters ? "No jobs match your filters." : "No open positions at the moment."}
            </p>
            {hasFilters && (
                <Button variant="outline" onClick={clearFilters}>
                    Clear filters
                </Button>
            )}
        </div>
        ) : (<>
            {jobs?.data?.map(job => {
                const isCertified =  job?.is_certified;
                return (
                <div 
                    key={job._id} 
                    className="group bg-white rounded-xl border border-border p-6 hover:border-border hover:shadow-xl transition-all duration-300 flex flex-col relative cursor-pointer"
                    onClick={() => navigate(`/jobs/${job._id}`)}
                >
                    <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-background flex items-center justify-center text-foreground font-bold text-sm border border-border">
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
                    
                    <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground mb-6">
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {job.location}</span>
                        {job.salary_range && <span className="flex items-center gap-1"> {job.salary_range}</span>}
                    </div>

                    <div className="mt-auto flex gap-3">
                        {
                        job.is_applied ? (
                            <Button
                                disabled 
                                onClick={(e) => { e.stopPropagation(); handleApply(job); }} 
                                className="flex-1 bg-primary hover:bg-primary-pressed"
                            >
                                Applied
                            </Button>
                        ) : isCertified ? (
                            <Button 
                            disabled={applyingJobId === job._id}
                            onClick={(e) => { e.stopPropagation(); handleApply(job); }} 
                            className="flex-1 bg-primary hover:bg-primary-pressed"
                            >
                            {applyingJobId === job._id ? 'Applying…' : 'Apply'}
                            </Button>
                        ) : (
                            <Button 
                            onClick={(e) => { e.stopPropagation(); handleSelectDepartment((job.department as Department)._id); }} 
                            variant="outline" 
                            className="flex-1 border-border text-primary hover:bg-accent"
                            >
                            Take the test
                            </Button>
                        )}
                        <Button 
                            variant="outline" 
                            size="icon" 
                            onClick={(e) => { e.stopPropagation(); setJobToShare(job); }}
                            className="shrink-0 border-border text-muted-foreground hover:text-foreground"
                        >
                            <Share2 className="w-4 h-4" />
                        </Button>
                    </div>
                    
                    {!isCertified && (
                        <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-foreground-secondary font-medium bg-muted py-1.5 rounded-md">
                            <ShieldCheck className="w-3 h-3" />
                            <span>The test comes first</span>
                        </div>
                    )}
                </div>
                );
            })}

            {totalPages > 1 && (
                <Pagination className="mt-6">
                <PaginationPrevious
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                />
                <PaginationContent>
                    {getPageNumbers().map((num) => (
                    <PaginationItem key={num}>
                        <PaginationLink
                        isActive={num === page}
                        onClick={() => setPage(num)}
                        >
                        {num}
                        </PaginationLink>
                    </PaginationItem>
                    ))}
                </PaginationContent>
                <PaginationNext
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                />
                </Pagination>
            )}
        </>
            

            
        )}
    </div>
    </div>
  );
};