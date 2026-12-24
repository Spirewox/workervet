import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosGet, axiosPost } from "../lib/api";
import { isOn } from "../lib/features";

export type InterviewReply = "waiting" | "coming" | "other_time" | "not_coming";

/** What the candidate is told about an interview (spec 7 S2). Notes and ratings are never sent here. */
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
  created_at?: string | null;
  updated_at?: string | null;
}

export const MY_INTERVIEWS_KEY = ["my-interviews"];

export const useMyInterviews = (enabled: boolean) =>
  useQuery({
    queryKey: MY_INTERVIEWS_KEY,
    queryFn: () => axiosGet("interviews/mine", true) as Promise<MyInterview[]>,
    enabled: enabled && isOn("interviews"),
    retry: false,
    // The HR team moves interviews; pick that up when the candidate comes back.
    refetchOnWindowFocus: true,
  });

export const useReplyToInterview = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; reply: Exclude<InterviewReply, "waiting">; note?: string }) =>
      axiosPost(`interviews/${id}/reply`, body, true) as Promise<MyInterview>,
    onSuccess: (updated) => {
      // Write the server's answer straight in, so the notification turns at once.
      client.setQueryData<MyInterview[]>(MY_INTERVIEWS_KEY, (list) =>
        list?.map((i) => (i._id === updated?._id ? { ...i, ...updated } : i)));
      void client.invalidateQueries({ queryKey: MY_INTERVIEWS_KEY });
    },
  });
};
