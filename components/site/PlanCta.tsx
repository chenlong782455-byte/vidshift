import { ENTRY_OFFER } from "@/lib/paywall-offer";

/** A paid plan's checkout link. The click leaves at once; the Worker opens Stripe. */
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
  const offer = offerId || (planId === ENTRY_OFFER.tierId ? ENTRY_OFFER.id : planId);
  return (
    <a
      className="tier-cta"
      href={`/api/pay/checkout?plan=${encodeURIComponent(planId)}`}
      data-shipsite-checkout=""
      data-product={planId}
      data-shipsite-cta=""
      data-shipsite-moment={moment}
      data-shipsite-offer={offer}
    >
      {price ? `${name} ${price}` : name}
    </a>
  );
}
