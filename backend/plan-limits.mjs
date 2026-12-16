// Same numbers as lib/plans.ts, for the Worker (it cannot import TypeScript).
const MB = 1000 * 1000;
const GB = 1000 * MB;

export const PLAN_LIMITS = {
  free: { max_file_bytes: 500 * MB, max_files: 1, conversions_per_month: 5, batch_files: 1 },
  plus: { max_file_bytes: 2 * GB, max_files: 10, conversions_per_month: 30, batch_files: 10 },
  "plus-annual": { max_file_bytes: 2 * GB, max_files: 10, conversions_per_month: 30, batch_files: 10 },
  pro: { max_file_bytes: 4 * GB, max_files: 10, conversions_per_month: 100, batch_files: 10 },
  "pro-annual": { max_file_bytes: 4 * GB, max_files: 10, conversions_per_month: 100, batch_files: 10 },
  "week-pass": { max_file_bytes: 2 * GB, max_files: 10, conversions_per_month: 10, batch_files: 10 },
};

export const PAID_TIERS = new Set(["plus", "plus-annual", "pro", "pro-annual", "week-pass"]);

export const TIER_PRICE_CENTS = {
  plus: 549,
  "plus-annual": 4608,
  pro: 999,
  "pro-annual": 7999,
  "week-pass": 249,
};

export const TIER_INTERVAL = {
  plus: "month",
  "plus-annual": "year",
  pro: "month",
  "pro-annual": "year",
  "week-pass": "none",
};

export function planLimits(tier) {
  return PLAN_LIMITS[tier] ?? PLAN_LIMITS.free;
}
