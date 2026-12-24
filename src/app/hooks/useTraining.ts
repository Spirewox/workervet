// wv-ok-file words: "unlocked" is the API contract's field name, not interface copy
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosGet, axiosPost } from "../lib/api";
import { isOn } from "../lib/features";
import type { TrainingCourse } from "../lib/trainingContent";

/** One course an HR team published (spec 7 S4), with this candidate's progress. */
export interface TrainingCourseRow {
  course_id: string;
  skill_id: string;
  skill_name: string;
  title: string;
  started_at: string | null;
  completed_at: string | null;
  best_score: number | null;
}

/** GET training/access. While payments are off every published course is open. */
export interface TrainingAccess {
  payments: boolean;
  unlocked: string[];
  completed?: string[];
  courses: TrainingCourseRow[];
}

/** GET training/:key: the course as the candidate reads it. The questions come without their answers. */
export type ServerCourse = Omit<TrainingCourse, "quiz"> & {
  _id: string;
  skill_name: string;
  quiz: { id: string; question: string; options: string[] }[];
  completed_at: string | null;
  best_score: number | null;
};

export interface CourseCheckResult {
  passed: boolean;
  correct: number;
  total: number;
  score: number;
  pass_mark: number;
  completed_at: string | null;
  message: string;
}

export const TRAINING_ACCESS_KEY = ["training-access"];

export const useTrainingAccess = (enabled = true) =>
  useQuery({
    queryKey: TRAINING_ACCESS_KEY,
    queryFn: async () => (await axiosGet(`training/access`, true)) as TrainingAccess,
    enabled: enabled && isOn("training"),
    retry: false,
  });

/** Opening a course counts as starting it. Key: course id, trait id or trait name. */
export const useTrainingCourse = (key: string) =>
  useQuery({
    queryKey: ["training-course", key],
    enabled: !!key && isOn("training"),
    queryFn: async () => (await axiosGet(`training/${encodeURIComponent(key)}`, true)) as ServerCourse,
    retry: false,
  });

/** The closing questions are marked on the server; passing finishes the course and opens the trait's test. */
export const useCompleteTraining = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, answers }: { key: string; answers: number[] }) =>
      (await axiosPost(`training/${encodeURIComponent(key)}/complete`, { answers }, true)) as CourseCheckResult,
    onSuccess: (_r, { key }) => {
      void queryClient.invalidateQueries({ queryKey: TRAINING_ACCESS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["training-course", key] });
    },
  });
};
