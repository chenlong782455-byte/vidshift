// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#1b2430;--surface:#2a3648;--text:#f3efe6;--accent:#e6c229;--secondary:#9ec0d4;--on-accent:#1a1208} html,body{background:var(--background);color:var(--text)} .ss-hero{background:var(--accent);color:var(--on-accent)} .ss-primary{background:var(--accent);color:var(--on-accent)} .ss-primary:disabled,.ss-primary[aria-disabled=true]{opacity:.45} a.header-cta,a.nav-keep{color:var(--on-accent)}";
