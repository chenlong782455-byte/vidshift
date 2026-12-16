/** Paid plans are Coming soon while the site launches free first. Nothing to buy today. */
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
  void offerId;
  void moment;
  void planId;
  return (
    <span className="tier-cta" aria-disabled="true">
      {price ? `Coming soon — ${name} ${price}` : `Coming soon — ${name}`}
    </span>
  );
}
