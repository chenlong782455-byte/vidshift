// Paid checkout is off while the site launches free first (no payment keys yet).
// The pricing page shows "Coming soon" instead of a buy button. This export stays
// so a later turn can restore the checkout link without inventing a new control.
export function PlanCta({ name }: { planId?: string; name: string; price?: string }) {
  return <span className="tier-soon">{name} — coming soon</span>;
}
