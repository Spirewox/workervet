import { FlatIcon, MapPin, Search, Share2, X, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { ShareJobModal } from "../ShareJobModal";
import { useJobs } from "../../hooks/useJobs";
import { useDepartments } from "../../hooks/useSettings";
import { IJob } from "../../interface/job.interface";
import {useEffect, useState} from "react"
import { useNavigate, useSearchParams } from "react-router-dom";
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

    const [view, setView] = useViewMode("jobs");
    const [params] = useSearchParams();
    const asked = params.get("search") ?? "";
    const [searchInput, setSearchInput] = useState(asked);
    const [search, setSearch] = useState(asked);

    // The search in the top bar arrives in the address.
    useEffect(() => {
        setSearchInput(asked);
        setSearch(asked);
    }, [asked]);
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
        <PageHead icon="jobs" label="Open roles" title="Job board.">
            Every role here hires on character. The test comes with the job.
        </PageHead>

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
                <div className="wv-toolbar__end">
                    <ViewToggle view={view} onChange={setView} />
                </div>
            </div>
        </div>

        {jobsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-60 rounded-card bg-card shadow-resting animate-pulse" />)}
            </div>
        ) : !jobs?.data?.length ? (
            <EmptyState
                figure={hasFilters ? "searching" : "jobs"}
                title={hasFilters ? "No jobs match." : "No open jobs today."}
                action={hasFilters && <Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
            >
                {hasFilters ? "Try another word or department." : "New roles are posted here. Take a test now and apply with your certificate when one opens."}
            </EmptyState>
        ) : view === "table" ? (
            <DataTable
                label="Open jobs"
                rows={jobs.data}
                rowKey={(j) => j._id!}
                columns={[
                    { key: "job", head: "Job", cell: (j) => (
                        <div className="flex items-center gap-3">
                            <FlatIcon name={departmentIcon((j.department as Department).department_name)} className="w-10 h-10" />
                            <button type="button" onClick={() => navigate(`/jobs/${j._id}`)} className="font-semibold text-foreground text-left hover:text-primary underline-offset-4 hover:underline">
                                {j.job_title}
                            </button>
                        </div>
                    ) },
                    { key: "department", head: "Department", cell: (j) => (j.department as Department).department_name },
                    { key: "location", head: "Location", cell: (j) => j.location || "—" },
                    { key: "salary", head: "Salary", cell: (j) => <span className="whitespace-nowrap tabular-nums">{j.salary_range || "—"}</span> },
                    { key: "actions", head: "Actions", actions: true, cell: (j) => (
                        <>
                            <JobAction job={j} busy={applyingJobId === j._id} onApply={handleApply} onTest={handleSelectDepartment} size="sm" />
                            <Button variant="outline" size="icon" className="size-9" aria-label={`Share ${j.job_title}`} onClick={() => setJobToShare(j)}>
                                <Share2 className="w-4 h-4" />
                            </Button>
                        </>
                    ) },
                ]}
                foot={<span>{jobs.meta?.total ?? jobs.data.length} open job{(jobs.meta?.total ?? jobs.data.length) === 1 ? "" : "s"}</span>}
            />
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {jobs?.data?.map(job => {
                const isCertified =  job?.is_certified;
                const dept = (job.department as Department).department_name;
                return (
                <article key={job._id} className="rounded-card bg-card p-6 shadow-resting hover:shadow-raised transition-shadow flex flex-col">
                    <div className="flex items-start gap-3">
                        <FlatIcon name={departmentIcon(dept)} className="w-10 h-10" />
                        <div className="min-w-0">
                            <h3 className="font-semibold text-foreground leading-tight">
                                <button type="button" onClick={() => navigate(`/jobs/${job._id}`)} className="text-left hover:text-primary underline-offset-4 hover:underline">
                                    {job.job_title}
                                </button>
                            </h3>
                            <p className="text-sm text-muted-foreground mt-1">{dept}</p>
                        </div>
                    </div>

                    <p className="text-sm text-foreground-secondary line-clamp-2 leading-relaxed mt-4">{job.job_description}</p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mt-4 mb-5">
                        {job.location && <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {job.location}</span>}
                        {job.salary_range && <span className="tabular-nums">{job.salary_range}</span>}
                    </div>

                    <div className="mt-auto border-t border-border pt-4 space-y-3">
                        <p className="text-sm text-muted-foreground">
                            {job.is_applied ? "Your application is on record." : isCertified ? "Your certificate covers this job." : "Pass the test, then apply."}
                        </p>
                        <div className="flex gap-2">
                            <JobAction job={job} busy={applyingJobId === job._id} onApply={handleApply} onTest={handleSelectDepartment} className="flex-1" />
                            <Button variant="outline" size="icon" aria-label={`Share ${job.job_title}`} onClick={() => setJobToShare(job)}>
                                <Share2 className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                </article>
                );
            })}
        </div>
        )}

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
        {jobToShare && <ShareJobModal job={jobToShare} onClose={() => setJobToShare(null)} />}
    </div>
  );
};

// One step at a time: the test, then the application, then nothing left to do.
const JobAction = ({ job, busy, onApply, onTest, size, className }: {
    job: IJob;
    busy: boolean;
    onApply: (job: IJob) => void;
    onTest: (dept: string) => void;
    size?: "sm";
    className?: string;
}) => {
    if (job.is_applied) return <Button variant="outline" size={size} className={className} disabled>Applied</Button>;
    if (job.is_certified) {
        return (
            <Button variant="outline" size={size} className={className} disabled={busy} onClick={() => onApply(job)}>
                {busy ? "Applying…" : "Apply"}
            </Button>
        );
    }
    return (
        <Button variant="outline" size={size} className={className} onClick={() => onTest((job.department as Department)._id)}>
            Take the test
        </Button>
    );
};
