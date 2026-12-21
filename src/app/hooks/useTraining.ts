// wv-ok-file words: "unlocked" is the API contract's field name, not interface copy
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosGet, axiosPost } from "../lib/api";
import { TrainingCourse } from "../lib/trainingContent";

// Fetches a training course for a character trait. The backend resolves the
// trait and returns the full course (description, video modules, resources,
// quiz). Callers fall back to the built-in content library when this is
// unavailable, so training keeps working without the endpoint.
const fetchTrainingCourse = async (skill: string) => {
  const response = await axiosGet(`training/${encodeURIComponent(skill)}`, true);
  return response as TrainingCourse;
};

export const useTrainingCourse = (skill: string) => {
  return useQuery({
    queryKey: ["training-course", skill],
    enabled: !!skill,
    queryFn: () => fetchTrainingCourse(skill),
    retry: false,
  });
};

// ---- Paywall: entitlements + purchase ----

export interface TrainingAccess {
  // Names (or ids) of the training courses this candidate has unlocked.
  unlocked: string[];
  // Those whose check they have passed.
  completed?: string[];
}

const fetchTrainingAccess = async () => {
  const response = await axiosGet(`training/access`, true);
  return response as TrainingAccess;
};

export const useTrainingAccess = () => {
  return useQuery({
    queryKey: ["training-access"],
    queryFn: fetchTrainingAccess,
    retry: false,
  });
};

const purchaseTraining = async (skill: string) => {
  return axiosPost(`training/${encodeURIComponent(skill)}/purchase`, {}, true);
};

export const usePurchaseTraining = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: purchaseTraining,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["training-access"] }),
  });
};

// The course check was passed, so the test on this trait is open.
const completeTraining = async (skill: string) => axiosPost(`training/${encodeURIComponent(skill)}/complete`, {}, true);

export const useCompleteTraining = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: completeTraining,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["training-access"] }),
  });
};

// Opens a test on one trait, taken after its training.
export const startTraitTest = (skill: string) => axiosPost(`assessment/candidate/traits/${encodeURIComponent(skill)}`, {}, true);
