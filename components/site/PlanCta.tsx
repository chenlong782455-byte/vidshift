// Pricing contract: Free $0 / Regular $9.90 / Studio $19.99, monthly only.
// Free-first launch: sign-in is not configured, so the paid tiers show
// "Coming soon" with no buy control and the page calls no auth or pay API
// (owner-accounts: while sign_in_ready is false there is no such request).
// When the owner's Google client is bound, restore the ready branch that
// renders the plan's own checkout link here.
export function PlanCta({ planId, name, price }: { planId: string; name: string; price: string }) {
  void planId;
  void name;
  void price;
  return (
    <>
      <span className="tier-cta tier-soon" aria-disabled="true">
        Coming soon
      </span>
      <p className="tier-soon-note">Paid plans open once account sign-in is live.</p>
    </>
  );
}
