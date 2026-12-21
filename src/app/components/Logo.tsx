// Workervet logo — always the brand file, never typed text or a drawn mark.
import primary from "@/wv/logo/primary.svg";
import symbol from "@/wv/logo/png/symbol.png";

// The symbol alone (auth pages, favicons-in-page).
export const LogoMark = ({ className = "h-8" }: { className?: string }) => (
  <img src={symbol} alt="Workervet" className={className} />
);

// The full lockup. `sub` renders a small qualifier beside the name.
export const Logo = ({
  className = "h-7",
  sub,
}: {
  className?: string;
  /** Kept for old call sites; the lockup is one file now. */
  markClass?: string;
  textClass?: string;
  sub?: string;
}) => (
  <span className="inline-flex items-center gap-2">
    <img src={primary} alt="Workervet" className={className} />
    {sub && (
      <span className="text-label tracking-label uppercase font-semibold text-muted-foreground">
        {sub}
      </span>
    )}
  </span>
);
