import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "../lib/api";
import { RetakeStatus } from "../lib/retake";

export interface CandidateAssessment {
    assessment_id: string,
    department_id: string,
    department_name: string,
    started_at?: string | null,
    expires_at: Date | string | null,
    server_now?: string,
    total_questions: number,
    questions: {
      index : number,
      question_id: string,
      question_text: string,
      options: { _id?: string; content: string }[],
      skill : string,
      scenario : string,
      time_seconds?: number,
    }[],
}

/** Spec 3: what the start page shows. Loading it never starts an attempt. */
export interface AssessmentStartStatus {
  department_id: string;
  department_name: string;
  ready: boolean;
  question_count: number;
  pass_mark: number;
  estimated_minutes: number;
  retake: RetakeStatus;
  in_progress: { assessment_id: string; expires_at: string } | null;
  last_attempt: {
    status: string;
    result: string;
    percentage: number;
    pass_mark: number | null;
    submitted_at: string | null;
  } | null;
}

const fetchCandidateAssessment = async (id : string) => {
  const response = await axiosGet(`assessment/${id}`, true);
  return response as CandidateAssessment;
};

export const candidateAssessmentKey = (id?: string) => ["candidate-assessment", id];
export const assessmentStatusKey = (id?: string) => ["assessment-start-status", id];

/** The attempt in progress (404 when there is none). */
export const useCandidateAssessment= (id : string | undefined, enabled = true) => {
  return useQuery({
    queryKey: candidateAssessmentKey(id),
    enabled : !!id && enabled,
    queryFn: ()=>fetchCandidateAssessment(id!),
    retry : false,
    refetchOnWindowFocus: false,
  });
};

export const useAssessmentStartStatus = (id: string | undefined) => {
  return useQuery({
    queryKey: assessmentStatusKey(id),
    enabled: !!id,
    queryFn: async () => (await axiosGet(`assessment/candidate/departments/${id}/status`, true)) as AssessmentStartStatus,
    retry: false,
    refetchOnWindowFocus: false,
  });
};
