import { useNavigate } from "react-router-dom";
import { UserRoundPen, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { CandidateProfile, missingProfileFields, PROFILE_CHECKS } from "../../lib/profileOptions";
import { Button } from "../ui/button";

const DISMISS_KEY = "wv_profile_nudge_dismissed";

const readDismissed = () => {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
};

/** "Complete your profile" banner on the candidate dashboard; hidden once every fact is filled in. */
export const ProfileNudge = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(readDismissed);

  if (!user || dismissed) return null;
  const missing = missingProfileFields(user as unknown as CandidateProfile);
  if (!missing.length) return null;

  const done = PROFILE_CHECKS.length - missing.length;
  const pct = Math.round((done / PROFILE_CHECKS.length) * 100);
  const list =
    missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}`;

  return (
    <section
      aria-label="Complete your profile"
      className="relative rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="mt-0.5 h-9 w-9 shrink-0 rounded-full bg-white border border-indigo-200 flex items-center justify-center">
          <UserRoundPen className="h-4 w-4 text-indigo-600" />
        </div>
        <div className="min-w-0 pr-6 sm:pr-0">
          <p className="font-semibold text-slate-900">Complete your profile</p>
          <p className="text-sm text-slate-600 mt-0.5">
            Recruiters filter candidates by these facts. Add your {list}.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <div
              className="h-1.5 w-40 max-w-full rounded-full bg-indigo-100 overflow-hidden"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Profile completeness"
            >
              <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-xs text-slate-500">{pct}% complete</span>
          </div>
        </div>
      </div>
      <Button className="shrink-0 w-full sm:w-auto" onClick={() => navigate("/dashboard/profile")}>
        Complete profile
      </Button>
      <button
        type="button"
        onClick={() => {
          setDismissed(true);
          try {
            sessionStorage.setItem(DISMISS_KEY, "1");
          } catch {
            /* storage unavailable: dismiss for this render only */
          }
        }}
        className="absolute right-2 top-2 rounded-md p-1.5 text-slate-400 hover:text-slate-700 hover:bg-white/70"
        aria-label="Hide for now"
      >
        <X className="h-4 w-4" />
      </button>
    </section>
  );
};
