// wv-ok-file words: "unlocked" below is the API contract's field name, not interface copy
import { useState } from "react";
import { toast } from "react-toastify";
import { Award, CreditCard, Download } from "../brand/icons";
import { LoaderMark } from "../brand/Loader";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useAuth } from "../../context/AuthContext";
import { useCertificateAccess, usePurchaseCertificate } from "../../hooks/useCertificates";
import { CERTIFICATE_PRICE, formatPrice } from "../../lib/trainingContent";
import { generateCertificatePdf } from "../../lib/certificate";
import { inWords, passedTraits, type TraitScore } from "../../lib/traits";
import { CertificatePreview } from "./CertificatePreview";

/**
 * One certificate for the traits a candidate passed in a test. They see it
 * first, then buy it, then download it as a PDF. Nothing is offered when no
 * trait was passed.
 */
export const CertificateAction = ({ assessmentId, testName, traits, className, size, variant = "outline" }: {
  assessmentId: string;
  testName: string;
  traits?: TraitScore[];
  className?: string;
  size?: "default" | "sm" | "lg";
  variant?: "default" | "outline";
}) => {
  const { user } = useAuth();
  const { data: access } = useCertificateAccess();
  const purchase = usePurchaseCertificate();
  const [open, setOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);

  const passed = passedTraits(traits);
  if (!passed.length) return null;

  const owned = !!access?.unlocked?.includes(assessmentId);
  const record = access?.issued?.[assessmentId];
  const certificate = {
    name: user?.full_name || "Candidate",
    traits: passed,
    source: testName,
    kind: "test" as const,
    certId: record?.certificate_id ?? `WV-${assessmentId.replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase()}`,
    issued: record ? new Date(record.issued_at) : new Date(),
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

  const buy = () =>
    purchase.mutate(assessmentId, {
      onSuccess: () => toast.success("Your certificate is ready."),
      onError: (e) => toast.error(e instanceof Error ? e.message : "The payment did not go through. Try again."),
    });

  const names = inWords(passed.map((t) => t.skill_name));
  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={() => setOpen(true)}>
        <Award className="w-4 h-4" />
        {owned ? "Your certificate" : `Get your certificate · ${formatPrice(CERTIFICATE_PRICE)}`}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{owned ? "Your certificate." : "One certificate for what you passed."}</DialogTitle>
            <DialogDescription>
              {names}, from the {testName} test. It is digital: a PDF to download, print or send with an application.
            </DialogDescription>
          </DialogHeader>
          <CertificatePreview {...certificate} specimen={!owned} />
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {owned ? `Certificate ${certificate.certId}.` : "Paid once. Download it as often as you need."}
            </p>
            {owned ? (
              <Button onClick={() => void download()} disabled={drawing}>
                {drawing ? <LoaderMark /> : <Download className="w-4 h-4" />} {drawing ? "Preparing the PDF" : "Download the PDF"}
              </Button>
            ) : (
              <Button onClick={buy} disabled={purchase.isPending}>
                {purchase.isPending ? <LoaderMark /> : <CreditCard className="w-4 h-4" />}
                {purchase.isPending ? "Taking payment" : `Pay ${formatPrice(CERTIFICATE_PRICE)}`}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
