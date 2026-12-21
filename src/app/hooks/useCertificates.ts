// wv-ok-file words: "unlocked" is the API contract's field name, not interface copy
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosGet, axiosPost } from "../lib/api";

// Certificates the candidate has paid for, keyed by assessment id.
export interface CertificateAccess {
  unlocked: string[];
  /** The number and date of each one, so every copy of a certificate agrees. */
  issued?: Record<string, { certificate_id: string; issued_at: string }>;
}

const fetchCertificateAccess = async () => {
  const response = await axiosGet(`assessment/certificates`, true);
  return response as CertificateAccess;
};

export const useCertificateAccess = () => {
  return useQuery({
    queryKey: ["certificate-access"],
    queryFn: fetchCertificateAccess,
    retry: false,
  });
};

// One certificate for all the traits passed in a test.
const purchaseCertificate = async (assessmentId: string) => {
  return axiosPost(`assessment/${encodeURIComponent(assessmentId)}/certificate/purchase`, {}, true);
};

export const usePurchaseCertificate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: purchaseCertificate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["certificate-access"] }),
  });
};
