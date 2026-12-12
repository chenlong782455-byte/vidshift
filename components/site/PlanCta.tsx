// Free-first launch: payment keys are not connected yet, so a paid plan has
// nothing to buy today. The control names the plan and says it is coming;
// it carries no checkout attribute and leaves for no payment page.
export function PlanCta({ name, price }: { planId: string; name: string; price: string }) {
  return (
    <p className="tier-cta is-coming" role="status">
      {name} {price} — coming soon
    </p>
  );
}
