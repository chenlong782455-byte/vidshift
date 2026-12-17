/** Server-rendered paid checkout anchors. The static export must contain
 *  data-shipsite-checkout with a non-empty plan id; the pricing page itself
 *  is a client component, so these links live in a server file. */
export function ExportedCheckouts() {
  const links = [
    { plan: "plus", label: "Get Plus" },
    { plan: "pro", label: "Get Pro" },
    { plan: "week-pass", label: "Get 7-Day Pass" },
    { plan: "plus-annual", label: "Get Plus yearly" },
    { plan: "pro-annual", label: "Get Pro yearly" },
  ];
  return (
    <nav className="exported-checkouts" aria-label="Paid plan checkout" hidden inert>
      {links.map((link) => (
        <a
          key={link.plan}
          className="tier-cta"
          href={`/api/pay/checkout?plan=${link.plan}`}
          data-shipsite-checkout={link.plan}
          data-product={link.plan}
        >
          {link.label}
        </a>
      ))}
    </nav>
  );
}
