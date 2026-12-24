// wv-ok-file words: "unlocked" is the API contract's field name, not interface copy
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosGet, axiosPost } from "../lib/api";
import { isOn } from "../lib/features";

/** spec 7 S4: `issued` is valid; `revoked` (withdrawn by Workervet) and `expired` are not. */
export type CertificateStanding = "issued" | "revoked" | "expired";

export interface MyCertificate {
  certificate_id: string;
  assessment_id: string;
  title: string;
  score?: number;
  traits: { skill_name: string; percentage: number }[];
  status: CertificateStanding;
  issued_at: string;
  valid_until: string;
}

/** GET assessment/certificates: the candidate's own. `unlocked`/`issued` list valid ones only. */
export interface CertificateAccess {
  unlocked: string[];
  issued?: Record<string, { certificate_id: string; issued_at: string; valid_until?: string }>;
  data?: MyCertificate[];
}

export const CERTIFICATES_KEY = ["certificate-access"];

export const useCertificateAccess = (enabled = true) =>
  useQuery({
    queryKey: CERTIFICATES_KEY,
    queryFn: async () => (await axiosGet(`assessment/certificates`, true)) as CertificateAccess,
    enabled: enabled && isOn("certificates"),
    retry: false,
    // An owner can revoke one at any time; pick that up when the candidate comes back.
    refetchOnWindowFocus: true,
  });

/** The certificate for one test attempt, whatever its standing. */
export const certificateFor = (access: CertificateAccess | undefined, assessmentId?: string) =>
  assessmentId ? access?.data?.find((c) => c.assessment_id === String(assessmentId)) ?? null : null;

/** Only when payments are on (they are off: the server answers 402). */
export const usePurchaseCertificate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assessmentId: string) =>
      axiosPost(`assessment/${encodeURIComponent(assessmentId)}/certificate/purchase`, {}, true),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CERTIFICATES_KEY }),
  });
};
