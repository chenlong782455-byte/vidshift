// The entry offer for every paywall moment: the pricing contract's cheapest
// paid way in. The 7-Day Pass is $2.49 once and does not renew.
export const ENTRY_OFFER = {
  id: "week-pass",
  tierId: "week-pass",
  href: "/api/pay/checkout?plan=week-pass",
  button: "Get the 7-Day Pass — $2.49",
  terms: "7-Day Pass · $2.49 once. It does not renew.",
} as const;
