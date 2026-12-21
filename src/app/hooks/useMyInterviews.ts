import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosGet, axiosPost } from "../lib/api";

export type InterviewReply = "waiting" | "coming" | "other_time" | "not_coming";

/** What the candidate is told about an interview. Notes and ratings are never sent here. */
export interface MyInterview {
  _id: string;
  job?: { job_title: string; employer_name?: string } | null;
  starts_at: string;
  minutes: number;
  /** Held on a link, or at an address. The link is empty until the HR team adds it. */
  held: "link" | "address";
  place: string;
  interviewer: string;
  extra?: string;
  call_number?: string;
  reply: InterviewReply;
  status: "scheduled" | "done" | "missed" | "cancelled";
}

const KEY = ["my-interviews"];

export const useMyInterviews = (enabled: boolean) =>
  useQuery({
    queryKey: KEY,
    queryFn: () => axiosGet("interviews/mine", true) as Promise<MyInterview[]>,
    enabled,
    // The dashboard works without this, so a server that cannot answer yet is not asked twice.
    retry: false,
  });

export const useReplyToInterview = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; reply: InterviewReply; note?: string }) =>
      axiosPost(`interviews/${id}/reply`, body, true),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
};
