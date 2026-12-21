import { useState } from "react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { useProfile, useSaveProfile } from "../../hooks/useProfile";
import { PHONE_HELP, fullPhone } from "../../lib/phone";
import { Icon } from "../brand/icons";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

/** Asks for a phone number when there is none on record that can be called. Gone once one is saved. */
export const PhonePrompt = () => {
  const { user } = useAuth();
  // Nothing is asked until the profile has loaded: it may hold the number already.
  const { data: profile } = useProfile();
  const save = useSaveProfile();
  const [typed, setTyped] = useState<string>();
  const [wrong, setWrong] = useState(false);

  const onRecord = profile?.phone?.trim() || user?.phone?.trim() || "";
  if (!user || !profile || fullPhone(onRecord)) return null;
  const phone = typed ?? onRecord;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const number = fullPhone(phone);
    setWrong(!number);
    if (!number) return document.getElementById("prompt-phone")?.focus();
    save.mutate({ phone: `+${number}` }, {
      onSuccess: () => { toast.success("Phone number saved."); },
      onError: () => { toast.error("Your number was not saved. Try again."); },
    });
  };

  return (
    <section className="rounded-card bg-card shadow-resting p-6 md:p-8" aria-labelledby="phone-prompt">
      <div className="flex items-start gap-4">
        <span className="grid place-items-center w-12 h-12 shrink-0 rounded-control bg-accent text-primary max-sm:hidden"><Icon name="phone" className="w-6 h-6" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="phone-prompt" className="font-display font-extrabold text-h4 tracking-display">{onRecord ? "Check your phone number." : "Add your phone number."}</h2>
          <p className="mt-1 text-foreground-secondary">{onRecord ? "The number we have is not whole, so the HR team cannot reach you on it." : "The HR team calls or messages you on it about interviews."}</p>
          <form onSubmit={submit} noValidate className="mt-4 max-w-xl">
            <label htmlFor="prompt-phone" className="block font-semibold mb-2">Phone number</label>
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-56">
                <Input id="prompt-phone" type="tel" autoComplete="tel" placeholder="0803 000 0001" value={phone}
                  aria-invalid={wrong} aria-describedby={wrong ? "prompt-phone-note" : undefined}
                  onChange={(e) => { setTyped(e.target.value); setWrong(false); }} />
                {wrong && <p id="prompt-phone-note" role="alert" className="mt-2 text-sm text-destructive">{PHONE_HELP}</p>}
              </div>
              <Button type="submit" variant="outline" disabled={save.isPending} className="max-sm:w-full">{save.isPending ? "Saving" : "Save the number"}</Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};
