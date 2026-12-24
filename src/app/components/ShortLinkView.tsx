import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { fetchJobs } from "../hooks/useJobs";
import { jobCode, readCode } from "../lib/shortLink";
import { Loader } from "./brand/Loader";
import { EmptyState } from "./brand/EmptyState";
import { Button } from "./ui/button";

/** The job a short code stands for. Codes come from the ids, so the open jobs are read until one fits. */
const findJob = async (code: string) => {
  for (let page = 1, pages = 1; page <= pages; page++) {
    const found = await fetchJobs({ page, limit: 100 });
    const job = found.data?.find((j) => j._id && jobCode(j._id) === code);
    if (job) return job._id;
    pages = found.meta?.totalPages ?? 1;
  }
};

/** /j/7k2m9xq, the link printed on a job ad. It opens the job. */
export const ShortLinkView = () => {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState<{ job?: string; ended?: "none" | "failed" }>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setState({});
    findJob(readCode(code))
      .then((job) => { if (live) setState(job ? { job } : { ended: "none" }); })
      .catch(() => { if (live) setState({ ended: "failed" }); });
    return () => { live = false; };
  }, [code, attempt]);

  if (state.job) return <Navigate to={`/jobs/${state.job}`} replace />;
  if (!state.ended) return <Loader full label="Opening the job" />;
  const failed = state.ended === "failed";
  return (
    <main className="min-h-screen bg-background px-6 py-16">
      <div className="max-w-2xl mx-auto">
        <EmptyState
          figure="searching"
          title={failed ? "The job did not load." : "This job is not open."}
          action={failed
            ? <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
            : <Button onClick={() => navigate("/jobs")}>See open jobs</Button>}
        >
          {failed ? "Check your connection, then try again." : "It may have closed, or the link may have a letter wrong. Check it against the ad."}
        </EmptyState>
      </div>
    </main>
  );
};
