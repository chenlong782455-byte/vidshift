// The entry offer for every paywall moment: the pricing contract's cheapest paid
// way in. The owner set three monthly tiers — Free $0, Regular $9.90/month,
// Studio $19.99/month (no intro price, no annual) — so the entry offer is Regular
// at its own price. The buttons' words live in lib/ui-strings.ts; this file only
// carries the offer's shape for components/Paywall.tsx.
export const ENTRY_OFFER = {
  id: "regular-monthly",
  tierId: "regular",
  href: "/api/pay/checkout?plan=regular",
  terms: "Regular · billed monthly",
} as const;
