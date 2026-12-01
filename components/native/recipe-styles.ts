// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#0c3d2e;--surface:#14543f;--text:#f3f7f2;--accent:#e6c229;--secondary:#f3f7f2;--ink:#1a1208;--heading-font:'Instrument Serif',Georgia,serif;--font:'Source Sans 3',system-ui,sans-serif}html,body{background:var(--background);color:var(--text);font-family:var(--font);font-size:18px;line-height:1.55}h1,h2,h3{font-family:var(--heading-font);font-weight:500;text-wrap:balance}a:focus-visible,button:focus-visible{outline:3px solid var(--accent);outline-offset:2px}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}";
