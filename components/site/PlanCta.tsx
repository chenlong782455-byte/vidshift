// A paid tier's own checkout. planId is the contract tier (regular, regular-annual, studio, studio-annual).
export function PlanCta({ planId, name, price }: { planId: string; name: string; price: string }) {
  return (
    <a className="tier-cta" href={`/api/pay/checkout?plan=${planId}`} data-shipsite-checkout data-product={planId}>
      Get {name} — {price}
    </a>
  );
}
