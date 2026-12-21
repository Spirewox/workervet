import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "../lib/api";
import type { TestQuestion } from "../components/AssessmentRunner";

export interface CandidateAssessment {
  assessment_id: string;
  department_id?: string;
  department_name?: string;
  /** Set when the test is on one trait, taken after its training. */
  skill_name?: string;
  expires_at: Date | null;
  total_questions: number;
  questions: TestQuestion[];
}

const fetchCandidateAssessment = async (id: string) => {
  const response = await axiosGet(`assessment/${id}`, true);
  return response as CandidateAssessment;
};

export const useCandidateAssessment = (id: string) => {
  return useQuery({
    queryKey: ["candidate-assessment", id],
    enabled: !!id,
    queryFn: () => fetchCandidateAssessment(id),
    retry: false,
    // The questions must not change under a candidate who is answering them,
    // and a new test must not start from the last one's.
    staleTime: Infinity,
    gcTime: 0,
  });
};
