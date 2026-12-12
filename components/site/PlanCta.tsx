// A paid plan's buy control. The click is the checkout link itself, so the
// browser leaves at once. Both monthly and annual tiers have their own link.
export function PlanCta({ planId, name, price }: { planId: string; name: string; price: string }) {
  return (
    <a
      className="tier-cta"
      href={`/api/pay/checkout?plan=${planId}`}
      data-shipsite-checkout
      data-product={planId}
    >
      {name} {price}
    </a>
  );
}
