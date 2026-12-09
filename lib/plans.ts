// Plan facts shared by the pages and the Worker. Sizes use decimal bytes.
// The contract's ladder: Free $0; Regular $9.90/month or $99/year;
// Studio $19.99/month or $199.90/year. Yearly is billed once a year.
export const PLANS = {
  free: { id: "free", name: "Free", files: 1, size: 200_000_000, monthly: 0, yearly: 0 },
  regular: {
    id: "regular",
    name: "Regular",
    files: 10,
    size: 1_000_000_000,
    monthly: 990,
    yearly: 9900,
  },
  studio: {
    id: "studio",
    name: "Studio",
    files: 30,
    size: 2_000_000_000,
    monthly: 1999,
    yearly: 19990,
  },
} as const;
export type PlanId = keyof typeof PLANS;
export const PLAN_ORDER: PlanId[] = ["free", "regular", "studio"];
export function planId(value: string | null | undefined): PlanId {
  return value === "regular" || value === "studio" ? value : "free";
}
export function money(cents: number) {
  const dollars = cents / 100;
  return `$${Number.isInteger(dollars) ? dollars.toFixed(0) : dollars.toFixed(2)}`;
}
// Per-month equivalent of a yearly price, e.g. $99/year → $8.25.
export function monthlyEquivalent(yearlyCents: number) {
  return money(Math.round(yearlyCents / 12));
}
export function formatBytes(bytes: number) {
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(bytes >= 10_000_000_000 ? 0 : 1)} GB`;
  return `${Math.round(bytes / 1_000_000)} MB`;
}
