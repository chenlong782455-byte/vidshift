// The pricing contract (pricing.md, monetization/1.3). One source for the page
// and for the Worker (backend/payments.mjs keeps the same numbers).
export type PlanId = "free" | "plus" | "plus-annual" | "pro" | "pro-annual" | "week-pass";

export type Plan = {
  id: PlanId;
  name: string;
  priceCents: number;
  interval: "month" | "year" | "none";
  maxFileBytes: number;
  maxFiles: number;
  conversionsPerMonth: number | null;
  batchFiles: number;
  recommended?: boolean;
};

const MB = 1000 * 1000;
const GB = 1000 * MB;

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    priceCents: 0,
    interval: "none",
    maxFileBytes: 500 * MB,
    maxFiles: 1,
    conversionsPerMonth: 5,
    batchFiles: 1,
  },
  plus: {
    id: "plus",
    name: "Plus",
    priceCents: 549,
    interval: "month",
    maxFileBytes: 2 * GB,
    maxFiles: 10,
    conversionsPerMonth: 30,
    batchFiles: 10,
  },
  "plus-annual": {
    id: "plus-annual",
    name: "Plus",
    priceCents: 4608,
    interval: "year",
    maxFileBytes: 2 * GB,
    maxFiles: 10,
    conversionsPerMonth: 30,
    batchFiles: 10,
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceCents: 999,
    interval: "month",
    maxFileBytes: 4 * GB,
    maxFiles: 10,
    conversionsPerMonth: 100,
    batchFiles: 10,
  },
  "pro-annual": {
    id: "pro-annual",
    name: "Pro",
    priceCents: 7999,
    interval: "year",
    maxFileBytes: 4 * GB,
    maxFiles: 10,
    conversionsPerMonth: 100,
    batchFiles: 10,
    recommended: true,
  },
  "week-pass": {
    id: "week-pass",
    name: "7-Day Pass",
    priceCents: 249,
    interval: "none",
    maxFileBytes: 2 * GB,
    maxFiles: 10,
    conversionsPerMonth: 10,
    batchFiles: 10,
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "plus", "pro", "week-pass"];
export const ANNUAL_OF: Partial<Record<PlanId, PlanId>> = {
  plus: "plus-annual",
  pro: "pro-annual",
};

export function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes >= GB) return `${bytes / GB} GB`;
  return `${Math.round(bytes / MB)} MB`;
}
