// Feature flags for the candidate app. Tested in tests/features.test.ts.
//
// A flag is on when its backend has shipped (SHIPPED below), or when VITE_FEATURES names it
// (a comma list, e.g. "payments"), or VITE_FEATURES is "all". Everything else is off.
// Payments stay off: the backend answers 402 to every purchase until a provider is chosen.

/** Each flag, and the backend endpoints it waits for. */
export const FEATURES = {
  interviews: "interviews/mine, interviews/:id/reply: interview notifications and replies (spec 7 S2)",
  training: "training/*, assessment/candidate/traits/*: the Training page, courses and trait practice tests (S4)",
  certificates: "assessment/certificates: certificates on results and the dashboard (S4)",
  shortLinks: "no endpoint: /j/<code> short job links are worked out from the job id",
  profileEdit: "users/candidate/profile: the professional profile and the missing-phone ask (S6)",
  payments: "payments/*, training/:key/purchase, assessment/:id/certificate/purchase: prices, paywall and purchases (backend answers 402)",
} as const;

export type Feature = keyof typeof FEATURES;

const isFeature = (name: string): name is Feature => Object.prototype.hasOwnProperty.call(FEATURES, name);

/** Flags whose backend has shipped: on in every build. */
export const SHIPPED: readonly Feature[] = ["interviews", "training", "certificates", "shortLinks", "profileEdit"];

/** The flags a VITE_FEATURES value turns on, plus the shipped ones. Unknown names are ignored. */
export const parseFeatures = (raw: string | undefined): ReadonlySet<Feature> => {
  const all = Object.keys(FEATURES) as Feature[];
  const names = (raw ?? "").split(",").map((n) => n.trim()).filter(Boolean);
  if (names.includes("all")) return new Set(all);
  return new Set([...SHIPPED, ...names.filter(isFeature)]);
};

const env = (import.meta as { env?: Record<string, string | boolean | undefined> }).env ?? {};
const on = parseFeatures(typeof env.VITE_FEATURES === "string" ? env.VITE_FEATURES : undefined);

/** Whether a flag is on in this build. */
export const isOn = (feature: Feature) => on.has(feature);
