"use client";

import { track } from "@/lib/events";

// Free-first launch: payment keys are not connected yet, so a paid plan has
// nothing to buy today. The control names the plan and says it is not open;
// clicking it records checkout_start and stays on this closed state. It
// carries no checkout attribute and never calls /api/pay/checkout.
export function PlanCta({ planId, name, price }: { planId: string; name: string; price: string }) {
  return (
    <button
      type="button"
      className="tier-cta is-coming"
      data-product={planId}
      onClick={() => {
        track("checkout_started", { tier: planId, moment: "page", destination: "not_open" });
        track("checkout_start", { tier: planId, moment: "page", destination: "not_open" });
      }}
    >
      {name} {price} — Not open yet
    </button>
  );
}
