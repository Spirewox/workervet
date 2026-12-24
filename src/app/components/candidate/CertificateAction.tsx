import { useState } from "react";
import { toast } from "react-toastify";
import { Award, Download } from "../brand/icons";
import { LoaderMark } from "../brand/Loader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useAuth } from "../../context/AuthContext";
import { certificateFor, useCertificateAccess, type MyCertificate } from "../../hooks/useCertificates";
import { generateCertificatePdf, issuedOn } from "../../lib/certificate";
import { isOn } from "../../lib/features";
import { inWords } from "../../lib/traits";
import { CertificatePreview } from "./CertificatePreview";

/** How a certificate stands, said so a revoked or expired one never reads as valid. */
export const CertificateStanding = ({ certificate, className }: { certificate: MyCertificate; className?: string }) => {
  if (certificate.status === "revoked") {
    return (
      <div className={className} role="status">
        <Badge variant="destructive">Certificate revoked</Badge>
        <p className="mt-2 text-sm text-foreground-secondary">
          Workervet withdrew certificate {certificate.certificate_id}. It is not valid and cannot be downloaded.
        </p>
      </div>
    );
  }
  if (certificate.status === "expired") {
    return (
      <div className={className} role="status">
        <Badge variant="warning">Certificate expired</Badge>
        <p className="mt-2 text-sm text-foreground-secondary">
          Certificate {certificate.certificate_id} was valid until {issuedOn(new Date(certificate.valid_until))}. It is no longer valid.
        </p>
      </div>
    );
  }
  return null;
};

/**
 * The certificate for one test, issued free when the test is passed (spec 7 S4). A valid one can be
 * seen and downloaded as a PDF; a revoked or expired one says so and offers nothing. Payments are off,
 * so nothing is ever sold here.
 */
export const CertificateAction = ({ assessmentId, testName, className, size, variant = "outline" }: {
  assessmentId: string;
  testName: string;
  className?: string;
  size?: "default" | "sm" | "lg";
  variant?: "default" | "outline";
}) => {
  const { user } = useAuth();
  const { data: access } = useCertificateAccess(!!user?._id);
  const [open, setOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);

  if (!isOn("certificates")) return null;
  const cert = certificateFor(access, assessmentId);
  if (!cert) return null;
  if (cert.status !== "issued") return <CertificateStanding certificate={cert} className={className} />;

  const certificate = {
    name: user?.full_name || "Candidate",
    traits: cert.traits,
    source: cert.title || testName,
    kind: "test" as const,
    certId: cert.certificate_id,
    issued: new Date(cert.issued_at),
  };

  const download = async () => {
    try {
      setDrawing(true);
      await generateCertificatePdf(certificate);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The certificate did not download. Try again.");
    } finally {
      setDrawing(false);
    }
  };

  const names = cert.traits.length ? inWords(cert.traits.map((t) => t.skill_name)) : "Your result";
  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={() => setOpen(true)}>
        <Award className="w-4 h-4" /> Your certificate
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Your certificate.</DialogTitle>
            <DialogDescription>
              {names}, from the {certificate.source} test. Valid until {issuedOn(new Date(cert.valid_until))}. Download it, print it or send it with an application.
            </DialogDescription>
          </DialogHeader>
          <CertificatePreview {...certificate} />
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-sm text-muted-foreground">Certificate {cert.certificate_id}.</p>
            <Button onClick={() => void download()} disabled={drawing}>
              {drawing ? <LoaderMark /> : <Download className="w-4 h-4" />} {drawing ? "Preparing the PDF" : "Download the PDF"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
