// Plan facts shared by the pages and the Worker. Sizes use decimal bytes.
export const PLANS = {
  free: { id: "free", name: "Free", files: 1, size: 200_000_000, monthly: 0, annual: 0 },
  regular: { id: "regular", name: "Regular", files: 10, size: 1_000_000_000, monthly: 900, annual: 9000, firstMonth: 100 },
  studio: { id: "studio", name: "Studio", files: 30, size: 2_000_000_000, monthly: 1900, annual: 19000 },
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
export function formatBytes(bytes: number) {
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(bytes >= 10_000_000_000 ? 0 : 1)} GB`;
  return `${Math.round(bytes / 1_000_000)} MB`;
}

export function quote(id: PlanId, period: "monthly" | "annual", eligibleFirstTime: boolean) {
  const renewal = PLANS[id][period];
  const intro = id === "regular" && period === "monthly" && eligibleFirstTime;
  return { renewal, first: intro ? PLANS.regular.firstMonth : renewal, intro };
}
