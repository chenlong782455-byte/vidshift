// Plan limits from the pricing contract (pricing.md). Bytes, not marketing MB.
export const PLAN_LIMITS = {
  free: { files: 1, size: 512 * 1024 * 1024 },
  plus: { files: 10, size: 2 * 1024 * 1024 * 1024, conversions: 30 },
  pro: { files: 10, size: 4 * 1024 * 1024 * 1024, conversions: 80 },
  "week-pass": { files: 10, size: 2 * 1024 * 1024 * 1024, conversions: 10 },
} as const;

export type PlanId = keyof typeof PLAN_LIMITS;

export function planFor(id: string | null | undefined): PlanId {
  if (id === "plus" || id === "plus-annual") return "plus";
  if (id === "pro" || id === "pro-annual") return "pro";
  if (id === "week-pass") return "week-pass";
  return "free";
}
