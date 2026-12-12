// Plan facts shared by the pages and the Worker. Sizes use decimal bytes.
// The owner's ladder (orq_r1of2at9p1): Free $0, Regular $9.90/month,
// Studio $19.99/month. Monthly billing only — no annual tier, no intro price.
export const PLANS = {
  free: { id: "free", name: "Free", files: 1, size: 200_000_000, monthly: 0 },
  regular: {
    id: "regular",
    name: "Regular",
    files: 10,
    size: 1_000_000_000,
    monthly: 990,
  },
  studio: {
    id: "studio",
    name: "Studio",
    files: 30,
    size: 2_000_000_000,
    monthly: 1999,
  },
} as const;
export type PlanId = keyof typeof PLANS;
export const PLAN_ORDER: PlanId[] = ["free", "regular", "studio"];
export function planId(value: string | null | undefined): PlanId {
  if (value === "regular" || value === "regular-annual") return "regular";
  if (value === "studio" || value === "studio-annual") return "studio";
  return "free";
}
export function money(cents: number) {
  const dollars = cents / 100;
  return `$${Number.isInteger(dollars) ? dollars.toFixed(0) : dollars.toFixed(2)}`;
}
export function formatBytes(bytes: number) {
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(bytes >= 10_000_000_000 ? 0 : 1)} GB`;
  return `${Math.round(bytes / 1_000_000)} MB`;
}
