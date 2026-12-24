import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosGet, axiosPatch, axiosPost } from "../lib/api";
import { emptyProfile, type CandidateProfile } from "../interface/profile.interface";

const fetchProfile = async () => {
  const response = await axiosGet(`users/candidate/profile`, true);
  return { ...emptyProfile(), ...(response as Partial<CandidateProfile>) };
};

export const useProfile = () => useQuery({ queryKey: ["my-profile"], queryFn: fetchProfile, retry: false });

export const useSaveProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profile: Partial<CandidateProfile>) => axiosPatch(`users/candidate/profile`, profile, true),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my-profile"] });
      void queryClient.invalidateQueries({ queryKey: ["whoami"] });
    },
  });
};

/** Sends a CV to the same place the registration form does. */
export const uploadCv = async (file: File) => {
  const form = new FormData();
  form.append("file", file);
  const { secure_url, file_name } = await axiosPost("uploads/cv", form, true);
  return { filename: file_name || file.name, url: secure_url as string };
};
