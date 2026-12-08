// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = `:root{--background:#0c3d2e;--surface:#12523c;--surface-raised:#175f47;--text:#f3f7f2;--text-dim:#bcd8c6;--accent:#e6c229;--accent-hover:#f0d04a;--accent-pressed:#c9a716;--ink:#1a1208;--focus:#e6c229;--radius-control:8px;--radius-card:14px;--container:1160px;--measure:78ch}
html{background:var(--background)}
body{color:var(--text);font:400 18px/1.6 'Public Sans',system-ui,sans-serif}
h1,h2,h3{font-family:'Zilla Slab',Georgia,serif;font-weight:600;line-height:1.15;text-wrap:balance}
p,li,figcaption{text-wrap:pretty}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.btn-primary{min-height:48px;padding:0 24px;border:0;border-radius:var(--radius-control);background:var(--accent);color:var(--ink);font:600 17px/1 'Public Sans',sans-serif;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
.btn-primary:hover{background:var(--accent-hover)}
.btn-primary:active{background:var(--accent-pressed)}
.btn-primary[aria-disabled='true']{opacity:.45;cursor:not-allowed;background:var(--accent)}
.btn-quiet,.choose{min-height:48px;padding:0 16px;background:transparent;color:var(--text);border:2px solid var(--text);border-radius:var(--radius-control);cursor:pointer;font:600 16px/1 'Public Sans',sans-serif}
.btn-quiet:hover,.choose:hover{border-color:var(--accent);color:var(--accent)}
.btn-quiet:active,.choose:active{background:var(--surface-raised);border-color:var(--accent-hover);transform:translateY(2px)}
.button{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;border-radius:var(--radius-control);font:600 16px/1 'Public Sans',sans-serif;text-decoration:none;cursor:pointer;text-align:center}
.button-primary{background:var(--accent);color:var(--ink);border:0}
.button-primary:hover{background:var(--accent-hover)}
.button-primary:active{background:var(--accent-pressed)}
.button-primary:disabled,.button-primary[aria-busy='true']{opacity:.5;cursor:not-allowed}
.button-secondary{background:transparent;color:var(--text);border:2px solid var(--text)}
.button-secondary:hover{border-color:var(--accent);color:var(--accent)}
.button-secondary:active{background:var(--surface-raised);border-color:var(--accent-hover);transform:translateY(2px)}
.button:focus-visible,.btn-primary:focus-visible,.btn-quiet:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.tool-frame{position:relative;background:var(--surface);border-radius:var(--radius-card);padding:28px}
.tool-frame::before,.tool-frame::after{content:'';position:absolute;left:24px;right:24px;height:10px;background-image:repeating-linear-gradient(90deg,var(--background) 0 10px,transparent 10px 24px);background-size:auto 10px;opacity:.9}
.tool-frame::before{top:9px}.tool-frame::after{bottom:9px}
.drop-zone{border:2px dashed var(--text-dim);border-radius:var(--radius-control);padding:20px;min-height:96px}
.drop-zone:hover,.drop-zone.is-over{border-color:var(--accent);background:var(--surface-raised)}
select,input[type='text'],input[type='email'],textarea{appearance:none;background:var(--surface-raised);color:var(--text);border:1px solid var(--text-dim);border-radius:var(--radius-control);min-height:48px;padding:12px 40px 12px 14px;font:inherit;width:100%}
select:hover,input:hover,textarea:hover{border-color:var(--accent)}
select:disabled,input:disabled{opacity:.5;cursor:not-allowed}
.progress-track{height:10px;background:var(--background);border-radius:8px;overflow:hidden}
.progress-fill{height:100%;background:var(--accent);transition:width .4s cubic-bezier(.3,0,.2,1)}
.stub-card{background:var(--surface-raised);border-radius:var(--radius-control);padding:16px;position:relative}
.stub-card::after{content:'';position:absolute;right:0;top:0;bottom:0;width:12px;background-image:repeating-radial-gradient(circle at 6px 12px,var(--surface) 0 5px,transparent 5px 18px)}
.skip-link{position:absolute;left:-9999px;top:0;background:var(--accent);color:var(--ink);padding:10px 18px;border-radius:0 0 var(--radius-control) 0;z-index:50}
.skip-link:focus{left:0}
.page{display:flex;flex-direction:column;min-height:100vh}
.site-header{border-bottom:1px solid var(--surface-raised)}
.header-inner{max-width:var(--container);margin:0 auto;padding:14px 24px;display:flex;align-items:center;gap:28px}
.brand{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:var(--text)}
.brand-mark{width:32px;height:32px}
.brand-name{font:600 20px 'Zilla Slab',Georgia,serif;letter-spacing:.2px}
.site-nav{display:flex;gap:22px;margin-left:8px}
.nav-link{color:var(--text-dim);text-decoration:none;font:600 16px/1 'Public Sans',sans-serif;padding:12px 2px}
.nav-link:hover{color:var(--accent)}
.nav-link[aria-current='page']{color:var(--text);border-bottom:2px solid var(--accent)}
.header-cta{margin-left:auto}
.stage{padding:48px 24px 56px}
.stage-inner{max-width:var(--container);margin:0 auto;display:grid;grid-template-columns:minmax(300px,5fr) 7fr;gap:44px;align-items:start}
.hero-title{font-size:clamp(34px,4.2vw,52px);margin:0 0 18px;color:var(--text)}
.hero-lede{margin:0 0 24px;color:var(--text-dim);max-width:44ch}
.hero-photo{margin:0}
.hero-photo img{width:100%;border-radius:var(--radius-card);display:block}
.hero-photo figcaption{font-size:15px;color:var(--text-dim);margin-top:10px}
.tool-col{display:flex;flex-direction:column;gap:14px}
.hero-note{color:var(--text-dim);font-size:15px;margin:0}
.converter{display:flex;flex-direction:column;gap:16px}
.converter h2{margin:0;font-size:22px}
.drop-zone{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;cursor:pointer}
.file-input{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.upload-icon{width:34px;height:34px;color:var(--accent);fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.drop-copy{margin:0;display:flex;flex-direction:column;align-items:center;gap:6px;font-weight:600}
.choose-file{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 22px;border:2px solid var(--accent);border-radius:var(--radius-control);background:var(--accent);color:var(--ink);font:700 16px/1 'Public Sans',sans-serif;cursor:pointer}
.choose-file:hover{filter:brightness(1.08)}
.choose-file:active{filter:brightness(0.92)}
.choose-file:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.drop-or{color:var(--text-dim);font-size:15px}
.example-link{background:none;border:0;color:var(--accent);text-decoration:underline;cursor:pointer;font:600 15px 'Public Sans',sans-serif;min-height:24px;padding:0}
.example-credit{color:var(--text-dim);font-size:13px;margin:0}
.file-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}
.file-row{display:flex;align-items:center;gap:12px;background:var(--surface-raised);border-radius:var(--radius-control);padding:10px 14px;flex-wrap:wrap}
.file-name{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:600}
.done-tick{color:var(--accent)}
.output-promise{color:var(--text-dim);font-size:15px;margin:0}
.primary-button{min-height:48px;padding:0 24px;border:0;border-radius:var(--radius-control);background:var(--accent);color:var(--ink);font:600 17px/1 'Public Sans',sans-serif;cursor:pointer;width:100%}
.primary-button:hover{background:var(--accent-hover)}
.primary-button:active{background:var(--accent-pressed)}
.primary-button[aria-disabled='true']{opacity:.45;cursor:not-allowed;background:var(--accent)}
.quiet-link{background:none;border:0;color:var(--text);text-decoration:underline;cursor:pointer;font:600 15px 'Public Sans',sans-serif;min-height:24px;padding:0}
.step-chips{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0;padding:0}
.step-chips li{font-size:14px;color:var(--text-dim);background:var(--surface-raised);border-radius:999px;padding:6px 12px}
.step-chips li.done{color:var(--text)}
.step-chips li.active{color:var(--ink);background:var(--accent)}
.result-card{background:var(--surface-raised);border-radius:var(--radius-control);padding:16px;display:flex;flex-direction:column;gap:12px}
.result-card video{width:100%;border-radius:var(--radius-control);background:#000}
.result-actions{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
.error-card{background:var(--surface-raised);border-left:4px solid #e88b6a;border-radius:var(--radius-control);padding:14px 16px}
.page-section{padding:56px 24px;border-top:1px solid var(--surface-raised)}
.section-inner{max-width:var(--container);margin:0 auto}
.section-inner>h2{font-size:clamp(26px,3vw,34px);margin:0 0 18px}
.section-inner p{max-width:var(--measure);color:var(--text)}
.point-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:20px 0}
.point-card{background:var(--surface);border-radius:var(--radius-card);padding:20px}
.point-card h3{margin:0 0 8px;font-size:19px}
.point-card p{margin:0;color:var(--text-dim);font-size:16px}
.table-scroll{overflow-x:auto;margin:20px 0}
table{border-collapse:collapse;width:100%;min-width:520px}
th,td{text-align:left;padding:12px 14px;border-bottom:1px solid var(--surface-raised)}
th{color:var(--text-dim);font:600 15px 'Public Sans',sans-serif}
.faq-list{display:flex;flex-direction:column;gap:10px;max-width:820px}
details{background:var(--surface);border-radius:var(--radius-control);padding:4px 18px}
summary{cursor:pointer;padding:12px 0;font-weight:600}
details p{color:var(--text-dim);margin:4px 0 14px}
.site-footer{border-top:1px solid var(--surface-raised);margin-top:auto}
.footer-inner{max-width:var(--container);margin:0 auto;padding:40px 24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:28px}
.footer-title{font-size:16px;margin:0 0 12px;color:var(--text)}
.footer-group ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.footer-link{color:var(--text-dim);text-decoration:none;font-size:15px}
.footer-link:hover{color:var(--accent)}
.footer-smallprint{max-width:var(--container);margin:0 auto;padding:0 24px 28px;color:var(--text-dim);font-size:14px}
@media (prefers-reduced-motion: reduce){*{transition:none!important;animation:none!important}}
.stage.page-hero{padding:48px 24px 40px}
.stage-inner.page-hero-inner{grid-template-columns:1fr;gap:0}
.hero-col .hero-lede{max-width:var(--measure)}
.section-body-prose{max-width:var(--measure);color:var(--text)}
.section-body-prose p{margin:0 0 14px}
.plans-smallprint{color:var(--text-dim);font-size:15px;margin:18px 0 0;max-width:var(--measure)}
.billing-toggle{display:inline-flex;gap:0;border:2px solid var(--text-dim);border-radius:var(--radius-control);overflow:hidden;margin:0 0 24px;padding:0;background:var(--surface)}
.billing-option{position:relative}
.billing-option input{position:absolute;opacity:0;width:100%;height:100%;left:0;top:0;margin:0;cursor:pointer}
.billing-option span{display:flex;align-items:center;min-height:48px;padding:0 22px;font:600 16px/1 'Public Sans',sans-serif;color:var(--text-dim)}
.billing-option input:checked + span{background:var(--accent);color:var(--ink)}
.billing-option input:focus-visible + span{outline:3px solid var(--focus);outline-offset:-3px}
body:has(#billing-monthly:checked) .tier-grid[data-period="annual"]{display:none}
body:has(#billing-annual:checked) .tier-grid[data-period="monthly"]{display:none}
.tier-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:0 0 8px}
.tier-card{background:var(--surface);border-radius:var(--radius-card);padding:24px;display:flex;flex-direction:column;gap:10px}
.tier-card.tier-featured{background:var(--surface-raised);outline:2px solid var(--accent)}
.tier-flag{align-self:flex-start;background:var(--accent);color:var(--ink);border-radius:999px;font:600 13px/1 'Public Sans',sans-serif;padding:6px 12px}
.tier-name{margin:0;font-size:22px}
.tier-blurb{margin:0;color:var(--text-dim);font-size:16px}
.tier-price{margin:6px 0 0;font:600 40px/1.1 'Zilla Slab',Georgia,serif}
.tier-per{color:var(--text-dim);font-size:15px;margin:0}
.tier-billed{color:var(--text-dim);font-size:15px;margin:0}
.tier-intro{margin:0;color:var(--accent);font-size:16px;font-weight:600}
.tier-list{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:8px;color:var(--text);font-size:16px}
.tier-list li{display:flex;gap:10px;align-items:baseline}
.tier-list li::before{content:'✓';color:var(--accent);font-weight:700}
.tier-note{color:var(--text-dim);font-size:15px;margin:8px 0 0}
.tier-cta{margin-top:auto}
.tier-cta .btn-primary,.tier-cta .btn-quiet,.tier-cta .button-primary,.tier-cta .button-secondary{width:100%}
.comparison-note{color:var(--text-dim);font-size:15px;margin:14px 0 0}
.menu-drawer{display:none}
@media (max-width:900px){
  .tool-frame::before,.tool-frame::after{left:14px;right:14px}
  .hero-photo{display:none}
  .stage-inner{grid-template-columns:1fr;gap:28px}
  .site-nav,.header-cta{display:none}
  .stage{padding:32px 20px 40px}
  .menu-drawer{display:block;position:relative;margin-left:auto}
  .menu-drawer summary{list-style:none;cursor:pointer;min-height:44px;display:flex;align-items:center;padding:0 16px;border:2px solid var(--text-dim);border-radius:var(--radius-control);font:600 16px 'Public Sans',sans-serif;color:var(--text)}
  .menu-drawer summary::-webkit-details-marker{display:none}
  .menu-drawer[open] summary{border-color:var(--accent);color:var(--accent)}
  .menu-drawer-body{position:absolute;right:0;top:calc(100% + 8px);background:var(--surface-raised);border-radius:var(--radius-control);padding:10px;display:flex;flex-direction:column;min-width:200px;box-shadow:0 12px 30px rgba(0,0,0,.35);z-index:40}
  .menu-link{color:var(--text);text-decoration:none;font:600 16px/1 'Public Sans',sans-serif;padding:14px 12px;border-radius:var(--radius-control)}
  .menu-link:hover{background:var(--surface)}
  .menu-link[aria-current='page']{color:var(--accent)}
  .menu-link-cta{background:var(--accent);color:var(--ink);margin-top:6px}
  .tier-grid{grid-template-columns:1fr}
  .billing-toggle{width:100%}
  .billing-option{flex:1}
  .billing-option span{justify-content:center;width:100%}
}
@media (min-width:901px) and (max-width:1080px){.header-cta{display:none}}`;
