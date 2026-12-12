// Plan facts shared by the pages and the Worker. Sizes use decimal bytes.
// Pricing contract (public sales on): Free $0, Regular $9.90/month or $99/year,
// Studio $19.99/month or $199.90/year. No intro price.
export const PLANS = {
  free: { id: "free", name: "Free", files: 1, size: 500_000_000, monthly: 0, annual: 0 },
  regular: {
    id: "regular",
    name: "Regular",
    files: 20,
    size: 2_000_000_000,
    monthly: 990,
    annual: 9900,
  },
  studio: {
    id: "studio",
    name: "Studio",
    files: 100,
    size: 4_000_000_000,
    monthly: 1999,
    annual: 19990,
  },
} as const;
export type PlanId = keyof typeof PLANS;
export const PLAN_ORDER: PlanId[] = ["free", "regular", "studio"];

export const PAID_TIERS = {
  regular: { id: "regular", name: "Regular", amountCents: 990, interval: "month" as const, plan: "regular" as const },
  "regular-annual": { id: "regular-annual", name: "Regular", amountCents: 9900, interval: "year" as const, plan: "regular" as const },
  studio: { id: "studio", name: "Studio", amountCents: 1999, interval: "month" as const, plan: "studio" as const },
  "studio-annual": { id: "studio-annual", name: "Studio", amountCents: 19990, interval: "year" as const, plan: "studio" as const },
} as const;
export type PaidTierId = keyof typeof PAID_TIERS;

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
  if (bytes >= 1_000_000_000) return `${bytes / 1_000_000_000} GB`;
  return `${Math.round(bytes / 1_000_000)} MB`;
}
