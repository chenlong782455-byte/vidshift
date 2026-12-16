import type { CSSProperties } from "react";

// A named paid plan goes straight to that plan's checkout. The click is the
// link, so the browser leaves at once. The Worker answers with a plain page
// when payment keys are not on it yet.
export function PlanCta({
  planId,
  name,
  price,
  offerId,
  moment = "page",
}: {
  planId: string;
  name: string;
  price?: string;
  offerId?: string;
  moment?: string;
}) {
  const label = price ? `${name} — ${price}` : name;
  return (
    <a
      className="tier-cta"
      href={`/api/pay/checkout?plan=${planId}`}
      data-shipsite-checkout=""
      data-product={planId}
      data-shipsite-cta=""
      data-shipsite-moment={moment}
      data-shipsite-offer={offerId ?? planId}
      style={{ textDecoration: "none" } as CSSProperties}
    >
      {label}
    </a>
  );
}
