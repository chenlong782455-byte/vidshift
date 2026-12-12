// The entry offer for every paywall moment: the pricing contract's cheapest paid
// way in. Regular is $9.90 a month (annual is $99, not cheaper to start).
// Buttons' words live in lib/ui-strings.ts; this file only carries the offer shape.
export const ENTRY_OFFER = {
  id: "regular",
  tierId: "regular",
  href: "/api/pay/checkout?plan=regular",
  terms: "Regular · $9.90 a month. Cancel before the next renewal.",
} as const;
