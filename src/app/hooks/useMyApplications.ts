import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "../lib/api";

/** Candidate-facing status from GET /jobs/applications/me (internal pipeline steps are folded). */
export type MyApplicationStatus = "under_review" | "interview" | "offer" | "hired" | "not_progressing";

export interface MyApplication {
  _id: string;
  job_id: string;
  job_title: string | null;
  job_is_open: boolean;
  department_id: string | null;
  department_name: string | null;
  applied_at: string | null;
  status: MyApplicationStatus;
  status_label: string;
}

export const MY_APPLICATIONS_KEY = ["my-applications"];

export const useMyApplications = (enabled: boolean) =>
  useQuery({
    queryKey: MY_APPLICATIONS_KEY,
    enabled,
    queryFn: async () => (await axiosGet("jobs/applications/me", true)).data as MyApplication[],
    retry: false,
    // Admins move applications along the pipeline; pick that up when the candidate comes back.
    refetchOnWindowFocus: true,
  });
