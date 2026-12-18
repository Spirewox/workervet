import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosGet, axiosPost } from "../lib/api";
import { MY_APPLICATIONS_KEY } from "./useMyApplications";

/** Spec 6: invitations from the hiring team (GET /invitations/me). */
export type InvitationType = "apply" | "interview";
export type InvitationStatus = "pending" | "accepted" | "declined" | "expired";

export interface MyInvitation {
  _id: string;
  type: InvitationType;
  status: InvitationStatus;
  message: string | null;
  expires_at: string;
  createdAt: string;
  responded_at: string | null;
  from: string;
  application_id: string | null;
  job: {
    _id: string;
    job_title: string;
    department_id: string;
    department_name: string | null;
    is_open: boolean;
  } | null;
}

export const MY_INVITATIONS_KEY = ["my-invitations"];

export const useMyInvitations = (enabled: boolean) =>
  useQuery({
    queryKey: MY_INVITATIONS_KEY,
    enabled,
    queryFn: async () => (await axiosGet("invitations/me", true)) as { data: MyInvitation[]; pending: number },
    retry: false,
    refetchOnWindowFocus: true,
  });

const useRefreshAfterAnswer = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: MY_INVITATIONS_KEY });
    queryClient.invalidateQueries({ queryKey: MY_APPLICATIONS_KEY });
    queryClient.invalidateQueries({ queryKey: ["jobs"] });
  };
};

export const useAcceptInvitation = () => {
  const refresh = useRefreshAfterAnswer();
  return useMutation({
    mutationFn: async (vars: { id: string; availability?: string }) =>
      (await axiosPost(`invitations/${vars.id}/accept`, { availability: vars.availability || undefined }, true)) as {
        invitation_id: string;
        status: "accepted";
        application_id: string | null;
        application_status: string;
      },
    onSettled: refresh,
  });
};

export const useDeclineInvitation = () => {
  const refresh = useRefreshAfterAnswer();
  return useMutation({
    mutationFn: async (vars: { id: string; reason?: string }) =>
      (await axiosPost(`invitations/${vars.id}/decline`, { reason: vars.reason || undefined }, true)) as {
        invitation_id: string;
        status: "declined";
      },
    onSettled: refresh,
  });
};
