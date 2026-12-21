import { Facebook, Linkedin } from "lucide-react";
import { Mail } from "./brand/icons";
import { CopyField } from "./brand/CopyField";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { shortJobLink } from "../lib/shortLink";
import type { IJob } from "../interface/job.interface";

const XMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4l11.500 16H20L8.500 4zM4.500 20l6.200-6.900M19.500 4l-6.200 6.900" /></svg>
);

/** Passes a job on: its short link, or straight to where it will be posted. */
export const ShareJobModal = ({ job, onClose }: { job: IJob; onClose: () => void }) => {
  const url = shortJobLink(window.location.origin, job._id ?? "");
  const link = encodeURIComponent(url);
  const words = `${job.job_title}${job.location ? `, ${job.location}` : ""}. Take the Workervet test, then apply with your certificate.`;
  const places = [
    { name: "LinkedIn", icon: Linkedin, href: `https://www.linkedin.com/sharing/share-offsite/?url=${link}` },
    { name: "X", icon: XMark, href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(words)}&url=${link}` },
    { name: "Facebook", icon: Facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${link}` },
    { name: "Email", icon: Mail, href: `mailto:?subject=${encodeURIComponent(`A job for you: ${job.job_title}`)}&body=${encodeURIComponent(`${words}\n\n${url}`)}` },
  ];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="rounded-card bg-card gap-5">
        <div className="pr-8">
          <DialogTitle className="font-display font-extrabold text-h4 tracking-display">Share this job.</DialogTitle>
          <DialogDescription className="mt-2 text-foreground-secondary">{[job.job_title, job.location].filter(Boolean).join(", ")}</DialogDescription>
        </div>
        <CopyField label="Link to the job" url={url} />
        <div className="grid grid-cols-2 gap-3">
          {places.map(({ name, icon: Mark, href }) => (
            <Button key={name} asChild variant="outline">
              <a href={href} target="_blank" rel="noopener noreferrer"><Mark className="w-4 h-4" /> {name}</a>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};
