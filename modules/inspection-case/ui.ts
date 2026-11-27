import { ELEMENTS, ENGINEER_PHRASES } from './checklist-rules';
import { SERBIAN_SCRIPT_JS } from './translation/serbian-script';
import { TERMS_VERSION } from '../materials/terms';

// Mobile-first guided inspection page. Presentation only: all data lives in Neon behind /api/case.
// The page contains no secrets. The server token is typed by the user and kept in memory only;
// afterwards only the per-case access token is stored in this browser.

const DEMO_PROFILE = {
  country: 'Serbia', region: 'Šumadija', city: 'Kragujevac', type: 'house', floors: 2, area_m2: 160,
  plot_m2: 450, year_built_claimed: 1998, rooms: 6, heating: 'gas boiler', water_supply: 'city supply', sewage: 'city sewer',
}; // fictional demo house; roof, foundation and electrics are intentionally unknown

const safeJson = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

const CSS = String.raw`
.sphead{display:flex;gap:12px;align-items:center;margin:0 0 6px}.sphead h3{margin:0}.spchar{flex:0 0 auto;width:64px;height:72px;object-fit:contain}@media(min-width:1024px){.spchar{width:84px;height:95px}}
[data-card-item] p.small{white-space:pre-line}
.imp-gal{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0 10px}.imp-ph{position:relative}.imp-ph img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;display:block}.imp-x{position:absolute;top:4px;inset-inline-end:4px;width:28px;height:28px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font-size:18px;line-height:28px;padding:0;cursor:pointer}.imp-row{display:flex;gap:8px;align-items:flex-start;justify-content:space-between}.imp-desc{flex:1;min-width:0}.imp-desc summary{cursor:pointer}.imp-desc summary b{display:block}.imp-desc summary span{display:block;font-weight:400}.imp-body{white-space:pre-wrap;max-height:240px;overflow:auto;font-size:13px;margin-top:6px}.imp-src a{word-break:break-all}
/* Field Notebook v0.1 (approved design, docs/design/claude-v0.1) — tokens mirror tokens/tokens.json */
@font-face{font-family:'IBM Plex Sans';font-weight:400;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-400-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'IBM Plex Sans';font-weight:400;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-ext-400-normal.woff2) format('woff2');unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:'IBM Plex Sans';font-weight:400;font-display:swap;src:url(/fonts/ibm-plex-sans-cyrillic-400-normal.woff2) format('woff2');unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
@font-face{font-family:'IBM Plex Sans';font-weight:600;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-600-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'IBM Plex Sans';font-weight:600;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-ext-600-normal.woff2) format('woff2');unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:'IBM Plex Sans';font-weight:600;font-display:swap;src:url(/fonts/ibm-plex-sans-cyrillic-600-normal.woff2) format('woff2');unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
@font-face{font-family:'IBM Plex Sans';font-weight:700;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-700-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'IBM Plex Sans';font-weight:700;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-ext-700-normal.woff2) format('woff2');unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:'IBM Plex Sans';font-weight:700;font-display:swap;src:url(/fonts/ibm-plex-sans-cyrillic-700-normal.woff2) format('woff2');unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
@font-face{font-family:'IBM Plex Mono';font-weight:500;font-display:swap;src:url(/fonts/ibm-plex-mono-latin-500-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'IBM Plex Mono';font-weight:500;font-display:swap;src:url(/fonts/ibm-plex-mono-latin-ext-500-normal.woff2) format('woff2');unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:'IBM Plex Mono';font-weight:500;font-display:swap;src:url(/fonts/ibm-plex-mono-cyrillic-500-normal.woff2) format('woff2');unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
@font-face{font-family:'Caveat';font-weight:500;font-display:swap;src:url(/fonts/caveat-latin-500-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'Caveat';font-weight:500;font-display:swap;src:url(/fonts/caveat-latin-ext-500-normal.woff2) format('woff2');unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:'Caveat';font-weight:500;font-display:swap;src:url(/fonts/caveat-cyrillic-500-normal.woff2) format('woff2');unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
@font-face{font-family:'IBM Plex Sans Hebrew';font-weight:400;font-display:swap;src:url(/fonts/ibm-plex-sans-hebrew-hebrew-400-normal.woff2) format('woff2');unicode-range:U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}
@font-face{font-family:'IBM Plex Sans Hebrew';font-weight:500;font-display:swap;src:url(/fonts/ibm-plex-sans-hebrew-hebrew-500-normal.woff2) format('woff2');unicode-range:U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}
@font-face{font-family:'IBM Plex Sans Hebrew';font-weight:600;font-display:swap;src:url(/fonts/ibm-plex-sans-hebrew-hebrew-600-normal.woff2) format('woff2');unicode-range:U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}
@font-face{font-family:'IBM Plex Sans Hebrew';font-weight:700;font-display:swap;src:url(/fonts/ibm-plex-sans-hebrew-hebrew-700-normal.woff2) format('woff2');unicode-range:U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}
:root{
 --paper:#f6f1e7;--surface:#fffdf8;--ink:#2b2f36;--ink2:#4a4f57;--muted:#5a5f68;--rule:#b9b3a6;--grid:rgba(47,95,147,.09);
 --blue:#2f5f93;--blue-d:#244a73;--blue-t:#e6eef7;--safety:#c2491a;--safety-text:#a33d14;--safety-t:#fbe9e0;
 --marker:#f2c14e;--marker-t:#fdf3d6;--ok:#2f6b3a;--ok-t:#e7f1e8;
 --sans:'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif;--mono:'IBM Plex Mono',ui-monospace,monospace;--hand:'Caveat','IBM Plex Sans',cursive;
 --r-md:12px;--border:2px solid var(--ink);--dash:1px dashed var(--rule);--raised:4px 4px 0 var(--ink);--touch:44px;--tap:52px;--ease:cubic-bezier(.2,.7,.2,1);
 /* compatibility names used by the existing components */
 --bg:var(--paper);--mut:var(--ink2);--line:var(--rule);--brand:var(--blue);--warn:var(--safety);--card:var(--surface)
}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:var(--sans);font-size:16px;line-height:1.5;color:var(--ink);background-color:var(--paper);
 background-image:linear-gradient(var(--grid) 1px,transparent 1px),linear-gradient(90deg,var(--grid) 1px,transparent 1px);background-size:24px 24px}
:focus-visible{outline:3px solid var(--marker);outline-offset:2px;border-radius:6px}
h1,h2,h3{margin:0}h2{font-size:20px;line-height:1.2;font-weight:700;margin:20px 2px 10px}h3{font-size:17px;line-height:1.3;font-weight:600;margin:0 0 6px}
header{position:sticky;top:0;z-index:5;background:var(--surface);color:var(--ink);border-bottom:var(--border);padding:8px 12px;display:flex;gap:8px;align-items:center;min-height:60px}
header .logo{flex:0 0 auto;width:40px;height:45px}
header .title{flex:1;min-width:0;font-weight:700;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
header .title small{display:block;font:500 11px/1.3 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.langs{display:flex;gap:4px}
.langs button{min-width:var(--touch);min-height:var(--touch);border-radius:999px;border:var(--border);background:var(--surface);color:var(--ink);font:600 13px var(--sans);cursor:pointer}
.langs button[aria-pressed=true]{background:var(--ink);color:#fff}
main{max-width:720px;margin:0 auto;padding:16px 16px 104px}
.say{display:flex;gap:10px;align-items:flex-end;margin:4px 0 14px}
.say .char{flex:0 0 auto;width:76px;height:86px}
.bubble{flex:1;background:var(--surface);border:var(--border);border-radius:4px 14px 14px 14px;padding:10px 12px;margin:0;font-family:var(--hand);font-size:22px;line-height:1.15;color:var(--blue);position:relative}
.card{background:var(--surface);border:var(--border);border-radius:var(--r-md);padding:16px;margin:12px 0}
.card[data-report],form.card{box-shadow:var(--raised)}
.small{font-size:14px;color:var(--ink2)}
.meter{height:8px;border-radius:999px;background:var(--surface);border:1.5px solid var(--ink);overflow:hidden}.meter>div{height:100%;background:var(--blue);transition:width .2s var(--ease)}
button,input,textarea,select{font:inherit;color:inherit}
button.primary{width:100%;min-height:var(--tap);border:var(--border);border-radius:999px;background:var(--blue);color:#fff;font-weight:600;font-size:16px;padding:10px 18px;cursor:pointer;margin-top:8px}
button.primary:hover{background:var(--blue-d)}button.primary:active{transform:translateY(1px)}
button.link{min-height:var(--touch);background:none;border:0;color:var(--blue);font-weight:600;padding:0 6px;text-align:start;text-decoration:underline;cursor:pointer}
button.sec{min-height:var(--touch);border-radius:999px;border:var(--border);background:var(--surface);color:var(--ink);font-weight:600;padding:0 16px;cursor:pointer}
button.sec.warn{border-color:var(--safety);color:var(--safety-text)}
input[type=email],input[type=url],input[type=password],input[type=file],textarea,select{width:100%;font-size:16px;border:var(--border);border-radius:var(--r-md);background:var(--surface);padding:12px;margin:6px 0;min-height:var(--touch)}
textarea{min-height:110px;resize:vertical}
input[type=file]{padding:10px;background:var(--paper)}
label.small{display:block;font-weight:600;color:var(--ink)}
.el{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;text-align:start;background:var(--surface);border:0;border-bottom:var(--dash);padding:14px;margin:0;font:inherit;color:inherit;cursor:pointer}
.el:first-of-type{border-top:var(--border)}
main>.el{border-inline:var(--border)}.el:hover{background:var(--paper)}
.el b{flex:1;font-weight:600}.el small,.el .cnt{font:500 12px var(--mono);color:var(--muted)}
.el .dot{flex:0 0 auto;width:28px;height:28px;border-radius:50%;border:2px solid var(--ink);background:var(--surface)}
.el .dot.done{background:var(--ok);border-color:var(--ok);box-shadow:inset 0 0 0 5px var(--ok),inset 0 0 0 8px #fff}
.el .dot.warn{background:var(--safety);border-color:var(--safety)}
.tag{display:inline-flex;align-items:center;gap:6px;font:500 11px/1.4 var(--mono);letter-spacing:.06em;text-transform:uppercase;padding:2px 8px;border-radius:999px;border:1.5px solid currentColor;color:var(--ink2);margin-block:0 6px;margin-inline:0 4px;background:transparent}
.tag.unknown{color:var(--muted)}.tag.hi{color:var(--safety-text)}
.tag::before{content:"";width:10px;height:10px;border-radius:50%;flex:0 0 auto;border:1.5px solid currentColor}
.tag[data-k=confirmed]{color:var(--blue)}.tag[data-k=confirmed]::before{background:var(--blue)}
.tag[data-k=reported]::before{border-radius:6px 6px 6px 1px}
.tag[data-k=inferred]{color:var(--blue)}.tag[data-k=inferred]::before{border-style:dashed}
.tag[data-k=unknown]::before,.tag[data-k=unconfirmed]::before{content:"?";width:auto;height:auto;border:0;font-weight:700}
.st{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}
.st button{min-height:var(--tap);border-radius:var(--r-md);border:var(--border);background:var(--surface);font-weight:600;font-size:15px;color:var(--ink);padding:6px 10px;cursor:pointer}
.st button[aria-pressed=true]{background:var(--ink);color:#fff}
.st button[data-s=attention][aria-pressed=true]{background:var(--safety);border-color:var(--safety)}
.st button[data-s=ok][aria-pressed=true]{background:var(--ok);border-color:var(--ok)}
.saved{font:500 12px var(--mono);color:var(--blue);min-height:16px}.err{color:var(--safety-text)!important;font-family:var(--sans);font-size:14px}
.saved.err{display:block;background:var(--safety-t);border:2px solid var(--safety);border-radius:var(--r-md);padding:10px 12px;margin:8px 0}
nav.tabs{position:fixed;inset-inline:0;bottom:0;z-index:10;display:grid;grid-template-columns:repeat(var(--n,5),minmax(0,1fr));background:var(--surface);border-top:var(--border);padding-bottom:env(safe-area-inset-bottom)}
nav.tabs button{min-height:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11.5px;font-weight:500;color:var(--ink);background:none;border:0;cursor:pointer}
nav.tabs button svg{width:22px;height:22px}
nav.tabs button[aria-current=page]{color:var(--blue);font-weight:700;box-shadow:inset 0 3px 0 var(--blue)}
footer{font-size:13px;color:var(--ink2);margin-top:20px;border-top:var(--dash);padding-top:10px}
.photos{margin-top:12px;border-top:var(--dash);padding-top:10px}
.thumbs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0}
.thumb{aspect-ratio:1;width:100%;height:auto;border-radius:10px;border:var(--border);padding:0;overflow:hidden;background:var(--paper);color:var(--muted);font-size:11px;cursor:pointer}
.thumb img{width:100%;height:100%;object-fit:cover;display:block}
.pbtn{display:inline-flex;align-items:center;justify-content:center;position:relative;min-height:var(--tap);padding:0 18px;border:2px dashed var(--ink);border-radius:var(--r-md);color:var(--ink);font-weight:600;margin-block:6px 0;margin-inline:0 8px;background:var(--surface);overflow:hidden;cursor:pointer}
.pbtn input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:0;cursor:pointer}
.preview{margin:8px 0}.preview img{max-width:100%;max-height:45vh;border-radius:10px;border:var(--border);display:block}
.viewer{position:fixed;inset:0;z-index:20;background:rgba(43,47,54,.94);display:flex;flex-direction:column;padding:10px;gap:10px}
.viewer .img{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;color:#fff}
.viewer img{max-width:100%;max-height:100%;object-fit:contain}
.viewer .bar{display:flex;gap:10px;padding-bottom:env(safe-area-inset-bottom)}
.viewer button{flex:1;min-height:var(--tap);border-radius:999px;border:var(--border);background:var(--surface);font-weight:700}
.viewer .danger{background:var(--safety-t);color:var(--safety-text);border-color:var(--safety)}
.ovrow{padding:12px 0;border-bottom:var(--dash)}.ovrow:last-child{border-bottom:0}
.notice{background:var(--blue-t);border:2px solid var(--blue);color:var(--ink);padding:12px 14px;border-radius:var(--r-md);font-size:14px;margin:10px 0}
.notice[data-ov=analysis]{background:var(--marker-t);border:2px dashed var(--ink)}
select{appearance:auto}
.qrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.qrow button{flex:1 1 130px}
.ans{background:var(--paper);border:1.5px solid var(--rule);border-inline-start:4px solid var(--rule);padding:8px 10px;margin:6px 0;border-radius:10px;white-space:pre-wrap;font-size:15px}
.claim{display:inline-flex;font:500 11px/1.4 var(--mono);text-transform:uppercase;letter-spacing:.06em;color:var(--ink2);border:1.5px solid currentColor;border-radius:999px;padding:2px 8px;margin:6px 0 0}
.qtext{white-space:pre-wrap;margin:4px 0 8px}
details summary{min-height:var(--touch);display:flex;align-items:center;color:var(--blue);font-weight:600;cursor:pointer}
.tr{margin:6px 0 8px;padding:10px 12px;background:var(--paper);border:1.5px solid var(--rule);border-radius:10px}
.trtext{white-space:pre-wrap;margin:4px 0}.trmeta{font:12px var(--mono);color:var(--muted)}
.stale{color:var(--safety-text);font-size:13px;margin:4px 0}
.trrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.trrow button,.trrow select{flex:1 1 130px;min-height:var(--touch);margin:0}
.show{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;padding:20px;background:var(--surface);color:var(--ink);gap:12px}
.showbar{display:flex;gap:8px;flex-wrap:wrap}.showbar button{flex:1 1 110px;min-height:var(--touch);border-radius:999px;border:var(--border);background:var(--surface);color:var(--ink);font-weight:600}
.showtext{flex:1;display:flex;align-items:center;justify-content:center;text-align:center;font-size:clamp(28px,8vw,56px);line-height:1.3;font-weight:600;padding:8px;white-space:pre-wrap;overflow-wrap:anywhere}
.showtext.none{font-size:18px;font-weight:400;color:var(--ink2)}
.shownav{display:flex;gap:8px;align-items:center;justify-content:space-between;padding-bottom:env(safe-area-inset-bottom)}
.shownav button{min-width:72px;min-height:var(--tap);border-radius:999px;border:var(--border);background:var(--surface);font-size:22px}
.empty{text-align:center;padding:12px 0}.empty .char{width:110px;height:124px}
@media(min-width:640px){.st{grid-template-columns:repeat(4,minmax(0,1fr))}main{padding-inline:24px}}
@media(min-width:1024px){main{padding-top:32px}.say .char{width:96px;height:108px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
@media print{header,nav.tabs{display:none}body{background:#fff}}
.hand{font-family:var(--hand);font-size:22px;line-height:1.15;color:var(--blue);margin:6px 0}
/* K-020 landing: existing tokens and components only (card, primary/sec buttons, bubble, greet pose) */
.home{flex:1;min-width:0;display:flex;gap:8px;align-items:center;color:inherit;text-decoration:none;border-radius:var(--r-md)}.home:focus-visible{outline:3px solid var(--blue);outline-offset:2px}.home .title{display:block}
header .homelink{flex:none;white-space:nowrap}
.gallery{margin:-4px 0 10px}.g-main{display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in}
.g-main img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:var(--r-md)}
.g-thumbs{display:flex;gap:6px;margin-top:6px;overflow-x:auto}.g-th{flex:0 0 auto;padding:0;border:0;background:none;cursor:zoom-in}
.g-th img{display:block;width:72px;height:56px;object-fit:cover;border-radius:6px}
.c-head{margin:6px 0 4px}.c-title{margin:0 0 4px;font-size:21px;line-height:1.25}.c-price{font:700 24px var(--sans);color:var(--blue-d)}
.c-where{margin:4px 0 0;color:var(--muted)}.c-sec{padding:10px 0;border-top:1px solid var(--line)}.c-sec h3{margin:0 0 6px;font-size:15px}
dl.c-facts{display:grid;grid-template-columns:minmax(90px,38%) 1fr;gap:4px 12px;margin:0}dl.c-facts dt{color:var(--muted)}dl.c-facts dd{margin:0}
.c-doc{margin-inline-start:6px;font-size:11px;color:var(--ok-t,var(--muted));white-space:nowrap}
ul.c-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}ul.c-chips li{padding:4px 10px;border-radius:999px;background:var(--blue-t);color:var(--blue-d)}
ul.c-docs{margin:0;padding:0;list-style:none}ul.c-docs li{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0}
.lightbox{position:fixed;inset:0;z-index:20;background:rgba(20,22,26,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px}
.lightbox img{max-width:100%;max-height:78vh;border-radius:6px}.lb-credit{color:#bbb;font-size:11px;margin:2px 0 0}.lb-cap{color:#fff;margin:8px 0 0}
.lb-x,.lb-prev,.lb-next{position:absolute;min-width:var(--touch);min-height:var(--touch);border:0;border-radius:999px;background:rgba(255,255,255,.15);color:#fff;font-size:26px;cursor:pointer}
.lb-x{top:12px;inset-inline-end:12px}.lb-prev{left:8px;top:50%}.lb-next{right:8px;top:50%}
.q-more{margin:6px 0}.q-more summary{cursor:pointer;color:var(--muted)}
.card.flat{box-shadow:none}.langsw{position:relative;margin-inline-start:auto}.langsw .langbtn{cursor:pointer;padding:6px 10px;border:var(--border);border-radius:10px;font-weight:600;background:var(--surface)}.langsw .ln-langs{display:none}.langsw.open .ln-langs{position:absolute;inset-inline-end:0;top:calc(100% + 6px);z-index:30;background:var(--surface);border:var(--border);border-radius:12px;padding:8px;display:grid;gap:6px;min-width:200px;box-shadow:0 6px 20px rgba(0,0,0,.15)}.dot.mat{background:linear-gradient(90deg,var(--blue) 50%,transparent 50%);border:2px solid var(--blue)}.qr{width:200px;height:200px;display:block;margin:8px auto;background:#fff;border:var(--border)}.handoff{text-align:center}.handoff input{margin:6px 0}.obs{margin:6px 0}.q-more{display:inline-block}.q-more summary{cursor:pointer;padding:6px 12px;border:var(--border);border-radius:10px;list-style:none}.q-more[open]{display:block;width:100%}.spkey{margin:6px 0}.spnum{font-family:var(--hand);font-size:34px;color:var(--blue);line-height:1}.spbar{display:grid;grid-template-columns:34% 1fr auto;gap:6px;align-items:center;margin:3px 0}.spbarbg{background:var(--surface-2,#eee);border-radius:6px;height:12px}.spbarfg{height:12px;border-radius:6px;background:#c2491a}.spbarfg.after{background:#2f7d4f}.spbarfg.lim{background:#2b2f36}.spover{color:#c2491a;font-weight:700}.spdet,.spform{margin:6px 0}.spdet summary,.spform summary{cursor:pointer;color:var(--blue)}.spjson{white-space:pre-wrap;font-size:12px;margin:4px 0}.spform label{display:block;margin:6px 0}.muted{color:var(--muted)}.tag.mini{font-size:10px;margin-inline-start:6px;vertical-align:middle}
.ovrow.price{font:700 22px var(--sans)}img.orig{display:block;max-width:100%;margin-top:8px;border:var(--border);border-radius:var(--r-md)}
.joke{font-size:19px;margin:4px 0 12px}.back{margin:4px 0 0}ul.talk{margin:6px 0;padding-inline-start:20px}ul.talk li{margin:6px 0;line-height:1.45}
.flow-actions{display:flex;flex-direction:column;gap:10px;margin-top:8px}.flow-actions .sec{width:100%;min-height:var(--tap)}
.wait{display:flex;flex-direction:column;align-items:center;gap:12px;margin:28px 0}
.wait-art{position:relative;width:170px;height:190px}.wait-art .char{position:absolute;inset:0;width:170px;height:190px}.wait-art .pb{opacity:0}
.wait-art .doc{position:absolute;inset-inline-start:-6px;bottom:24px;width:34px;height:44px;background:var(--surface) repeating-linear-gradient(transparent 0 8px,var(--line) 8px 9px);border:var(--border);border-radius:3px}
.wait-art .gauge{position:absolute;inset-inline-end:-8px;bottom:36px;width:44px;height:26px;border:var(--border);border-radius:24px 24px 4px 4px;background:var(--surface)}
.wait-art .gauge i{position:absolute;bottom:2px;left:50%;width:2px;height:18px;background:var(--safety);transform-origin:50% 100%;transform:rotate(-30deg)}
@media (prefers-reduced-motion:no-preference){.wait-art .pa{animation:wPose 3.2s infinite}.wait-art .pb{animation:wPose 3.2s 1.6s infinite}
 .wait-art .doc{animation:wDoc 2.4s ease-in-out infinite}.wait-art .gauge i{animation:wNeedle 1.6s ease-in-out infinite alternate}}
@keyframes wPose{0%,45%{opacity:1}50%,95%{opacity:0}100%{opacity:1}}
@keyframes wDoc{0%,100%{translate:0 0;rotate:-4deg}50%{translate:0 -6px;rotate:4deg}}
@keyframes wNeedle{from{transform:rotate(-35deg)}to{transform:rotate(35deg)}}
.ln-title{font-family:var(--hand);color:var(--blue);font-size:30px;margin:8px 0 4px}
.ln-langs{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.ln-lang{min-height:var(--tap);padding:8px 16px;border:var(--border);border-radius:999px;background:var(--surface);color:var(--ink);font:600 15px var(--sans);cursor:pointer}
.ln-lang.on{background:var(--blue);color:#fff}
.ln-actions .primary,.ln-actions .sec{width:100%}
.ln-about{margin:8px 0}.ln-about h3{font-size:19px;margin:6px 0}.ln-about p{margin:6px 0;line-height:1.5}.ln-motto{font-size:22px;margin-top:10px}
.ln-steps{padding-inline-start:22px;margin:6px 0}.ln-steps li{margin:4px 0}
/* RTL (Hebrew): design HANDOFF §6 — logical layout, Plex Sans Hebrew, no letter-spacing or uppercase, mirrored character and bubble */
[dir=rtl]{--sans:'IBM Plex Sans Hebrew','IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif;--hand:'IBM Plex Sans Hebrew','IBM Plex Sans',sans-serif}
[dir=rtl] header .title small,[dir=rtl] .tag,[dir=rtl] .claim,[dir=rtl] .saved,[dir=rtl] .el small,[dir=rtl] .el .cnt,[dir=rtl] .trmeta{font-family:var(--sans);letter-spacing:0;text-transform:none;font-weight:600}
[dir=rtl] .saved.err{font-weight:500}
[dir=rtl] .bubble,[dir=rtl] .hand{font-family:var(--sans);font-weight:500;font-size:17px;line-height:1.45}
[dir=rtl] .bubble{border-radius:14px 4px 14px 14px}
.splash{position:fixed;inset:0;z-index:50;background:var(--paper);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;animation:pop .2s var(--ease)}
.splash .char{width:140px;height:158px}.splash-t{font-weight:700;font-size:22px;margin:0}.splash .hand{max-width:28ch}
@keyframes pop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
header .savestate{display:block;font:500 11px/1.3 var(--mono);color:var(--blue);min-height:14px}header .savestate.err{color:var(--safety-text)}
[dir=rtl] header .savestate{font-family:var(--sans);font-weight:600}
fieldset.st{border:0;padding:0;min-width:0}
.st .tile{position:relative;display:flex;align-items:center;justify-content:center;text-align:center;min-height:var(--tap);border-radius:var(--r-md);border:var(--border);background:var(--surface);font-weight:600;font-size:15px;color:var(--ink);padding:6px 10px;cursor:pointer}
.st .tile input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
.st .tile:has(input:focus-visible){outline:3px solid var(--marker);outline-offset:2px}
.st .tile:has(input:checked){background:var(--ink);color:#fff}
.st .tile[data-s=attention]:has(input:checked){background:var(--safety);border-color:var(--safety)}
.st .tile[data-s=ok]:has(input:checked){background:var(--ok);border-color:var(--ok)}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}
.chips button{min-height:var(--touch);border-radius:999px;border:1.5px solid var(--ink);background:var(--surface);padding:0 14px;font-weight:600;cursor:pointer}
.chips button[aria-pressed=true]{background:var(--ink);color:#fff}
.critm{display:inline-flex;flex:0 0 auto}.critm svg,svg.crit{width:18px;height:18px}
.crittext{color:var(--safety-text)!important;font-weight:600}
.el .chev{flex:0 0 auto;font-size:22px;color:var(--muted)}
.thumbw{position:relative}.thumbx{position:absolute;top:4px;inset-inline-end:4px;width:36px;height:36px;border-radius:50%;border:2px solid var(--ink);background:var(--surface);font-size:20px;line-height:1;cursor:pointer}
.showtext.large{font-size:clamp(34px,10vw,68px)}
h1:focus,h2:focus{outline:none}
.langs.script button{min-width:var(--touch);padding:0 10px}
.langs.script{align-items:center}.script-legend{font-weight:600;margin-inline-end:4px}
/* the Serbian script group takes its own row under the header on narrow screens: no sideways scroll */
header{flex-wrap:wrap}header .langs.script{flex:1 0 100%;justify-content:flex-end}
@media(min-width:900px){header{flex-wrap:nowrap}header .langs.script{flex:0 0 auto}}
label.check{display:flex;gap:8px;align-items:center;min-height:var(--touch)}label.check input{width:20px;height:20px}
/* desktop ≥1024: tabs become a left sidebar (inline-start), content beside it (HANDOFF §2, §8) */
@media(min-width:1024px){body.has-tabs nav.tabs{top:61px;bottom:0;inset-inline-start:0;inset-inline-end:auto;width:248px;grid-template-columns:1fr;grid-auto-rows:min-content;align-content:start;border-top:0;border-inline-end:var(--border);padding:12px 0}
 body.has-tabs nav.tabs button{flex-direction:row;justify-content:flex-start;gap:12px;min-height:52px;padding-inline:20px;font-size:15px}
 body.has-tabs nav.tabs button[aria-current=page]{box-shadow:inset 4px 0 0 var(--blue)}[dir=rtl] body.has-tabs nav.tabs button[aria-current=page]{box-shadow:inset -4px 0 0 var(--blue)}
 body.has-tabs main{margin-inline-start:max(248px,calc((100% - 720px) / 2));padding-bottom:40px}}
/* ≥1280: companion column at the inline end with the character and the tip; the in-content tip is not repeated */
@media(min-width:1280px){body.has-tabs main>.say:first-of-type{position:fixed;top:84px;inset-inline-end:24px;width:300px;flex-direction:column;align-items:center;text-align:center;margin:0;z-index:4}
 body.has-tabs main>.say:first-of-type .char{width:120px;height:136px}body.has-tabs main>.say:first-of-type .bubble{width:100%;border-radius:14px}
 body.has-tabs main{margin-inline-start:max(272px,calc((100% - 720px - 324px) / 2));margin-inline-end:auto;max-width:min(720px,calc(100% - 272px - 348px))}}
[dir=rtl] .char{transform:scaleX(-1)}
/* chevrons are bidi-mirrored characters (‹ ›): the browser mirrors them in RTL; .flip is for SVG icons */
.flip{display:inline-block}[dir=rtl] .flip{transform:scaleX(-1)}
[dir=rtl] input[type=email],[dir=rtl] input[type=url]{text-align:left}
.langs button:lang(he){font-family:'IBM Plex Sans','IBM Plex Sans Hebrew',sans-serif}
@media(max-width:400px){.langs{gap:2px}.langs button{font-size:12px}header{gap:6px;padding-inline:8px}}

`;

const UI_JS = String.raw`(function(){
'use strict';
var D=JSON.parse(document.getElementById('boot').textContent);
// K-020 open demo mode: the browser never sends a sign-in cookie, so every request is a guest request (accounts stay on the
// server). An old sign-in or registration address lands on the welcome page with a clean URL.
if(!D.accountsUi){var nativeFetch=window.fetch.bind(window);window.fetch=function(u,o){o=Object.assign({},o||{});o.credentials='omit';return nativeFetch(u,o);};}
try{if(location.pathname!=='/'||/[?&](view|action|page|step)=/.test(location.search)||location.hash)history.replaceState(null,'','/');}catch(e){}
var T={
 ru:{app:'Your Little Engineer',sub:'Осмотр недвижимости',token:'Серверный токен (нужен один раз)',demo:'Открыть демонстрационный дом',resume:'Продолжить осмотр',begin:'Начать осмотр',all:'Все элементы',of:'из',st_not_checked:'Не проверено',st_ok:'Без замечаний',st_attention:'Замечание',st_not_applicable:'Не применимо',comment:'Комментарий: что увидели?',saving:'Сохраняю…',saved:'Сохранено',fail:'Не удалось сохранить. Попробуйте ещё раз.',claimed:'Заявлено',unknown:'Не указано',general:'Общий пункт',nav:'К списку элементов',reset:'Начать заново',demoNote:'Демо: вымышленный двухэтажный дом, Сербия, около 160 м². Предварительный визуальный осмотр, не техническое заключение.',loadErr:'Не удалось открыть кейс. Проверьте токен.',done:'Отмечено',disc:'Это предварительный осмотр. Он не заменяет инженера, юриста или нотариуса.'},
 sr:{app:'Your Little Engineer',sub:'Pregled nekretnine',token:'Serverski token (treba jednom)',demo:'Otvori demo kuću',resume:'Nastavi pregled',begin:'Počni pregled',all:'Svi elementi',of:'od',st_not_checked:'Nije provereno',st_ok:'Bez primedbi',st_attention:'Primedba',st_not_applicable:'Nije primenljivo',comment:'Komentar: šta ste videli?',saving:'Čuvam…',saved:'Sačuvano',fail:'Čuvanje nije uspelo. Pokušajte ponovo.',claimed:'Navedeno',unknown:'Nije navedeno',general:'Opšta stavka',nav:'Nazad na elemente',reset:'Počni iznova',demoNote:'Demo: izmišljena dvospratna kuća, Srbija, oko 160 m². Preliminarni vizuelni pregled, nije stručni nalaz.',loadErr:'Slučaj nije moguće otvoriti. Proverite token.',done:'Označeno',disc:'Ovo je preliminarni pregled. Ne zamenjuje inženjera, advokata ili beležnika.'},
 en:{app:'Your Little Engineer',sub:'Property walk-through',token:'Server token (needed once)',demo:'Open the demo house',resume:'Resume inspection',begin:'Start inspection',all:'All elements',of:'of',st_not_checked:'Not checked',st_ok:'Nothing seen',st_attention:'Attention',st_not_applicable:'Not applicable',comment:'Comment: what did you see?',saving:'Saving…',saved:'Saved',fail:'Could not save. Please retry.',claimed:'Claimed',unknown:'Not stated',general:'General item',nav:'Back to elements',reset:'Start over',demoNote:'Demo: fictional two-storey house, Serbia, about 160 m². Preliminary visual walk-through, not an engineering conclusion.',loadErr:'Could not open the case. Check the token.',done:'Marked',disc:'This is a preliminary walk-through. It does not replace an engineer, lawyer or notary.'},
 he:{app:"Your Little Engineer",sub:"בדיקת נכס",token:"אסימון שרת (פעם אחת)",demo:"פתיחת בית לדוגמה",resume:"המשך הבדיקה",begin:"התחלת הבדיקה",all:"כל האזורים",of:"מתוך",st_not_checked:"לא נבדק",st_ok:"לא נראתה בעיה",st_attention:"נראתה בעיה",st_not_applicable:"לא ניתן לבדוק",comment:"הערה: מה ראיתם?",saving:"שומר…",saved:"נשמר",fail:"השמירה נכשלה. נסו שוב.",claimed:"נטען",unknown:"לא צוין",general:"פריט כללי",nav:"חזרה לאזורים",reset:"להתחיל מחדש",demoNote:"הדגמה: בית דו־קומתי בדיוני בסרביה, כ־160 מ״ר. בדיקה חזותית מקדימה, לא חוות דעת הנדסית.",loadErr:"לא ניתן לפתוח את התיק.",done:"סומן",disc:"זו בדיקה מקדימה. היא אינה מחליפה מהנדס, עורך דין או נוטריון."}
};
var TP={
 ru:{sellerLang:'Язык продавца',forSeller:'Для продавца',trWait:'Перевожу…',trRetry:'Перевести ещё раз',exAns:'Использовать данные примера',exAnsNote:'Вымышленный ответ примера.',qMore:'Ещё',secList:'К списку разделов',photoCam:'Сфотографировать',photoPick:'Загрузить фото',photos:'Фото',send:'Отправить',cancel:'Отмена',preparing:'Готовлю фото…',uploading:'Отправляю…',uploaded:'Фото сохранено. Его видно и на другом устройстве.',photoFail:'Не удалось отправить фото. Попробуйте ещё раз.',tooBig:'Фото слишком большое.',unsupported:'Этот формат не подходит. Нужны JPEG, PNG или WebP.',heic:'Браузер не смог открыть это фото (возможно, HEIC). Сделайте снимок камерой или выберите JPEG, PNG, WebP.',dup:'Это фото уже прикреплено к пункту.',limit:'К одному пункту можно прикрепить не больше 10 фото.',storageDown:'Хранилище фото сейчас недоступно. Попробуйте позже.',del:'Удалить фото',delConfirm:'Удалить это фото?',close:'Закрыть',viewerAlt:'Фото осмотра',previewAlt:'Предпросмотр',kb:'КБ',mb:'МБ'},
 sr:{sellerLang:'Jezik prodavca',forSeller:'Za prodavca',trWait:'Prevodim…',trRetry:'Prevedi ponovo',exAns:'Koristi podatke primera',exAnsNote:'Izmišljen odgovor iz primera.',qMore:'Još',secList:'Na listu odeljaka',photoCam:'Slikaj',photoPick:'Otpremi fotografiju',photos:'Fotografije',send:'Pošalji',cancel:'Otkaži',preparing:'Pripremam fotografiju…',uploading:'Šaljem…',uploaded:'Fotografija je sačuvana. Vidi se i na drugom uređaju.',photoFail:'Slanje nije uspelo. Pokušajte ponovo.',tooBig:'Fotografija je prevelika.',unsupported:'Format nije podržan. Potrebni su JPEG, PNG ili WebP.',heic:'Pregledač nije mogao da otvori fotografiju (možda HEIC). Slikajte kamerom ili izaberite JPEG, PNG, WebP.',dup:'Ova fotografija je već priložena stavci.',limit:'Uz jednu stavku može najviše 10 fotografija.',storageDown:'Skladište fotografija trenutno nije dostupno. Pokušajte kasnije.',del:'Obriši fotografiju',delConfirm:'Obrisati ovu fotografiju?',close:'Zatvori',viewerAlt:'Fotografija pregleda',previewAlt:'Pregled',kb:'KB',mb:'MB'},
 en:{sellerLang:'Seller’s language',forSeller:'For the seller',trWait:'Translating…',trRetry:'Translate again',exAns:'Use the example data',exAnsNote:'Fictional example answer.',qMore:'More',secList:'To the list of sections',photoCam:'Take a photo',photoPick:'Upload photo',photos:'Photos',send:'Send',cancel:'Cancel',preparing:'Preparing photo…',uploading:'Uploading…',uploaded:'Photo saved. It shows on the other device too.',photoFail:'Could not send the photo. Please retry.',tooBig:'The photo is too large.',unsupported:'Unsupported format. Use JPEG, PNG or WebP.',heic:'The browser could not open this photo (maybe HEIC). Take a new photo with the camera or pick JPEG, PNG, WebP.',dup:'This photo is already attached to the item.',limit:'At most 10 photos per item.',storageDown:'Photo storage is unavailable right now. Please try later.',del:'Delete photo',delConfirm:'Delete this photo?',close:'Close',viewerAlt:'Inspection photo',previewAlt:'Preview',kb:'KB',mb:'MB'},
 he:{sellerLang:"שפת המוכר",forSeller:"למוכר",trWait:"מתרגם…",trRetry:"לתרגם שוב",exAns:"להשתמש בנתוני הדוגמה",exAnsNote:"תשובת דוגמה בדויה.",qMore:"עוד",secList:"לרשימת הקטעים",photoCam:"צילום",photoPick:"העלאת תמונה",photos:"תמונות",send:"שליחה",cancel:"ביטול",preparing:"מכין את התמונה…",uploading:"מעלה…",uploaded:"התמונה נשמרה. היא מופיעה גם במכשיר השני.",photoFail:"שליחת התמונה נכשלה. נסו שוב.",tooBig:"התמונה גדולה מדי.",unsupported:"הפורמט אינו נתמך. השתמשו ב־JPEG, PNG או WebP.",heic:"הדפדפן לא הצליח לפתוח את התמונה (אולי HEIC). צלמו מחדש במצלמה או בחרו JPEG, PNG, WebP.",dup:"התמונה הזו כבר מצורפת לפריט.",limit:"עד 10 תמונות לפריט.",storageDown:"אחסון התמונות אינו זמין כרגע. נסו מאוחר יותר.",del:"מחיקת התמונה",delConfirm:"למחוק את התמונה?",close:"סגירה",viewerAlt:"תמונה מהבדיקה",previewAlt:"תצוגה מקדימה",kb:"ק״ב",mb:"מ״ב"}
};
var KEY='yle.v1';
var st={lang:'ru',caseId:null,token:null,sessionId:null,data:null,view:'start',element:null,busy:false,bubble:null,flash:null,pending:null,photoMsg:null,viewer:null,overview:null,rpMsg:null,demoMsg:null,questions:null,qFail:false,qDraft:{text:'',itemId:'',priority:'normal',lang:''},qEdit:null,qEditText:'',qAnswering:null,aDraft:{},qMsg:null,aLang:{},qTarget:{},trEdit:null,trText:'',showIdx:0,showMode:'seller',script:'lat'};
try{var s=JSON.parse(localStorage.getItem(KEY)||'{}');if(s.lang)st.lang=s.lang;st.caseId=s.caseId||null;st.token=s.token||null;st.sessionId=s.sessionId||null;}catch(e){}
function persist(){try{localStorage.setItem(KEY,JSON.stringify({lang:st.lang,caseId:st.caseId,token:st.token,sessionId:st.sessionId,uiScript:st.uiScript}));}catch(e){}}
var TQ={
 ru:{qs_observed:'Проверено вами при осмотре',qs_partial:'Проверено частично',obsTitle:'Ваши записи при осмотре',obsNote:'Это ваши наблюдения, а не ответ продавца.',questions:'Вопросы продавцу',qNote:'Ответы продавца это сведения со слов продавца. Они не проверены и не являются подтверждёнными фактами.',qNew:'Новый вопрос',qPlaceholder:'О чём спросить продавца?',qItem:'Пункт осмотра',qNoItem:'Без привязки к пункту',qPriority:'Важность',pr_low:'Низкая',pr_normal:'Обычная',pr_high:'Высокая',qAdd:'Добавить вопрос',qEmpty:'Вопросов пока нет. Запишите то, что хотите уточнить.',qs_open:'Без ответа',qs_answered:'Есть ответ',qs_no_answer:'Продавец не ответил',qAnswer:'Ответ продавца',qAnswerPlaceholder:'Что сказал продавец?',qSaveAnswer:'Сохранить ответ',qNoAnswerBtn:'Продавец не ответил',qEdit:'Изменить',qSave:'Сохранить',qCancel:'Отмена',qDelete:'Удалить',qDeleteConfirm:'Удалить этот вопрос? Записи об ответах останутся в истории кейса.',qClaim:'Со слов продавца, не проверено',qEarlier:'Прежние ответы',qBack:'К списку элементов',qLoadFail:'Не удалось загрузить вопросы. Остальной осмотр работает.',qSaveFail:'Не удалось сохранить. Попробуйте ещё раз.',qConflict:'Запись уже изменили. Список обновлён, повторите действие.',qInvalid:'Проверьте текст: он не должен быть пустым или слишком длинным.',qLink:'Вопрос продавцу',qOpenWord:'без ответа',qRetry:'Повторить',qLang:'Язык текста',qAnswerLang:'Язык ответа',l_ru:'русский',l_sr:'сербский',l_en:'английский',qTranslateSeller:'Перевести для продавца',qTranslateTo:'Перевести на',qTranslating:'Перевожу…',qTranslation:'Перевод',trMachine:'машинный перевод',trManual:'введён вручную',trMock:'тестовый перевод',trNote:'Перевод помогает понять текст, но не подтверждает, что ответ правдив.',trStale:'Текст изменили после перевода. Переведите заново.',trManualBtn:'Ввести перевод вручную',trEdit:'Исправить перевод',trNotConfigured:'Автоперевод пока не подключён. Перевод можно ввести вручную.',trUnavailable:'Сервис перевода сейчас недоступен. Попробуйте позже или введите перевод вручную.',trLimit:'Достигнут лимит переводов. Введите перевод вручную.',showSeller:'Показать продавцу',showBack:'Назад к осмотру',showOther:'Показать оригинал',showSerbian:'Показать по-сербски',showCyr:'Ћирилица',showLat:'Latinica',showNone:'Нет перевода на сербский. Переведите вопрос и вернитесь сюда.',showNoOther:'У этого вопроса нет перевода.',showPrev:'Предыдущий вопрос',showNext:'Следующий вопрос'},
 sr:{qs_observed:'Proverili ste na pregledu',qs_partial:'Delimično provereno',obsTitle:'Vaše beleške sa pregleda',obsNote:'Ovo su vaša zapažanja, a ne odgovor prodavca.',questions:'Pitanja za prodavca',qNote:'Odgovori prodavca su podaci sa reči prodavca. Nisu provereni i nisu potvrđene činjenice.',qNew:'Novo pitanje',qPlaceholder:'Šta želite da pitate prodavca?',qItem:'Stavka pregleda',qNoItem:'Bez veze sa stavkom',qPriority:'Važnost',pr_low:'Niska',pr_normal:'Uobičajena',pr_high:'Visoka',qAdd:'Dodaj pitanje',qEmpty:'Još nema pitanja. Zapišite šta želite da razjasnite.',qs_open:'Bez odgovora',qs_answered:'Ima odgovor',qs_no_answer:'Prodavac nije odgovorio',qAnswer:'Odgovor prodavca',qAnswerPlaceholder:'Šta je rekao prodavac?',qSaveAnswer:'Sačuvaj odgovor',qNoAnswerBtn:'Prodavac nije odgovorio',qEdit:'Izmeni',qSave:'Sačuvaj',qCancel:'Otkaži',qDelete:'Obriši',qDeleteConfirm:'Obrisati ovo pitanje? Zapisi o odgovorima ostaju u istoriji slučaja.',qClaim:'Prema prodavcu, nije provereno',qEarlier:'Raniji odgovori',qBack:'Nazad na elemente',qLoadFail:'Pitanja nije moguće učitati. Ostatak pregleda radi.',qSaveFail:'Čuvanje nije uspelo. Pokušajte ponovo.',qConflict:'Zapis je već izmenjen. Lista je osvežena, ponovite radnju.',qInvalid:'Proverite tekst: ne sme biti prazan ni predugačak.',qLink:'Pitanje za prodavca',qOpenWord:'bez odgovora',qRetry:'Pokušaj ponovo',qLang:'Jezik teksta',qAnswerLang:'Jezik odgovora',l_ru:'ruski',l_sr:'srpski',l_en:'engleski',qTranslateSeller:'Prevedi za prodavca',qTranslateTo:'Prevedi na',qTranslating:'Prevodim…',qTranslation:'Prevod',trMachine:'mašinski prevod',trManual:'ručno uneto',trMock:'probni prevod',trNote:'Prevod pomaže da se tekst razume, ali ne potvrđuje da je odgovor tačan.',trStale:'Tekst je izmenjen posle prevoda. Prevedite ponovo.',trManualBtn:'Unesi prevod ručno',trEdit:'Ispravi prevod',trNotConfigured:'Automatski prevod još nije uključen. Prevod možete uneti ručno.',trUnavailable:'Servis za prevod trenutno nije dostupan. Pokušajte kasnije ili unesite prevod ručno.',trLimit:'Dostignuto je ograničenje prevoda. Unesite prevod ručno.',showSeller:'Prikaži prodavcu',showBack:'Nazad na pregled',showOther:'Prikaži original',showSerbian:'Prikaži na srpskom',showCyr:'Ћирилица',showLat:'Latinica',showNone:'Nema prevoda na srpski. Prevedite pitanje i vratite se ovde.',showNoOther:'Ovo pitanje nema prevod.',showPrev:'Prethodno pitanje',showNext:'Sledeće pitanje'},
 en:{qs_observed:'Checked by you at the visit',qs_partial:'Partly checked',obsTitle:'Your notes from the visit',obsNote:'These are your own observations, not the seller’s answer.',questions:'Seller questions',qNote:'The answers are what the seller said. They are not verified and are not confirmed facts.',qNew:'New question',qPlaceholder:'What do you want to ask the seller?',qItem:'Inspection item',qNoItem:'Not linked to an item',qPriority:'Priority',pr_low:'Low',pr_normal:'Normal',pr_high:'High',qAdd:'Add question',qEmpty:'No questions yet. Write down what you want to clarify.',qs_open:'No answer yet',qs_answered:'Answered',qs_no_answer:'Seller did not answer',qAnswer:'Seller answer',qAnswerPlaceholder:'What did the seller say?',qSaveAnswer:'Save answer',qNoAnswerBtn:'Seller did not answer',qEdit:'Edit',qSave:'Save',qCancel:'Cancel',qDelete:'Delete',qDeleteConfirm:'Delete this question? Answer records stay in the case history.',qClaim:'Seller claim, not verified',qEarlier:'Earlier answers',qBack:'Back to elements',qLoadFail:'Could not load the questions. The rest of the inspection works.',qSaveFail:'Could not save. Please retry.',qConflict:'The record was changed meanwhile. The list is refreshed, please repeat.',qInvalid:'Check the text: it must not be empty or too long.',qLink:'Seller question',qOpenWord:'unanswered',qRetry:'Retry',qLang:'Text language',qAnswerLang:'Answer language',l_ru:'Russian',l_sr:'Serbian',l_en:'English',qTranslateSeller:'Translate for the seller',qTranslateTo:'Translate to',qTranslating:'Translating…',qTranslation:'Translation',trMachine:'machine translation',trManual:'entered by hand',trMock:'test translation',trNote:'A translation helps to understand the text. It does not confirm that the answer is true.',trStale:'The text was edited after it was translated. Translate again.',trManualBtn:'Enter translation by hand',trEdit:'Correct translation',trNotConfigured:'Automatic translation is not connected yet. You can enter the translation by hand.',trUnavailable:'The translation service is unavailable right now. Try later or enter the translation by hand.',trLimit:'The translation limit is reached. Enter the translation by hand.',showSeller:'Show to the seller',showBack:'Back to the inspection',showOther:'Show original',showSerbian:'Show in Serbian',showCyr:'Ћирилица',showLat:'Latinica',showNone:'No Serbian translation yet. Translate the question and come back.',showNoOther:'This question has no translation.',showPrev:'Previous question',showNext:'Next question'},
 he:{qs_observed:"נבדק על ידך בביקור",qs_partial:"נבדק חלקית",obsTitle:"ההערות שלך מהביקור",obsNote:"אלה התצפיות שלך, לא תשובת המוכר.",questions:"שאלות למוכר",qNote:"התשובות הן דברי המוכר. הן לא אומתו ואינן עובדות מאושרות.",qNew:"שאלה חדשה",qPlaceholder:"מה תרצו לשאול את המוכר?",qItem:"פריט בדיקה",qNoItem:"לא מקושר לפריט",qPriority:"חשיבות",pr_low:"נמוכה",pr_normal:"רגילה",pr_high:"גבוהה",qAdd:"הוספת שאלה",qEmpty:"אין עדיין שאלות. רשמו מה תרצו לברר.",qs_open:"אין תשובה עדיין",qs_answered:"נענתה",qs_no_answer:"המוכר לא ענה",qAnswer:"תשובת המוכר",qAnswerPlaceholder:"מה אמר המוכר?",qSaveAnswer:"שמירת התשובה",qNoAnswerBtn:"המוכר לא ענה",qEdit:"עריכה",qSave:"שמירה",qCancel:"ביטול",qDelete:"מחיקה",qDeleteConfirm:"למחוק את השאלה? רישומי התשובות נשארים בהיסטוריית התיק.",qClaim:"טענת המוכר, לא אומתה",qEarlier:"תשובות קודמות",qBack:"חזרה לאזורים",qLoadFail:"לא ניתן לטעון את השאלות. שאר הבדיקה עובדת.",qSaveFail:"השמירה נכשלה. נסו שוב.",qConflict:"הרשומה שונתה בינתיים. הרשימה רועננה, חזרו על הפעולה.",qInvalid:"בדקו את הטקסט: הוא לא יכול להיות ריק או ארוך מדי.",qLink:"שאלה למוכר",qOpenWord:"בלי תשובה",qRetry:"לנסות שוב",qLang:"שפת הטקסט",qAnswerLang:"שפת התשובה",l_ru:"רוסית",l_sr:"סרבית",l_en:"אנגלית",qTranslateSeller:"תרגום למוכר",qTranslateTo:"תרגום אל",qTranslating:"מתרגם…",qTranslation:"תרגום",trMachine:"תרגום מכונה",trManual:"הוזן ידנית",trMock:"תרגום בדיקה",trNote:"התרגום עוזר להבין את הטקסט. הוא לא מאשר שהתשובה נכונה.",trStale:"הטקסט נערך אחרי התרגום. תרגמו שוב.",trManualBtn:"הזנת תרגום ידנית",trEdit:"תיקון התרגום",trNotConfigured:"תרגום אוטומטי עדיין לא מחובר. אפשר להזין תרגום ידנית.",trUnavailable:"שירות התרגום אינו זמין כרגע. נסו מאוחר יותר או הזינו תרגום ידנית.",trLimit:"הגעתם למגבלת התרגומים. הזינו תרגום ידנית.",showSeller:"להציג למוכר",showBack:"חזרה לבדיקה",showOther:"הצגת המקור",showSerbian:"הצגה בסרבית",showCyr:"Ћирилица",showLat:"Latinica",showNone:"אין עדיין תרגום לסרבית. תרגמו את השאלה וחזרו לכאן.",showNoOther:"לשאלה הזו אין תרגום.",showPrev:"השאלה הקודמת",showNext:"השאלה הבאה"}
};
var TO={
 ru:{demoBusy:'Сейчас создано слишком много демо-дел. Попробуйте позже.',demoOff:'Демо здесь недоступно.',demoFail:'Не удалось открыть демо. Попробуйте ещё раз.',rpTitle:'Протокол осмотра',rpNote:'Протокол собирается из записей этого осмотра, на языке интерфейса.',rpOpen:'Открыть протокол',rpPdf:'Скачать PDF',rpMaking:'Готовлю протокол…',rpDone:'Протокол готов.',rpFail:'Не удалось подготовить протокол. Попробуйте ещё раз.',ovDemoApt:'Открыть демонстрационную квартиру',ovTitle:'Что мы узнали',ovNote:'Сводка по присланным материалам. Это не осмотр и не заключение. Тексты объявления и продавца — непроверенные заявления.',ov_confirmed:'подтверждено',ov_reported:'со слов',ov_inferred:'вывод',ov_unknown:'неизвестно',ov_characteristics:'Что известно',ov_uncertain:'Заявлено, но не проверено',ov_contradictions:'Противоречия',ov_missing:'Чего не хватает до покупки',ov_focus:'На что посмотреть',ov_next:'Следующие шаги',ov_unsupported:'Не обработано',ovSrc:'Источник',ovGen:'Сформировано'},
 sr:{demoBusy:'Trenutno je napravljeno previše demo slučajeva. Pokušajte kasnije.',demoOff:'Demo ovde nije dostupan.',demoFail:'Demo nije moguće otvoriti. Pokušajte ponovo.',rpTitle:'Zapisnik pregleda',rpNote:'Zapisnik se pravi iz beležaka ovog pregleda, na jeziku interfejsa.',rpOpen:'Otvori zapisnik',rpPdf:'Preuzmi PDF',rpMaking:'Pripremam zapisnik…',rpDone:'Zapisnik je spreman.',rpFail:'Zapisnik nije moguće pripremiti. Pokušajte ponovo.',ovDemoApt:'Otvori demo stan',ovTitle:'Šta smo saznali',ovNote:'Sažetak dostavljenih materijala. Ovo nije pregled ni nalaz. Tekst oglasa i reči prodavca su neprovereni navodi.',ov_confirmed:'potvrđeno',ov_reported:'prema navodima',ov_inferred:'zaključak',ov_unknown:'nepoznato',ov_characteristics:'Šta je poznato',ov_uncertain:'Navedeno, ali nije provereno',ov_contradictions:'Protivrečnosti',ov_missing:'Šta nedostaje pre kupovine',ov_focus:'Na šta obratiti pažnju',ov_next:'Sledeći koraci',ov_unsupported:'Nije obrađeno',ovSrc:'Izvor',ovGen:'Generisano'},
 en:{demoBusy:'Too many demo cases were created just now. Please try later.',demoOff:'The demo is not available here.',demoFail:'Could not open the demo. Please retry.',rpTitle:'Inspection protocol',rpNote:'The protocol is built from the notes of this inspection, in the interface language.',rpOpen:'Open protocol',rpPdf:'Download PDF',rpMaking:'Preparing the protocol…',rpDone:'Protocol ready.',rpFail:'Could not prepare the protocol. Please retry.',ovDemoApt:'Open the demo apartment',ovTitle:'What we learned',ovNote:'Summary of the supplied material. Not an inspection or an opinion. Listing and seller texts are unverified claims.',ov_confirmed:'confirmed',ov_reported:'reported',ov_inferred:'inferred',ov_unknown:'unknown',ov_characteristics:'What is known',ov_uncertain:'Claimed, not verified',ov_contradictions:'Contradictions',ov_missing:'Missing before purchase',ov_focus:'What to look at',ov_next:'Next steps',ov_unsupported:'Not processed',ovSrc:'Source',ovGen:'Generated by'},
 he:{demoBusy:"נוצרו עכשיו יותר מדי תיקי הדגמה. נסו מאוחר יותר.",demoOff:"ההדגמה אינה זמינה כאן.",demoFail:"לא ניתן לפתוח את ההדגמה. נסו שוב.",rpTitle:"פרוטוקול בדיקה",rpNote:"הפרוטוקול נבנה מההערות של הבדיקה הזו, בשפת הממשק.",rpOpen:"פתיחת הפרוטוקול",rpPdf:"הורדת PDF",rpMaking:"מכין את הפרוטוקול…",rpDone:"הפרוטוקול מוכן.",rpFail:"לא ניתן להכין את הפרוטוקול. נסו שוב.",ovDemoApt:"פתיחת דירה לדוגמה",ovTitle:"מה למדנו",ovNote:"סיכום של החומרים שנמסרו. זו לא בדיקה ולא חוות דעת. טקסטים של מודעה ומוכר הם טענות שלא אומתו.",ov_confirmed:"אומת",ov_reported:"נטען",ov_inferred:"הוסק",ov_unknown:"לא ידוע",ov_characteristics:"מה ידוע",ov_uncertain:"נטען — לא אומת",ov_contradictions:"סתירות",ov_missing:"חסר לפני רכישה",ov_focus:"מה לבדוק",ov_next:"הצעדים הבאים",ov_unsupported:"לא עובד",ovSrc:"מקור",ovGen:"נוצר על ידי"}
};
// K-016: sign-in, portfolio and account texts. No technical token is ever shown or asked for.
var TA={
 ru:{acTitle:'Вход или регистрация',acEmail:'Email',acBadEmail:'Проверьте адрес email.',acBusy:'Слишком много попыток. Попробуйте позже.',acFail:'Не получилось. Попробуйте ещё раз.',acPrivacy:'Условия использования и политика конфиденциальности ещё готовятся. Не загружайте чужие документы и лишние личные данные.',pfTitle:'Мои объекты',pfEmpty:'Пока пусто. Начните новое исследование.',pfNew:'Новое исследование',pfNewNote:'Добавьте свои материалы или подготовленный пример. Тип объекта система определит сама.',pfApt:'Пример материалов: квартира',pfHouse:'Пример материалов: дом',pfBack:'← Мои объекты',pfFail:'Не удалось создать исследование. Попробуйте ещё раз.',pfOpenFail:'Не удалось открыть объект.',acAccount:'Аккаунт',acSince:'С нами с',acExport:'Скачать мои данные (JSON)',acDelete:'Запросить удаление аккаунта',acDelConfirm:'Отправить запрос на удаление аккаунта? Удаление выполняется вручную после проверки.',acDelDone:'Запрос записан. Удаление выполняется вручную после проверки, пока не автоматически.',acSignOut:'Выйти',t_house:'Дом',t_apartment:'Квартира',t_other:'Объект'},
 sr:{acTitle:'Prijava ili registracija',acEmail:'Email',acBadEmail:'Proverite email adresu.',acBusy:'Previše pokušaja. Pokušajte kasnije.',acFail:'Nije uspelo. Pokušajte ponovo.',acPrivacy:'Uslovi korišćenja i politika privatnosti su još u pripremi. Ne otpremajte tuđa dokumenta i suvišne lične podatke.',pfTitle:'Moje nekretnine',pfEmpty:'Još ništa. Započnite novo istraživanje.',pfNew:'Novo istraživanje',pfNewNote:'Dodajte svoje materijale ili pripremljeni primer. Tip nekretnine sistem određuje sam.',pfApt:'Primer materijala: stan',pfHouse:'Primer materijala: kuća',pfBack:'← Moje nekretnine',pfFail:'Istraživanje nije napravljeno. Pokušajte ponovo.',pfOpenFail:'Nekretnina nije otvorena.',acAccount:'Nalog',acSince:'Sa nama od',acExport:'Preuzmi moje podatke (JSON)',acDelete:'Zatraži brisanje naloga',acDelConfirm:'Poslati zahtev za brisanje naloga? Brisanje se radi ručno posle provere.',acDelDone:'Zahtev je zabeležen. Brisanje se radi ručno posle provere, još ne automatski.',acSignOut:'Odjava',t_house:'Kuća',t_apartment:'Stan',t_other:'Nekretnina'},
 en:{acTitle:'Sign in or create an account',acEmail:'Email',acBadEmail:'Please check the email address.',acBusy:'Too many attempts. Please try later.',acFail:'That did not work. Please try again.',acPrivacy:'Terms of use and the privacy policy are still being prepared. Do not upload other people\u2019s documents or extra personal data.',pfTitle:'My properties',pfEmpty:'Nothing yet. Start a new research.',pfNew:'New research',pfNewNote:'Add your own materials or a prepared sample. The system works out the property type itself.',pfApt:'Sample materials: apartment',pfHouse:'Sample materials: house',pfBack:'← My properties',pfFail:'Could not create the research. Please retry.',pfOpenFail:'Could not open the property.',acAccount:'Account',acSince:'Member since',acExport:'Download my data (JSON)',acDelete:'Request account deletion',acDelConfirm:'Send a request to delete your account? Deletion is done manually after a check.',acDelDone:'Request recorded. Deletion is done manually after a check; not automatic yet.',acSignOut:'Sign out',t_house:'House',t_apartment:'Apartment',t_other:'Property'},
 he:{acTitle:"כניסה או הרשמה",acEmail:"דוא״ל",acBadEmail:"בדקו את כתובת הדוא״ל.",acBusy:"יותר מדי ניסיונות. נסו מאוחר יותר.",acFail:"זה לא הצליח. נסו שוב.",acPrivacy:"תנאי השימוש ומדיניות הפרטיות עדיין בהכנה. אל תעלו מסמכים של אנשים אחרים או מידע אישי מיותר.",pfTitle:"הנכסים שלי",pfEmpty:"עדיין אין כלום. התחילו בחינה חדשה.",pfNew:"בחינה חדשה",pfNewNote:"הוסיפו חומרים משלכם או דוגמה מוכנה. המערכת קובעת בעצמה את סוג הנכס.",pfApt:"חומרים לדוגמה: דירה",pfHouse:"חומרים לדוגמה: בית",pfBack:"→ הנכסים שלי",pfFail:"לא ניתן ליצור את הבחינה. נסו שוב.",pfOpenFail:"לא ניתן לפתוח את הנכס.",acAccount:"חשבון",acSince:"חבר מאז",acExport:"הורדת הנתונים שלי (JSON)",acDelete:"בקשה למחיקת החשבון",acDelConfirm:"לשלוח בקשה למחיקת החשבון? המחיקה מתבצעת ידנית אחרי בדיקה.",acDelDone:"הבקשה נרשמה. המחיקה מתבצעת ידנית אחרי בדיקה, עדיין לא אוטומטית.",acSignOut:"יציאה",t_house:"בית",t_apartment:"דירה",t_other:"נכס"}
};
// K-018 implementation: e-mail code sign-in (Neon Auth email OTP), portfolios, material protection classes, Serbian script.
var TK={
 ru:{acWhy:'Нужен только email. Мы пришлём шестизначный код, пароль не нужен. Новый адрес — новый аккаунт.',acSendCode:'Получить код',acCodeSent:'Если адрес верный, код уже отправлен. Код действует несколько минут.',acCode:'Код из письма (6 цифр)',acVerify:'Войти',acResend:'Отправить код ещё раз',acResendIn:'Новый код можно запросить через ',acSec:' с',acOtherEmail:'Другой email',acCodeShape:'Введите 6 цифр из письма.',code_invalid:'Код неверный. Проверьте цифры и попробуйте ещё раз.',code_expired:'Код устарел. Запросите новый.',too_many_attempts:'Слишком много неверных попыток. Запросите новый код.',too_many_requests:'Слишком много запросов. Попробуйте позже.',auth_unavailable:'Вход сейчас недоступен. Попробуйте позже.',pfPortfolio:'Портфель',pfDefault:'Основной',pfNewPf:'Новый портфель',pfPfName:'Название портфеля',pfCreatePf:'Создать портфель',pfPfFail:'Не удалось создать портфель.',pfPfLimit:'Достигнут предел портфелей.',pfAll:'Все портфели',mPrivate:'Приватный материал: не отправлять в AI',mImgNote:'Фото, планы и чертежи хранятся закрыто. AI читает их, чтобы найти сведения об объекте. Распознавания лиц нет.',mExactAddr:'Точный адрес нужен для этого анализа (отправить его в AI)',mExactAddrNote:'Без отметки улица и номер дома в AI не уходят. В вашем отчёте адрес остаётся.',ai_blocked_privacy:'Ни один материал нельзя безопасно отправить в AI. Показан результат по правилам.',cls_public:'публичный',cls_private:'приватный',cls_mixed:'смешанный',prSent:'передан в AI в защищённом виде',prNotSent:'не передан в AI',prTitle:'Защита материалов',addrWithheld:'Точный адрес в AI не передавался.',addrSent:'Точный адрес передан в AI по вашей отметке.',srScript:'Сербский алфавит',scLat:'Latinica',scCyr:'Ћирилица',fxNote:'Тестовая версия для жюри. Загружайте только вымышленные материалы. Настоящие документы и чужие личные данные не загружайте.',fxConfirm:'Мои материалы вымышленные (не настоящие документы)',fxNeed:'Подтвердите, что материалы вымышленные. Настоящие документы в тестовой версии не принимаются.',cfText:'Я вправе предоставить эти материалы и принимаю условия их обработки (черновик условий).',cfNeed:'Подтвердите, что вы вправе предоставить материалы и принимаете условия обработки.',rpAi:'Составить предварительный отчёт (AI)',rpAiBusy:'AI составляет отчёт… Это может занять до двух минут.',rpAiDone:'Предварительный отчёт AI готов. Он есть в HTML и PDF.',rpAiFail:'AI сейчас не смог составить отчёт. Попробуйте ещё раз.',rpAiOff:'AI здесь не подключён.'},
 sr:{acWhy:'Potreban je samo email. Poslaćemo šestocifreni kod, lozinka nije potrebna. Nova adresa — novi nalog.',acSendCode:'Pošalji kod',acCodeSent:'Ako je adresa ispravna, kod je poslat. Kod važi nekoliko minuta.',acCode:'Kod iz poruke (6 cifara)',acVerify:'Prijavi se',acResend:'Pošalji kod ponovo',acResendIn:'Novi kod možete zatražiti za ',acSec:' s',acOtherEmail:'Drugi email',acCodeShape:'Unesite 6 cifara iz poruke.',code_invalid:'Kod nije tačan. Proverite cifre i pokušajte ponovo.',code_expired:'Kod je istekao. Zatražite novi.',too_many_attempts:'Previše netačnih pokušaja. Zatražite novi kod.',too_many_requests:'Previše zahteva. Pokušajte kasnije.',auth_unavailable:'Prijava trenutno nije dostupna. Pokušajte kasnije.',pfPortfolio:'Portfelj',pfDefault:'Osnovni',pfNewPf:'Novi portfelj',pfPfName:'Naziv portfelja',pfCreatePf:'Napravi portfelj',pfPfFail:'Portfelj nije napravljen.',pfPfLimit:'Dostignut je najveći broj portfelja.',pfAll:'Svi portfelji',mPrivate:'Privatan materijal: ne slati AI-ju',mImgNote:'Fotografije, planovi i crteži čuvaju se zatvoreno. AI ih čita da pronađe podatke o nekretnini. Nema prepoznavanja lica.',mExactAddr:'Tačna adresa je potrebna za ovu analizu (poslati je AI-ju)',mExactAddrNote:'Bez oznake ulica i broj ne idu AI-ju. U vašem izveštaju adresa ostaje.',ai_blocked_privacy:'Nijedan materijal ne može bezbedno da se pošalje AI-ju. Prikazan je rezultat po pravilima.',cls_public:'javni',cls_private:'privatni',cls_mixed:'mešoviti',prSent:'poslat AI-ju u zaštićenom obliku',prNotSent:'nije poslat AI-ju',prTitle:'Zaštita materijala',addrWithheld:'Tačna adresa nije poslata AI-ju.',addrSent:'Tačna adresa je poslata AI-ju po vašoj oznaci.',srScript:'Pismo',scLat:'Latinica',scCyr:'Ћирилица',fxNote:'Probna verzija za žiri. Otpremajte samo izmišljene materijale. Ne otpremajte prava dokumenta ni tuđe lične podatke.',fxConfirm:'Moji materijali su izmišljeni (nisu prava dokumenta)',fxNeed:'Potvrdite da su materijali izmišljeni. Prava dokumenta se u probnoj verziji ne primaju.',cfText:'Imam pravo da dostavim ove materijale i prihvatam uslove njihove obrade (nacrt uslova).',cfNeed:'Potvrdite da imate pravo da dostavite materijale i da prihvatate uslove obrade.',rpAi:'Sastavi preliminarni izveštaj (AI)',rpAiBusy:'AI sastavlja izveštaj… Može trajati do dva minuta.',rpAiDone:'Preliminarni izveštaj AI je gotov. Nalazi se u HTML i PDF.',rpAiFail:'AI trenutno nije uspeo da sastavi izveštaj. Pokušajte ponovo.',rpAiOff:'AI ovde nije povezan.'},
 en:{acWhy:'Only an email is needed. We send a 6-digit code; no password. A new address creates a new account.',acSendCode:'Send me a code',acCodeSent:'If the address is valid, a code is on its way. The code works for a few minutes.',acCode:'Code from the email (6 digits)',acVerify:'Sign in',acResend:'Send the code again',acResendIn:'You can ask for a new code in ',acSec:' s',acOtherEmail:'Use another email',acCodeShape:'Enter the 6 digits from the email.',code_invalid:'The code is wrong. Check the digits and try again.',code_expired:'The code has expired. Ask for a new one.',too_many_attempts:'Too many wrong attempts. Ask for a new code.',too_many_requests:'Too many requests. Please try later.',auth_unavailable:'Sign-in is not available right now. Please try later.',pfPortfolio:'Portfolio',pfDefault:'Main',pfNewPf:'New portfolio',pfPfName:'Portfolio name',pfCreatePf:'Create portfolio',pfPfFail:'Could not create the portfolio.',pfPfLimit:'The portfolio limit is reached.',pfAll:'All portfolios',mPrivate:'Private material: do not send to the AI',mImgNote:'Photos, plans and drawings are stored privately. The AI reads them to find facts about the property. There is no face recognition.',mExactAddr:'The exact address is needed for this analysis (send it to the AI)',mExactAddrNote:'Without this mark the street and number do not go to the AI. Your report keeps the address.',ai_blocked_privacy:'No material can be sent to the AI safely. The rules result is shown.',cls_public:'public',cls_private:'private',cls_mixed:'mixed',prSent:'sent to the AI as a protected copy',prNotSent:'not sent to the AI',prTitle:'Material protection',addrWithheld:'The exact address was not sent to the AI.',addrSent:'The exact address was sent to the AI as you marked.',srScript:'Serbian script',scLat:'Latinica',scCyr:'Ћирилица',fxNote:'Test version for the jury. Upload fictional materials only. Do not upload real documents or other people\u2019s personal data.',fxConfirm:'My materials are fictional (not real documents)',fxNeed:'Please confirm the materials are fictional. Real documents are not accepted in the test version.',cfText:'I may provide these materials and I accept the terms of their processing (draft terms).',cfNeed:'Please confirm that you may provide the materials and accept the processing terms.',rpAi:'Write the preliminary report (AI)',rpAiBusy:'The AI is writing the report… This can take up to two minutes.',rpAiDone:'The AI preliminary report is ready. It is in the HTML and PDF.',rpAiFail:'The AI could not write the report right now. Please try again.',rpAiOff:'AI is not connected here.'},
 he:{acWhy:"צריך רק כתובת דוא״ל. נשלח קוד בן 6 ספרות, בלי סיסמה. כתובת חדשה יוצרת חשבון חדש.",acSendCode:"שלחו לי קוד",acCodeSent:"אם הכתובת תקינה, הקוד כבר נשלח. הקוד תקף כמה דקות.",acCode:"הקוד מהמכתב (6 ספרות)",acVerify:"כניסה",acResend:"שליחת הקוד שוב",acResendIn:"אפשר לבקש קוד חדש בעוד ",acSec:" שנ׳",acOtherEmail:"כתובת דוא״ל אחרת",acCodeShape:"הקלידו את 6 הספרות מהמכתב.",code_invalid:"הקוד שגוי. בדקו את הספרות ונסו שוב.",code_expired:"פג תוקף הקוד. בקשו קוד חדש.",too_many_attempts:"יותר מדי ניסיונות שגויים. בקשו קוד חדש.",too_many_requests:"יותר מדי בקשות. נסו מאוחר יותר.",auth_unavailable:"הכניסה אינה זמינה כרגע. נסו מאוחר יותר.",pfPortfolio:"תיק",pfDefault:"ראשי",pfNewPf:"תיק חדש",pfPfName:"שם התיק",pfCreatePf:"יצירת תיק",pfPfFail:"לא ניתן ליצור את התיק.",pfPfLimit:"הגעתם למספר התיקים המרבי.",pfAll:"כל התיקים",mPrivate:"חומר פרטי: לא לשלוח ל־AI",mImgNote:"תמונות, תוכניות ושרטוטים נשמרים באופן סגור. ה־AI קורא אותם כדי למצוא מידע על הנכס. אין זיהוי פנים.",mExactAddr:"הכתובת המדויקת נחוצה לניתוח הזה (לשלוח אותה ל־AI)",mExactAddrNote:"בלי הסימון הרחוב ומספר הבית לא נשלחים ל־AI. בדוח שלכם הכתובת נשארת.",ai_blocked_privacy:"אי אפשר לשלוח אף חומר ל־AI בבטחה. מוצגת תוצאה לפי כללים.",cls_public:"ציבורי",cls_private:"פרטי",cls_mixed:"מעורב",prSent:"נשלח ל־AI כעותק מוגן",prNotSent:"לא נשלח ל־AI",prTitle:"הגנה על החומרים",addrWithheld:"הכתובת המדויקת לא נשלחה ל־AI.",addrSent:"הכתובת המדויקת נשלחה ל־AI לפי הסימון שלכם.",srScript:"כתב סרבי",scLat:'Latinica',scCyr:'Ћирилица',fxNote:"גרסת בדיקה לשופטים. העלו רק חומרים בדיוניים. אל תעלו מסמכים אמיתיים או מידע אישי של אחרים.",fxConfirm:"החומרים שלי בדיוניים (לא מסמכים אמיתיים)",fxNeed:"אשרו שהחומרים בדיוניים. מסמכים אמיתיים לא מתקבלים בגרסת הבדיקה.",cfText:"מותר לי למסור את החומרים האלה ואני מקבל/ת את תנאי העיבוד שלהם (טיוטת תנאים).",cfNeed:"אשרו שמותר לכם למסור את החומרים ושאתם מקבלים את תנאי העיבוד.",rpAi:"כתיבת דוח מקדים (AI)",rpAiBusy:"ה־AI כותב את הדוח… זה יכול לקחת עד שתי דקות.",rpAiDone:"הדוח המקדים של ה־AI מוכן. הוא נמצא ב־HTML וב־PDF.",rpAiFail:"ה־AI לא הצליח לכתוב את הדוח כרגע. נסו שוב.",rpAiOff:"ה־AI לא מחובר כאן."}
};
// K-017: materials and analysis texts (RU/SR/EN; Hebrew UI is not built yet).
var TM={
 ru:{tipLook:'Выбирайте, что посмотреть. Порядок любой.',tipItem:'Отметьте, что видно. Скрытое я не вижу.',tipQuestions:'Спросите продавца. Его ответы я запишу как слова продавца.',tabOverview:'Обзор',tabLook:'Осмотр',tabQuestions:'Вопросы',tabReport:'Протокол',tabMore:'Объекты',tabSections:'Разделы',rpSay:'Протокол собирается из ваших записей. Я не ставлю диагнозов.',pfEmptySay:'Здесь будут ваши объекты. Начнём с первого.',mTitle:'Материалы об объекте',mAddTo:'Добавить материалы к объекту',mIntro:'Добавьте описание, документы PDF или фото. Тип объекта система определит сама.',mText:'Текст объявления или заметки',mRole:'Чей это текст',r_listing:'Объявление / агент',r_seller:'Слова продавца',r_official:'Официальный документ (реестр, кадастр)',mAddText:'Добавить текст',mFile:'Файл: PDF, JPEG, PNG или WebP, до 3 МБ',mUrl:'Ссылка на объявление',mAddUrl:'Добавить ссылку',mSampleApt:'Пример материалов: квартира',mSampleHouse:'Пример материалов: дом',mList:'Добавлено',mNone:'Пока ничего не добавлено.',mRemove:'Убрать',mRun:'Проанализировать',mBusy:'Анализирую материалы… Это может занять до минуты.',mPrivacy:'В AI уходит только то, что нужно для анализа объекта; email, телефоны и номера документов в тексте мы скрываем. Ссылку на объявление я открываю только по твоей кнопке и только если сайт это разрешает. Оригиналы хранятся приватно.',mNotEnough:'Пока не хватает сведений: тип объекта или площадь неизвестны. Добавьте материалы. Ничего не сохранено.',mTooBig:'Слишком большой файл или запрос (до 3 МБ на файл, до 4 МБ всего).',mBadFile:'Этот файл не подходит. Можно PDF, JPEG, PNG или WebP.',mNoStore:'Хранилище файлов сейчас недоступно. Текст можно добавить.',mFail:'Анализ не удался. Попробуйте ещё раз.',mEmpty:'Добавьте хотя бы один материал.',mReadFail:'Не удалось прочитать файл.',m_text:'Текст',m_pdf:'PDF',m_image:'Фото',m_url:'Ссылка',m_sample:'Пример',aiUsed:'Анализ выполнен AI',aiRules:'Анализ по правилам (не AI)',ai_not_configured:'AI не подключён.',ai_failed:'AI сейчас недоступен, показан результат по правилам. Можно повторить позже.',ai_limit_reached:'Дневной лимит AI исчерпан, показан результат по правилам.',ai_used:'',aiMasked:'Скрыто перед анализом',aiNotSent:'Не отправлено в AI',ov_ai_risks:'Возможные риски (вывод AI, не осмотр)',ov_ai_questions:'Вопросы продавцу (предложение AI)',ov_ai_directions:'Что проверить на осмотре (предложение AI)',ov_unconfirmed:'без подтверждения',ovAddMat:'Добавить материалы и пересчитать',ovInspect:'Перейти к осмотру',mRerun:'Пересчитать анализ'},
 sr:{tipLook:'Birajte šta gledate. Redosled je slobodan.',tipItem:'Označite šta se vidi. Skriveno ne vidim.',tipQuestions:'Pitajte prodavca. Odgovore beležim kao reči prodavca.',tabOverview:'Pregled',tabLook:'Obilazak',tabQuestions:'Pitanja',tabReport:'Zapisnik',tabMore:'Nekretnine',tabSections:'Odeljci',rpSay:'Zapisnik se pravi iz vaših beležaka. Ne postavljam dijagnoze.',pfEmptySay:'Ovde će biti vaše nekretnine. Počnimo od prve.',mTitle:'Materijali o nekretnini',mAddTo:'Dodaj materijale nekretnini',mIntro:'Dodajte opis, PDF dokumenta ili fotografije. Tip nekretnine sistem određuje sam.',mText:'Tekst oglasa ili beleške',mRole:'Čiji je ovo tekst',r_listing:'Oglas / agent',r_seller:'Reči prodavca',r_official:'Zvaničan dokument (katastar, registar)',mAddText:'Dodaj tekst',mFile:'Fajl: PDF, JPEG, PNG ili WebP, do 3 MB',mUrl:'Link oglasa',mAddUrl:'Dodaj link',mSampleApt:'Primer materijala: stan',mSampleHouse:'Primer materijala: kuća',mList:'Dodato',mNone:'Još ništa nije dodato.',mRemove:'Ukloni',mRun:'Analiziraj',mBusy:'Analiziram materijale… Može trajati do jednog minuta.',mPrivacy:'AI dobija samo ono što je potrebno za analizu nekretnine; email, telefone i brojeve dokumenata u tekstu skrivamo. Link oglasa otvaram samo na tvoje dugme i samo ako sajt to dozvoljava. Originali se čuvaju privatno.',mNotEnough:'Još nema dovoljno podataka: tip nekretnine ili površina nisu poznati. Dodajte materijale. Ništa nije sačuvano.',mTooBig:'Fajl ili zahtev je prevelik (do 3 MB po fajlu, do 4 MB ukupno).',mBadFile:'Ovaj fajl nije podržan. Može PDF, JPEG, PNG ili WebP.',mNoStore:'Skladište fajlova trenutno nije dostupno. Tekst možete dodati.',mFail:'Analiza nije uspela. Pokušajte ponovo.',mEmpty:'Dodajte bar jedan materijal.',mReadFail:'Fajl nije moguće pročitati.',m_text:'Tekst',m_pdf:'PDF',m_image:'Fotografija',m_url:'Link',m_sample:'Primer',aiUsed:'Analizu je uradio AI',aiRules:'Analiza po pravilima (nije AI)',ai_not_configured:'AI nije povezan.',ai_failed:'AI trenutno nije dostupan, prikazan je rezultat po pravilima. Pokušajte kasnije.',ai_limit_reached:'Dnevni AI limit je potrošen, prikazan je rezultat po pravilima.',ai_used:'',aiMasked:'Skriveno pre analize',aiNotSent:'Nije poslato AI-ju',ov_ai_risks:'Mogući rizici (zaključak AI, nije pregled)',ov_ai_questions:'Pitanja za prodavca (predlog AI)',ov_ai_directions:'Šta proveriti na pregledu (predlog AI)',ov_unconfirmed:'bez potvrde',ovAddMat:'Dodaj materijale i ponovi analizu',ovInspect:'Idi na pregled',mRerun:'Ponovi analizu'},
 en:{tipLook:'Pick what to look at. Any order.',tipItem:'Mark what you can see. I cannot see hidden things.',tipQuestions:'Ask the seller. I record answers as the seller\u2019s words.',tabOverview:'Overview',tabLook:'Look at',tabQuestions:'Questions',tabReport:'Report',tabMore:'Properties',tabSections:'Sections',rpSay:'The protocol is built from your notes. I do not diagnose.',pfEmptySay:'Your properties will be here. Let us start with the first one.',mTitle:'Materials about the property',mAddTo:'Add materials to this property',mIntro:'Add a description, PDF documents or photos. The system works out the property type itself.',mText:'Listing text or notes',mRole:'Whose text is it',r_listing:'Listing / agent',r_seller:'Seller\u2019s words',r_official:'Official document (register, cadastre)',mAddText:'Add text',mFile:'File: PDF, JPEG, PNG or WebP, up to 3 MB',mUrl:'Listing link',mAddUrl:'Add link',mSampleApt:'Sample materials: apartment',mSampleHouse:'Sample materials: house',mList:'Added',mNone:'Nothing added yet.',mRemove:'Remove',mRun:'Analyse',mBusy:'Analysing the materials… This can take up to a minute.',mPrivacy:'The AI gets only what the property analysis needs; we hide e-mails, phone numbers and document numbers in texts. I open a listing link only when you press the button and only if the site allows it. Originals are stored privately.',mNotEnough:'Not enough information yet: the property type or area is unknown. Add materials. Nothing was saved.',mTooBig:'The file or request is too large (3 MB per file, 4 MB in total).',mBadFile:'This file is not supported. Use PDF, JPEG, PNG or WebP.',mNoStore:'File storage is not available right now. You can still add text.',mFail:'The analysis failed. Please try again.',mEmpty:'Add at least one material.',mReadFail:'Could not read the file.',m_text:'Text',m_pdf:'PDF',m_image:'Photo',m_url:'Link',m_sample:'Sample',aiUsed:'Analysed by AI',aiRules:'Analysed by rules (not AI)',ai_not_configured:'AI is not connected.',ai_failed:'AI is not available right now; the rules result is shown. Try again later.',ai_limit_reached:'The daily AI limit is used up; the rules result is shown.',ai_used:'',aiMasked:'Hidden before the analysis',aiNotSent:'Not sent to the AI',ov_ai_risks:'Possible risks (AI inference, not an inspection)',ov_ai_questions:'Questions for the seller (AI suggestion)',ov_ai_directions:'What to check at the visit (AI suggestion)',ov_unconfirmed:'not confirmed',ovAddMat:'Add materials and analyse again',ovInspect:'Go to the inspection',mRerun:'Analyse again'},
 he:{tipLook:"בחרו מה לבדוק. בכל סדר.",tipItem:"סמנו מה רואים. דברים נסתרים אני לא רואה.",tipQuestions:"שאלו את המוכר. אני רושם את התשובות כדברי המוכר.",tabOverview:"סקירה",tabLook:"מה לבדוק",tabQuestions:"שאלות",tabReport:"דוח",tabMore:"עוד",tabSections:"חלקים",rpSay:"הפרוטוקול נבנה מההערות שלכם. אני לא מאבחן.",pfEmptySay:"כאן יופיעו הנכסים שלכם. נתחיל מהראשון.",mTitle:"חומרים על הנכס",mAddTo:"הוספת חומרים לנכס הזה",mIntro:"הוסיפו תיאור, מסמכי PDF או תמונות. המערכת קובעת בעצמה את סוג הנכס.",mText:"טקסט המודעה או הערות",mRole:"של מי הטקסט",r_listing:"מודעה / סוכן",r_seller:"דברי המוכר",r_official:"מסמך רשמי (טאבו, מרשם)",mAddText:"הוספת טקסט",mFile:"קובץ: PDF, JPEG, PNG או WebP, עד 3 מ״ב",mUrl:"קישור למודעה",mAddUrl:"הוספת קישור",mSampleApt:"חומרים לדוגמה: דירה",mSampleHouse:"חומרים לדוגמה: בית",mList:"נוסף",mNone:"עדיין לא נוסף כלום.",mRemove:"הסרה",mRun:"ניתוח",mBusy:"מנתח את החומרים… זה יכול לקחת עד דקה.",mPrivacy:"ה־AI מקבל רק את מה שנחוץ לניתוח הנכס; אנחנו מסתירים כתובות דוא״ל, מספרי טלפון ומספרי מסמכים בטקסט. אני פותח קישור למודעה רק כשאתה לוחץ על הכפתור ורק אם האתר מאפשר זאת. המקורות נשמרים באופן פרטי.",mNotEnough:"עדיין אין מספיק מידע: סוג הנכס או השטח לא ידועים. הוסיפו חומרים. שום דבר לא נשמר.",mTooBig:"הקובץ או הבקשה גדולים מדי (3 מ״ב לקובץ, 4 מ״ב בסך הכול).",mBadFile:"הקובץ הזה אינו נתמך. השתמשו ב־PDF, JPEG, PNG או WebP.",mNoStore:"אחסון הקבצים אינו זמין כרגע. עדיין אפשר להוסיף טקסט.",mFail:"הניתוח נכשל. נסו שוב.",mEmpty:"הוסיפו לפחות חומר אחד.",mReadFail:"לא ניתן לקרוא את הקובץ.",m_text:"טקסט",m_pdf:"PDF",m_image:"תמונה",m_url:"קישור",m_sample:"דוגמה",aiUsed:"נותח על ידי AI",aiRules:"נותח לפי כללים (לא AI)",ai_not_configured:"ה־AI לא מחובר.",ai_failed:"ה־AI אינו זמין כרגע; מוצגת תוצאה לפי כללים. נסו מאוחר יותר.",ai_limit_reached:"מכסת ה־AI היומית נוצלה; מוצגת תוצאה לפי כללים.",ai_used:"",aiMasked:"הוסתר לפני הניתוח",aiNotSent:"לא נשלח ל־AI",ov_ai_risks:"סיכונים אפשריים (הסקת AI, לא בדיקה)",ov_ai_questions:"שאלות למוכר (הצעת AI)",ov_ai_directions:"מה לבדוק בביקור (הצעת AI)",ov_unconfirmed:"לא אומת",ovAddMat:"הוספת חומרים וניתוח מחדש",ovInspect:"מעבר לבדיקה",mRerun:"ניתוח מחדש"}
};
var TX={
 ru:{mUrlNote:'Ссылка сохраняется, но страница не открывается и не читается. Вставьте текст объявления в поле выше.',mNeedSignIn:'Чтобы сохранить исследование своих материалов, нужен вход в аккаунт. Здесь вход ещё не подключён, поэтому ничего не сохранено. Можно попробовать на примере ниже.',mSamplesTitle:'Нет своих материалов? Попробовать на примере',mSamplesNote:'Это подготовленные вымышленные материалы. Они проходят тот же анализ, тип объекта определяет система.',mOneSample:'Для примера выберите один набор материалов.',mResumeTitle:'Незаконченное обследование',l_he:'иврит',langNotReady:'Иврит пока нельзя сохранить: база данных ещё не обновлена. Ничего не сохранено. Выберите другой язык или попробуйте позже.',skipIntro:'Пропустить заставку',splashSay:'Привет! Я цифровой помощник, а не лицензированный инженер. Помогу ничего не забыть на осмотре.',ss_saving:'Сохраняю…',ss_saved:'✓ Сохранено',ss_fail:'Не сохранено',ss_offline:'Нет сети — изменения не сохраняются',larger:'Крупнее',removePhoto:'Удалить фото',f_all:'Все',f_critical:'Проверить первым',f_open:'Не проверено',f_done:'Готово',critOpen:'Важных пунктов не проверено: ',critical:'Проверить первым',filterLabel:'Фильтр',scriptGroup:'Письмо',langGroup:'Язык',mk_email:'e-mail',mk_phone:'телефоны',mk_iban:'IBAN',mk_card:'номера карт',mk_id_number:'длинные номера',mk_url_query:'параметры ссылок',m2:'м²'},
 sr:{mUrlNote:'Link se čuva, ali se stranica ne otvara i ne čita. Nalepite tekst oglasa u polje iznad.',mNeedSignIn:'Da biste sačuvali istraživanje svojih materijala, potrebna je prijava. Prijava ovde još nije povezana, pa ništa nije sačuvano. Možete probati na primeru ispod.',mSamplesTitle:'Nemate svoje materijale? Probajte na primeru',mSamplesNote:'Ovo su pripremljeni izmišljeni materijali. Prolaze istu analizu, tip nekretnine određuje sistem.',mOneSample:'Za primer izaberite jedan skup materijala.',mResumeTitle:'Nezavršen pregled',l_he:'hebrejski',langNotReady:'Hebrejski još ne može da se sačuva: baza podataka još nije ažurirana. Ništa nije sačuvano. Izaberite drugi jezik ili pokušajte kasnije.',skipIntro:'Preskoči uvod',splashSay:'Zdravo! Ja sam digitalni pomoćnik, a ne licencirani inženjer. Pomoći ću da ništa ne zaboravite na pregledu.',ss_saving:'Čuvam…',ss_saved:'✓ Sačuvano',ss_fail:'Nije sačuvano',ss_offline:'Nema mreže — izmene se ne čuvaju',larger:'Veća slova',removePhoto:'Obriši fotografiju',f_all:'Sve',f_critical:'Proveriti prvo',f_open:'Nije provereno',f_done:'Završeno',critOpen:'Važnih stavki nije provereno: ',critical:'Proveriti prvo',filterLabel:'Filter',scriptGroup:'Pismo',langGroup:'Jezik',mk_email:'e-mail',mk_phone:'telefoni',mk_iban:'IBAN',mk_card:'brojevi kartica',mk_id_number:'dugi brojevi',mk_url_query:'parametri linkova',m2:'m²'},
 en:{mUrlNote:'The link is kept, but the page is not opened or read. Paste the listing text into the field above.',mNeedSignIn:'Saving a research of your own materials needs a signed-in account. Sign-in is not connected here yet, so nothing was saved. You can try an example below.',mSamplesTitle:'No materials of your own? Try an example',mSamplesNote:'These are prepared fictional materials. They go through the same analysis; the system works out the property type.',mOneSample:'For an example, pick one set of materials.',mResumeTitle:'Unfinished inspection',l_he:'Hebrew',langNotReady:'Hebrew cannot be saved yet: the database is not updated yet. Nothing was saved. Choose another language or try later.',skipIntro:'Skip intro',splashSay:'Hi! I am a digital assistant, not a licensed engineer. I help you not to forget anything at a viewing.',ss_saving:'Saving…',ss_saved:'✓ Saved',ss_fail:'Not saved',ss_offline:'Offline — changes are not saved',larger:'Larger text',removePhoto:'Remove photo',f_all:'All',f_critical:'Check first',f_open:'Open',f_done:'Done',critOpen:'Critical items not checked yet: ',critical:'Check first',filterLabel:'Filter',scriptGroup:'Script',langGroup:'Language',mk_email:'e-mails',mk_phone:'phone numbers',mk_iban:'IBAN',mk_card:'card numbers',mk_id_number:'long numbers',mk_url_query:'link parameters',m2:'m²'},
 he:{mUrlNote:'הקישור נשמר, אבל הדף לא נפתח ולא נקרא. הדביקו את טקסט המודעה בשדה שלמעלה.',mNeedSignIn:'כדי לשמור בחינה של החומרים שלכם צריך להתחבר לחשבון. כאן הכניסה עדיין לא מחוברת, ולכן שום דבר לא נשמר. אפשר לנסות על דוגמה למטה.',mSamplesTitle:'אין לכם חומרים? נסו על דוגמה',mSamplesNote:'אלה חומרים בדיוניים מוכנים. הם עוברים את אותו ניתוח, ואת סוג הנכס קובעת המערכת.',mOneSample:'לדוגמה בחרו ערכת חומרים אחת.',mResumeTitle:'בדיקה שלא הסתיימה',l_he:'עברית',langNotReady:'עדיין אי אפשר לשמור עברית: מסד הנתונים עוד לא עודכן. שום דבר לא נשמר. בחרו שפה אחרת או נסו מאוחר יותר.',skipIntro:'דילוג על הפתיח',splashSay:'שלום! אני עוזר דיגיטלי, לא מהנדס מוסמך. אעזור לכם לא לשכוח כלום בביקור בנכס.',ss_saving:'שומר…',ss_saved:'✓ נשמר',ss_fail:'לא נשמר',ss_offline:'אין חיבור — השינויים לא נשמרים',larger:'טקסט גדול יותר',removePhoto:'הסרת תמונה',f_all:'הכול',f_critical:'לבדוק קודם',f_open:'פתוח',f_done:'הושלם',critOpen:'פריטים חשובים שעדיין לא נבדקו: ',critical:'לבדוק קודם',filterLabel:'סינון',scriptGroup:'כתב',langGroup:'שפה',mk_email:'כתובות דוא״ל',mk_phone:'מספרי טלפון',mk_iban:'IBAN',mk_card:'מספרי כרטיסים',mk_id_number:'מספרים ארוכים',mk_url_query:'פרמטרים של קישורים',m2:'מ״ר'}
};
var LANGS=['ru','sr','en','he'],LANG_NAME={ru:'Русский',sr:'Srpski',en:'English',he:'עברית'},LOCALE={ru:'ru-RU',sr:'sr-Latn-RS',en:'en-GB',he:'he-IL'};
// K-020 stage A: open landing page. Texts are preliminary-service wording (no guarantee, no replacement of a survey).
var TL={
 ru:{lnQ:'Собираешься покупать квартиру или дом?',lnHi:'Привет! Я — твой Маленький инженер.',lnP1:'Покажи мне объявление, фотографии и документы. Вместе разберёмся, что тебе предлагают купить, где могут скрываться проблемы и о чём стоит спросить продавца.',lnP2:'Поедем смотреть недвижимость вместе. Я подскажу, на что обратить внимание, помогу разобраться с отоплением, электричеством, сыростью и другими неприятными сюрпризами.',lnP3:'А после осмотра подготовлю для тебя отчёт, чтобы ты мог спокойно принять решение.',lnMotto:'Лучше обнаружить проблему до покупки, чем платить за неё после.',lnLang2:'Выбери язык, на котором будем общаться',lnHello:'Привет! Я твой Маленький инженер. Мы вместе посмотрим дом или квартиру, разберём документы, проверим инженерные системы и состояние здания. Я помогу понять, какие вопросы задать продавцу, какие проблемы стоит проверить и на что обратить внимание перед покупкой.',lnLang:'Выберите язык работы',lnLangNote:'Язык действует до конца этого входа. В следующий раз можно выбрать другой.',lnWhatT:'Что это',lnWhat:'Помощник для предварительного осмотра квартиры или дома перед покупкой. Он работает в телефоне и в браузере.',lnWhoT:'Для кого',lnWho:'Для покупателей жилья, их семей и тех, кто помогает выбрать объект.',lnHowT:'Как это помогает',lnSteps:['Определяем тип объекта и главные характеристики.','Вы загружаете объявление, фото, документы и планы.','AI извлекает и сравнивает сведения из материалов.','Показываем противоречия и то, что пока неизвестно.','Готовим план осмотра именно этого объекта.','Ведём по осмотру здания и инженерных систем.','Готовим вопросы продавцу.','Вы записываете наблюдения, мы собираем отчёт.'],lnGetT:'Что вы получите',lnGet:'Предварительный отчёт: что указано в документах, что сказал продавец, что вы увидели сами, что осталось неизвестным и что стоит проверить со специалистом. Отчёт есть в HTML и PDF.',lnDemo:'Попробовать на готовом примере',lnDemoNote:'Вымышленная квартира, настоящий AI. Email не нужен.',lnOwn:'Проверить свой объект',lnOwnNote:'Без регистрации. Ваш объект виден только с этого устройства.',lnResume:'Продолжить начатый осмотр',lnAccount:'Мой кабинет',lnSignIn:'Войти в свой кабинет',lnDisc:'Это предварительный осмотр. Он не находит все дефекты и не заменяет инженера, юриста или нотариуса.',lnGuestLimit:'Сейчас слишком много новых осмотров. Попробуйте через час.',lnHome:'На главную'},
 sr:{lnQ:'Spremaš se da kupiš stan ili kuću?',lnHi:'Zdravo! Ja sam tvoj Mali inženjer.',lnP1:'Pokaži mi oglas, fotografije i dokumente. Zajedno ćemo videti šta ti nude, gde mogu da se kriju problemi i šta vredi pitati prodavca.',lnP2:'Idemo zajedno da pogledamo nekretninu. Reći ću ti na šta da obratiš pažnju i pomoći ti oko grejanja, struje, vlage i drugih neprijatnih iznenađenja.',lnP3:'A posle pregleda pripremiću ti izveštaj, da možeš mirno da doneseš odluku.',lnMotto:'Bolje je otkriti problem pre kupovine nego plaćati ga posle.',lnLang2:'Izaberi jezik na kom ćemo razgovarati',lnHello:'Zdravo! Ja sam tvoj Mali inženjer. Zajedno ćemo pogledati kuću ili stan, proći kroz dokumente, proveriti instalacije i stanje zgrade. Pomoći ću ti da shvatiš koja pitanja da postaviš prodavcu, koje probleme vredi proveriti i na šta da obratiš pažnju pre kupovine.',lnLang:'Izaberite jezik rada',lnLangNote:'Jezik važi do kraja ove posete. Sledeći put možete izabrati drugi.',lnWhatT:'Šta je ovo',lnWhat:'Pomoćnik za preliminarni pregled stana ili kuće pre kupovine. Radi na telefonu i u pregledaču.',lnWhoT:'Za koga',lnWho:'Za kupce nekretnina, njihove porodice i one koji pomažu u izboru.',lnHowT:'Kako pomaže',lnSteps:['Određujemo tip nekretnine i glavne karakteristike.','Otpremate oglas, fotografije, dokumente i planove.','AI izdvaja i poredi podatke iz materijala.','Pokazujemo protivrečnosti i ono što još nije poznato.','Pravimo plan pregleda baš za ovu nekretninu.','Vodimo vas kroz pregled zgrade i instalacija.','Pripremamo pitanja za prodavca.','Vi beležite zapažanja, mi sastavljamo izveštaj.'],lnGetT:'Šta dobijate',lnGet:'Preliminarni izveštaj: šta piše u dokumentima, šta je rekao prodavac, šta ste sami videli, šta je ostalo nepoznato i šta treba proveriti sa stručnjakom. Izveštaj je u HTML i PDF obliku.',lnDemo:'Probaj na gotovom primeru',lnDemoNote:'Izmišljen stan, pravi AI. Email nije potreban.',lnOwn:'Proveri svoju nekretninu',lnOwnNote:'Bez registracije. Vaša nekretnina se vidi samo sa ovog uređaja.',lnResume:'Nastavi započeti pregled',lnAccount:'Moj nalog',lnSignIn:'Prijavi se na svoj nalog',lnDisc:'Ovo je preliminarni pregled. Ne pronalazi sve nedostatke i ne zamenjuje inženjera, advokata ili beležnika.',lnGuestLimit:'Trenutno ima previše novih pregleda. Pokušajte za sat vremena.',lnHome:'Na početnu'},
 en:{lnQ:'Planning to buy a flat or a house?',lnHi:'Hi! I’m your Little Engineer.',lnP1:'Show me the listing, the photos and the documents. Together we’ll work out what you are being offered, where problems may hide and what to ask the seller.',lnP2:'Let’s go and see the property together. I’ll tell you what to look at and help you with heating, electricity, damp and other nasty surprises.',lnP3:'And after the visit I’ll prepare a report for you, so you can make your decision calmly.',lnMotto:'Better to find a problem before you buy than to pay for it afterwards.',lnLang2:'Choose the language we’ll talk in',lnHello:'Hi! I\u2019m your Little Engineer. Together we\u2019ll look at a house or a flat, go through the documents, check the building services and the state of the building. I\u2019ll help you see which questions to ask the seller, which problems are worth checking and what to pay attention to before you buy.',lnLang:'Choose your working language',lnLangNote:'The language stays for this visit. Next time you can choose another one.',lnWhatT:'What it is',lnWhat:'An assistant for a preliminary look at a flat or a house before you buy. It works on a phone and in a browser.',lnWhoT:'Who it is for',lnWho:'For home buyers, their families and anyone who helps them choose.',lnHowT:'How it helps',lnSteps:['We find the property type and the main facts.','You upload the listing, photos, documents and plans.','The AI extracts and compares what the materials say.','We show contradictions and what is still unknown.','We make an inspection plan for this property.','We guide you through the building and its services.','We prepare questions for the seller.','You record what you see; we build the report.'],lnGetT:'What you get',lnGet:'A preliminary report: what the documents say, what the seller said, what you saw yourself, what is still unknown and what to check with a specialist. As HTML and PDF.',lnDemo:'Try a ready example',lnDemoNote:'A fictional flat, the real AI. No email needed.',lnOwn:'Check my own property',lnOwnNote:'No registration. Your property is visible only from this device.',lnResume:'Continue the started inspection',lnAccount:'My account',lnSignIn:'Sign in to my account',lnDisc:'This is a preliminary inspection. It does not find every defect and does not replace an engineer, a lawyer or a notary.',lnGuestLimit:'Too many new inspections right now. Please try again in an hour.',lnHome:'Home'},
 he:{lnQ:"מתכוון לקנות דירה או בית?",lnHi:"שלום! אני המהנדס הקטן שלך.",lnP1:"תראה לי את המודעה, התמונות והמסמכים. ביחד נבין מה מציעים לך לקנות, איפה עלולות להסתתר בעיות ומה כדאי לשאול את המוכר.",lnP2:"ניסע יחד לראות את הנכס. אגיד לך למה לשים לב ואעזור לך עם החימום, החשמל, הרטיבות והפתעות לא נעימות אחרות.",lnP3:"ואחרי הביקור אכין לך דוח, כדי שתוכל לקבל החלטה בראש שקט.",lnMotto:"עדיף לגלות בעיה לפני הקנייה מאשר לשלם עליה אחר כך.",lnLang2:"בחר את השפה שבה נדבר",lnHello:"שלום! אני המהנדס הקטן שלך. יחד נבדוק בית או דירה, נעבור על המסמכים, נבדוק את המערכות ההנדסיות ואת מצב הבניין. אעזור לך להבין אילו שאלות לשאול את המוכר, אילו בעיות כדאי לבדוק ולמה לשים לב לפני הקנייה.",lnLang:"בחרו את שפת העבודה",lnLangNote:"השפה נשמרת עד סוף הביקור הזה. בפעם הבאה אפשר לבחור שפה אחרת.",lnWhatT:"מה זה",lnWhat:"עוזר לבדיקה מקדימה של דירה או בית לפני קנייה. עובד בטלפון ובדפדפן.",lnWhoT:"למי זה מיועד",lnWho:"לקוני דירות, למשפחות שלהם ולכל מי שעוזר לבחור.",lnHowT:"איך זה עוזר",lnSteps:["מזהים את סוג הנכס ואת הנתונים העיקריים.","אתם מעלים את המודעה, תמונות, מסמכים ותוכניות.","ה־AI מחלץ ומשווה את מה שכתוב בחומרים.","מראים סתירות ומה שעדיין לא ידוע.","מכינים תוכנית בדיקה לנכס הזה.","מלווים אתכם בבדיקת הבניין והמערכות.","מכינים שאלות למוכר.","אתם רושמים מה ראיתם, ואנחנו בונים את הדוח."],lnGetT:"מה תקבלו",lnGet:"דוח מקדים: מה כתוב במסמכים, מה אמר המוכר, מה ראיתם בעצמכם, מה עדיין לא ידוע ומה כדאי לבדוק עם איש מקצוע. ב־HTML וב־PDF.",lnDemo:"לנסות על דוגמה מוכנה",lnDemoNote:"דירה בדיונית, AI אמיתי. לא צריך דוא״ל.",lnOwn:"לבדוק את הנכס שלי",lnOwnNote:"בלי הרשמה. הנכס שלכם גלוי רק מהמכשיר הזה.",lnResume:"להמשיך בבדיקה שהתחלתם",lnAccount:"החשבון שלי",lnSignIn:"כניסה לחשבון שלי",lnDisc:"זו בדיקה מקדימה. היא לא מוצאת כל ליקוי ואינה מחליפה מהנדס, עורך דין או נוטריון.",lnGuestLimit:"יש עכשיו יותר מדי בדיקות חדשות. נסו שוב בעוד שעה.",lnHome:"לדף הבית"}
};
// K-021: first screens — object card, «Analyse», the engineer's talk, one clarification, «Let's go and see».
var TC={
 ru:{docPlan:'План дома (PDF)',tkIssues:'Что меня смущает',qBack:'К осмотру',tkBackTalk:'К разговору',qMore:'Дополнительно',qSeeded:'Я набросал вопросы для продавца. Можешь добавить свои.',docAgent:'Данные агента',docRegister:'Выписка из реестра недвижимости',docLink:'Ссылка на объявление',cdDoc:'по документу',cdNote:'Сведения из объявления и со слов продавца пока не проверены.',cdDocs:'Документы',docPhoto:'Фото',docListing:'Текст объявления',docSeller:'Сообщение продавца',docOfficial:'Официальный документ',cdTitle:'Карточка объекта',cdFacts:'Что известно',cdWhere:'Где находится',cdPrice:'Цена',cdIncl:'Что входит в продажу',cdSys:'Инженерные системы',cdMats:'Материалы',cdView:'Посмотреть',cdHide:'Скрыть',cdNone:'Не указано',cdNoneSaid:'В материалах об этом не сказано',cdSource:'Всё здесь взято из присланных материалов. Других источников я не подключал.',cdSay:'Я разложил всё по полочкам. Давай изучим объект и подготовим вопросы продавцу?',cdJoke:'Пока идёт хакатон, я работаю за печеньки. Пользуйся моментом!',cdAnalyze:'Анализировать',cdToTalk:'К разбору',wtRead:'Читаю объявление и рассматриваю фото и документы…',wtThink:'Сверяю документы и прикладываю прибор к каждой цифре…',tkTitle:'Что я думаю',tkLiked:'Что мне понравилось',tkDoubts:'Что вызывает вопросы',tkUnknown:'Что не удалось установить',tkKit:'Комплектация и инженерные системы',tkCleared:'Что прояснилось',tkNote:'Это мои предварительные мысли по материалам. Это не осмотр и не заключение.',tkClarify:'Будем уточнять',tkGo:'Поедем смотреть',tkBack:'К карточке',asFail:'Не получилось разобрать материалы. Попробуйте ещё раз.',clTitle:'Что ещё вы узнали?',clNote:'Например, что рассказал риэлтор или продавец. Дополнить можно один раз.',clPlaceholder:'Запишите, что удалось узнать',clSend:'Учесть и разобрать заново',clBack:'К разбору',clEmpty:'Напишите, что вы узнали.',clLabel:'Дополнение покупателя',goSay:'Ну, поехали! А пока ты едешь, я вопросики для продавца набросаю.',sys_electricity:'Электричество',sys_water:'Вода',sys_hot_water:'Горячая вода',sys_sewage:'Канализация',sys_heating:'Отопление',sys_cooling:'Кондиционирование',sys_ventilation:'Вентиляция',sys_gas:'Газ',sys_internet:'Интернет',sys_insulation:'Утепление',sys_other:'Другое',spE:'Инженер по энергоэффективности',spM:'Инженер по сырости',spL:'Инженер-электрик',spCalled:'Я позвал специалиста',spWhy:'Зачем',spSays:'Что он говорит',spRetry:'Позвать специалистов ещё раз',spCalc:'Считаю по данным…',spFailed:'Специалист сейчас не ответил.',spNeeds:'Чтобы посчитать, мне нужно',spForm:'Данные для расчёта',spCalcBtn:'Посчитать',spExample:'Использовать данные примера',spFict:'Вымышленные данные примера, не измерения.',spChange:'Изменить данные',spFormula:'Формулы и расчёт',spInputs:'Исходные данные',spRec:'Что делать',spCheck:'Что проверить на месте',spErr:'Не получилось. Проверьте числа.',spStRun:'Считает',spStDone:'Результат получен',spStNeed:'Нужны данные',spStFail:'Не ответил',spOver:'Расчётное значение выше допустимого предела.',spWait:'Зову специалиста',spNote:'Это заключение настоящего профильного агента по материалам. Измерений на месте оно не заменяет.'},
 sr:{docPlan:'Osnova kuće (PDF)',tkIssues:'Šta me brine',qBack:'Na pregled',tkBackTalk:'Na razgovor',qMore:'Dodatno',qSeeded:'Nabacio sam pitanja za prodavca. Možeš dodati svoja.',docAgent:'Podaci agenta',docRegister:'Izvod iz katastra nepokretnosti',docLink:'Link ka oglasu',cdDoc:'po dokumentu',cdNote:'Podaci iz oglasa i reči prodavca još nisu provereni.',cdDocs:'Dokumenti',docPhoto:'Fotografija',docListing:'Tekst oglasa',docSeller:'Poruka prodavca',docOfficial:'Službeni dokument',cdTitle:'Kartica nekretnine',cdFacts:'Šta je poznato',cdWhere:'Gde se nalazi',cdPrice:'Cena',cdIncl:'Šta ulazi u prodaju',cdSys:'Instalacije',cdMats:'Materijali',cdView:'Pogledaj',cdHide:'Sakrij',cdNone:'Nije navedeno',cdNoneSaid:'Materijali o tome ništa ne kažu',cdSource:'Sve ovde je iz poslatih materijala. Druge izvore nisam koristio.',cdSay:'Sve sam složio po fiokama. Hoćemo da proučimo nekretninu i pripremimo pitanja za prodavca?',cdJoke:'Dok traje hakaton, radim za kolačiće. Iskoristi priliku!',cdAnalyze:'Analiziraj',cdToTalk:'Na razgovor',wtRead:'Čitam oglas i gledam fotografije i dokumente…',wtThink:'Upoređujem dokumente i prislanjam instrument uz svaki broj…',tkTitle:'Šta mislim',tkLiked:'Šta mi se dopalo',tkDoubts:'Šta izaziva pitanja',tkUnknown:'Šta nije utvrđeno',tkKit:'Oprema i instalacije',tkCleared:'Šta se razjasnilo',tkNote:'Ovo su moje preliminarne misli o materijalima. Nije pregled ni nalaz.',tkClarify:'Pojasnićemo',tkGo:'Idemo da gledamo',tkBack:'Na karticu',asFail:'Materijale nije bilo moguće razmotriti. Pokušajte ponovo.',clTitle:'Šta ste još saznali?',clNote:'Na primer, šta je rekao agent ili prodavac. Dopuna je moguća jednom.',clPlaceholder:'Zapišite šta ste saznali',clSend:'Uzmi u obzir i razmotri ponovo',clBack:'Na razgovor',clEmpty:'Napišite šta ste saznali.',clLabel:'Dopuna kupca',goSay:'Pa, krećemo! Dok se voziš, ja ću nabaciti pitanja za prodavca.',sys_electricity:'Struja',sys_water:'Voda',sys_hot_water:'Topla voda',sys_sewage:'Kanalizacija',sys_heating:'Grejanje',sys_cooling:'Klimatizacija',sys_ventilation:'Ventilacija',sys_gas:'Gas',sys_internet:'Internet',sys_insulation:'Izolacija',sys_other:'Ostalo',spE:'Inženjer za energetsku efikasnost',spM:'Inženjer za vlagu',spL:'Inženjer elektrotehnike',spCalled:'Pozvao sam stručnjaka',spWhy:'Zašto',spSays:'Šta kaže',spRetry:'Pozovi stručnjake ponovo',spCalc:'Računam po podacima…',spFailed:'Stručnjak se trenutno nije javio.',spNeeds:'Da bih izračunao, treba mi',spForm:'Podaci za proračun',spCalcBtn:'Izračunaj',spExample:'Koristi podatke primera',spFict:'Izmišljeni podaci primera, ne merenja.',spChange:'Izmeni podatke',spFormula:'Formule i proračun',spInputs:'Ulazni podaci',spRec:'Šta uraditi',spCheck:'Šta proveriti na licu mesta',spErr:'Nije uspelo. Proverite brojeve.',spStRun:'Računa',spStDone:'Rezultat je stigao',spStNeed:'Trebaju podaci',spStFail:'Nije odgovorio',spOver:'Izračunata vrednost je iznad dozvoljene granice.',spWait:'Zovem stručnjaka',spNote:'Ovo je nalaz pravog stručnog agenta po materijalima. Ne zamenjuje merenja na licu mesta.'},
 en:{docPlan:'Floor plan (PDF)',tkIssues:'What bothers me',qBack:'Back to the inspection',tkBackTalk:'Back to our talk',qMore:'More options',qSeeded:'I sketched questions for the seller. You can add your own.',docAgent:'Agent details',docRegister:'Property register extract',docLink:'Listing link',cdDoc:'per document',cdNote:'What the listing and the seller say is not verified yet.',cdDocs:'Documents',docPhoto:'Photo',docListing:'Listing text',docSeller:'Seller message',docOfficial:'Official document',cdTitle:'Property card',cdFacts:'What is known',cdWhere:'Where it is',cdPrice:'Price',cdIncl:'Included in the sale',cdSys:'Building services',cdMats:'Materials',cdView:'View',cdHide:'Hide',cdNone:'Not stated',cdNoneSaid:'The materials say nothing about it',cdSource:'Everything here comes from the materials you sent. I used no other sources.',cdSay:'I have sorted everything out. Shall we study the property and prepare questions for the seller?',cdJoke:'While the hackathon lasts, I work for cookies. Make the most of it!',cdAnalyze:'Analyse',cdToTalk:'To my thoughts',wtRead:'Reading the listing, looking at the photos and documents…',wtThink:'Comparing the documents and holding my gauge to every number…',tkTitle:'What I think',tkLiked:'What I liked',tkDoubts:'What raises questions',tkUnknown:'What I could not establish',tkKit:'Equipment and building services',tkCleared:'What became clearer',tkNote:'These are my preliminary thoughts on the materials. Not an inspection, not a conclusion.',tkClarify:'Let\u2019s clarify',tkGo:'Let\u2019s go and see',tkBack:'Back to the card',asFail:'I could not go through the materials. Please try again.',clTitle:'What else did you find out?',clNote:'For example, what the agent or the seller told you. You can add this once.',clPlaceholder:'Write down what you found out',clSend:'Take it into account',clBack:'Back to my thoughts',clEmpty:'Write what you found out.',clLabel:'Buyer\u2019s addition',goSay:'Off we go! While you\u2019re on the way, I\u2019ll sketch some questions for the seller.',sys_electricity:'Electricity',sys_water:'Water',sys_hot_water:'Hot water',sys_sewage:'Sewage',sys_heating:'Heating',sys_cooling:'Cooling',sys_ventilation:'Ventilation',sys_gas:'Gas',sys_internet:'Internet',sys_insulation:'Insulation',sys_other:'Other',spE:'Energy Efficiency Engineer',spM:'Moisture Engineer',spL:'Electrical Engineer',spCalled:'I called in a specialist',spWhy:'Why',spSays:'What the specialist says',spRetry:'Call the specialists again',spCalc:'Calculating from the data…',spFailed:'The specialist did not answer just now.',spNeeds:'To calculate I need',spForm:'Data for the calculation',spCalcBtn:'Calculate',spExample:'Use the example data',spFict:'Fictional example data, not measurements.',spChange:'Change the data',spFormula:'Formulas and calculation',spInputs:'Input data',spRec:'What to do',spCheck:'What to check on site',spErr:'That did not work. Check the numbers.',spStRun:'Calculating',spStDone:'Result received',spStNeed:'Data needed',spStFail:'No answer',spOver:'The calculated value is above the allowed limit.',spWait:'Calling a specialist',spNote:'This is the finding of a real specialist agent, based on the materials. It does not replace measurements on site.'},
 he:{docPlan:"תוכנית הבית (PDF)",tkIssues:"מה מטריד אותי",qBack:"חזרה לבדיקה",tkBackTalk:"חזרה לשיחה",qMore:"אפשרויות נוספות",qSeeded:"הכנתי שאלות למוכר. אפשר להוסיף שאלות משלך.",docAgent:"פרטי המתווך",docRegister:"נסח רישום מקרקעין",docLink:"קישור למודעה",cdDoc:"לפי מסמך",cdNote:"מה שכתוב במודעה ומה שאמר המוכר עדיין לא נבדק.",cdDocs:"מסמכים",docPhoto:"תמונה",docListing:"טקסט המודעה",docSeller:"הודעת המוכר",docOfficial:"מסמך רשמי",cdTitle:"כרטיס הנכס",cdFacts:"מה ידוע",cdWhere:"איפה זה",cdPrice:"מחיר",cdIncl:"מה כלול במכירה",cdSys:"מערכות הבניין",cdMats:"חומרים",cdView:"הצגה",cdHide:"הסתרה",cdNone:"לא צוין",cdNoneSaid:"החומרים לא אומרים על כך דבר",cdSource:"כל מה שכאן לקוח מהחומרים ששלחתם. לא השתמשתי במקורות אחרים.",cdSay:"סידרתי הכול. נבחן את הנכס ונכין שאלות למוכר?",cdJoke:"כל עוד ההאקתון נמשך, אני עובד בשביל עוגיות. תנצל את ההזדמנות!",cdAnalyze:"לנתח",cdToTalk:"למחשבות שלי",wtRead:"קורא את המודעה ומסתכל על התמונות והמסמכים…",wtThink:"משווה מסמכים ומצמיד את המכשיר לכל מספר…",tkTitle:"מה אני חושב",tkLiked:"מה מצא חן בעיניי",tkDoubts:"מה מעורר שאלות",tkUnknown:"מה לא הצלחתי לברר",tkKit:"ציוד ומערכות הבניין",tkCleared:"מה התברר",tkNote:"אלה מחשבות מקדימות על החומרים. זו לא בדיקה ולא חוות דעת.",tkClarify:"נברר עוד",tkGo:"יוצאים לראות",tkBack:"לכרטיס",asFail:"לא הצלחתי לעבור על החומרים. נסו שוב.",clTitle:"מה עוד גיליתם?",clNote:"למשל, מה סיפר המתווך או המוכר. אפשר להוסיף פעם אחת.",clPlaceholder:"כתבו מה גיליתם",clSend:"להתחשב ולנתח שוב",clBack:"למחשבות שלי",clEmpty:"כתבו מה גיליתם.",clLabel:"תוספת של הקונה",goSay:"נו, יוצאים לדרך! בזמן שאתה בדרך, אני אכין כמה שאלות למוכר.",sys_electricity:"חשמל",sys_water:"מים",sys_hot_water:"מים חמים",sys_sewage:"ביוב",sys_heating:"חימום",sys_cooling:"מיזוג",sys_ventilation:"אוורור",sys_gas:"גז",sys_internet:"אינטרנט",sys_insulation:"בידוד",sys_other:"אחר",spE:"מהנדס יעילות אנרגטית",spM:"מהנדס רטיבות",spL:"מהנדס חשמל",spCalled:"קראתי למומחה",spWhy:"למה",spSays:"מה המומחה אומר",spRetry:"לקרוא שוב למומחים",spCalc:"מחשב לפי הנתונים…",spFailed:"המומחה לא ענה כרגע.",spNeeds:"כדי לחשב אני צריך",spForm:"נתונים לחישוב",spCalcBtn:"לחשב",spExample:"להשתמש בנתוני הדוגמה",spFict:"נתוני דוגמה בדויים, לא מדידות.",spChange:"לשנות נתונים",spFormula:"נוסחאות וחישוב",spInputs:"נתוני קלט",spRec:"מה לעשות",spCheck:"מה לבדוק בשטח",spErr:"זה לא הצליח. בדקו את המספרים.",spStRun:"מחשב",spStDone:"התקבלה תוצאה",spStNeed:"נדרשים נתונים",spStFail:"לא ענה",spOver:"הערך המחושב גבוה מהגבול המותר.",spWait:"קורא למומחה",spNote:"זו מסקנה של סוכן מומחה אמיתי, על סמך החומרים. היא לא מחליפה מדידות בשטח."}
};
// K-020: the working language is chosen once per visit (browser session) on the landing page; no switch inside it.
var SESSION_KEY='yle.session';
st.started=false;try{st.started=!!sessionStorage.getItem(SESSION_KEY);}catch(e){}
var LANG_OPTS=[['ru',null,'Русский','ru','RU'],['sr','lat','Srpski — latinica','sr-Latn','SR'],['sr','cyr','Српски — ћирилица','sr-Cyrl','СР'],['en',null,'English','en','EN'],['he',null,'עברית','he','HE']];
function langCode(){return st.lang+(st.lang==='sr'?'-'+st.uiScript:'');}
function applyLangCode(c){var p=String(c||'').split('-');if(['ru','sr','en','he'].indexOf(p[0])<0)return false;st.lang=p[0];if(p[0]==='sr')st.uiScript=p[1]==='cyr'?'cyr':'lat';return true;}
function setLang(l,script){var was=st.lang;st.lang=l;if(script)st.uiScript=script;st.bubble=null;persist();try{if(st.caseId)localStorage.setItem('yle.lang.'+st.caseId,langCode());if(st.started)sessionStorage.setItem(SESSION_KEY,langCode());}catch(e){}render();
 if(was!==l&&st.caseId&&st.data)relang();}
// K-030: the server copies made for a language (overview labels, specialist forms) are read again; AI texts are translated, not recomputed
async function relang(){try{await loadOverview();if(st.specs&&st.specs.length){var r=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{headers:caseHdr()});if(r.ok){var j=await r.json();if(j&&j.specialists)st.specs=j.specialists;}}}catch(e){}render();}
function startSession(){try{sessionStorage.setItem(SESSION_KEY,st.lang+(st.lang==='sr'?'-'+st.uiScript:''));}catch(e){}st.started=true;persist();}
function endSession(){try{sessionStorage.removeItem(SESSION_KEY);}catch(e){}st.started=false;}
if(LANGS.indexOf(st.lang)<0)st.lang='ru';
// Stored language = UI language (EN/HE/RU/SR). A database without migration 20261120000000 answers 503 language_not_ready;
// the page then says so (langNotReady) and stores nothing in another language.
function srv(){return st.lang;}
function notReady(e){return !!e&&(e.message==='language_not_ready'||e.error==='language_not_ready');}
// K-031 (owner decision): English on the first visit; the choice is remembered (yle.v1) and can be changed in the header at any time.
(function(){var had=false;try{had=!!JSON.parse(localStorage.getItem(KEY)||'{}').lang;}catch(e){}if(!had)st.lang='en';})();
async function saveAccountLang(){if(!signedIn())return;try{var r=await acctApi('PATCH','profile',{lang:st.lang});if(r.ok&&r.body&&r.body.account)st.acct=r.body;else if(r.body&&r.body.error==='language_not_ready'){st.acctMsg=t('langNotReady');render();}}catch(e){}}
st.saveState=null;st.filter='all';
try{st.splash=!localStorage.getItem('yle.splash');}catch(e){st.splash=false;}
st.large=false;st.lastView=null;
try{var s0=JSON.parse(localStorage.getItem(KEY)||'{}');st.uiScript=s0.uiScript==='cyr'?'cyr':'lat';}catch(e){st.uiScript='lat';}
window.addEventListener('online',function(){render();});window.addEventListener('offline',function(){render();});
function rtl(){return st.lang==='he';}
// Data inside localized text (numbers, names, e-mails, ids) is isolated so it keeps its own direction in RTL.
function iso(v){return rtl()?'\u2068'+v+'\u2069':String(v);}
function arrow(){return rtl()?' \u2190 ':' \u2192 ';}
function fmtDate(v){try{return new Date(v).toLocaleDateString(LOCALE[st.lang]);}catch(e){return new Date(v).toLocaleDateString();}}

// K-028: before the visit (QR to the phone), «with me» or free inspection.
(function(){var X={
 ru:{frSaved:'Сохранено фото: {n}. Их видно и на компьютере.',matMark:'Есть материалы осмотра',matCount:'с материалами без оценки',prTitle:'Перед осмотром',prSay:'Ну что, поехали смотреть? Открой эту ссылку на телефоне — так тебе будет удобнее фотографировать. Всё, что мы уже выяснили, останется с нами.',prQrNote:'Наведи камеру телефона на код или скопируй ссылку.',prCopy:'Скопировать ссылку',prCopied:'Ссылка скопирована',prExpire:'Ссылка действует 15 минут и открывается один раз.',prHere:'Или начни прямо здесь:',prWithMe:'Осмотр со мной',prWithMeNote:'Пойдём по списку, который я подготовил именно для этого дома.',prFree:'Свободный осмотр',prFreeNote:'Ходи по дому и фотографируй, что хочешь. Фото можно подписать.',prLinkFail:'Не получилось сделать ссылку для телефона. Осмотр можно начать здесь.',prExpired:'Ссылка устарела или уже использована. Открой объект заново на компьютере.',prQrAlt:'Код для открытия объекта на телефоне',frSay:'Не хочешь идти по моему списку? Просто ходи по дому и фотографируй всё, что тебе нравится или вызывает сомнения. Можешь добавлять свои комментарии. А я потом изучу фотографии и помогу разобраться.',frTitle:'Свободный осмотр',frItem:'Свободное фото',frNone:'Пока нет фото. Нажми кнопку выше и снимай.',frProg:'Загружаю {n} из {m}…',frComment:'Подпись или комментарий (можно пропустить)',frReview:'Разобрать фото',frReviewing:'Изучаю фотографии…',frDone:'Готово: наблюдения разложены по разделам и попадут в отчёт.',frFail:'Не получилось разобрать фото. Попробуйте ещё раз.',frLimit:'Для этого объекта уже слишком много разборов.',frObsTitle:'Из свободного осмотра',frConcern:'стоит проверить специалисту',frCalled:'Позвал специалиста',frToWithMe:'К осмотру по списку'},
 sr:{frSaved:'Sačuvano slika: {n}. Vide se i na računaru.',matMark:'Ima materijala sa pregleda',matCount:'sa materijalima bez ocene',prTitle:'Pre pregleda',prSay:'Pa, idemo da gledamo? Otvori ovaj link na telefonu — tako ćeš lakše slikati. Sve što smo do sada saznali ostaje sa nama.',prQrNote:'Usmeri kameru telefona na kod ili kopiraj link.',prCopy:'Kopiraj link',prCopied:'Link je kopiran',prExpire:'Link važi 15 minuta i može da se otvori samo jednom.',prHere:'Ili počni odmah ovde:',prWithMe:'Pregled sa mnom',prWithMeNote:'Idemo po listi koju sam pripremio baš za ovu kuću.',prFree:'Slobodan pregled',prFreeNote:'Šetaj po kući i slikaj šta želiš. Slike možeš da potpišeš.',prLinkFail:'Nije uspelo pravljenje linka za telefon. Pregled možeš da počneš ovde.',prExpired:'Link je istekao ili je već iskorišćen. Otvori objekat ponovo na računaru.',prQrAlt:'Kod za otvaranje objekta na telefonu',frSay:'Ne želiš da ideš po mojoj listi? Samo šetaj po kući i slikaj sve što ti se sviđa ili ti izaziva sumnju. Možeš da dodaš svoje komentare. A ja ću posle da proučim slike i pomognem da se snađemo.',frTitle:'Slobodan pregled',frItem:'Slobodna slika',frNone:'Još nema slika. Pritisni dugme iznad i slikaj.',frProg:'Šaljem {n} od {m}…',frComment:'Potpis ili komentar (može i bez)',frReview:'Razmotri slike',frReviewing:'Proučavam slike…',frDone:'Gotovo: zapažanja su raspoređena po odeljcima i ući će u izveštaj.',frFail:'Slike nije bilo moguće razmotriti. Pokušajte ponovo.',frLimit:'Za ovaj objekat već ima previše razmatranja.',frObsTitle:'Sa slobodnog pregleda',frConcern:'vredi da proveri stručnjak',frCalled:'Pozvao sam stručnjaka',frToWithMe:'Na pregled po listi'},
 en:{frSaved:'Photos saved: {n}. They show on the computer too.',matMark:'Inspection material added',matCount:'with material, not rated',prTitle:'Before the visit',prSay:'Right, shall we go and see? Open this link on your phone — it is easier to take photos there. Everything we have found out so far stays with us.',prQrNote:'Point your phone camera at the code, or copy the link.',prCopy:'Copy the link',prCopied:'Link copied',prExpire:'The link works for 15 minutes and opens only once.',prHere:'Or start right here:',prWithMe:'Inspect with me',prWithMeNote:'We follow the list I prepared for this very property.',prFree:'Free inspection',prFreeNote:'Walk around and photograph what you like. You can add a note to each photo.',prLinkFail:'I could not make a link for the phone. You can start here.',prExpired:'The link has expired or was already used. Open the property again on the computer.',prQrAlt:'Code to open the property on a phone',frSay:'Do not want to follow my list? Just walk around the house and photograph everything you like or doubt. You can add your own comments. I will study the photos later and help you make sense of them.',frTitle:'Free inspection',frItem:'Free photo',frNone:'No photos yet. Press the button above and shoot.',frProg:'Uploading {n} of {m}…',frComment:'Note or comment (optional)',frReview:'Go through the photos',frReviewing:'Studying the photos…',frDone:'Done: the observations are sorted into sections and will go into the report.',frFail:'I could not go through the photos. Please try again.',frLimit:'Too many reviews for this property already.',frObsTitle:'From the free inspection',frConcern:'worth a professional check',frCalled:'I called in a specialist',frToWithMe:'To the inspection list'},
 he:{frSaved:"נשמרו תמונות: {n}. הן מופיעות גם במחשב.",matMark:"יש חומר מהבדיקה",matCount:"עם חומר, ללא הערכה",prTitle:"לפני הביקור",prSay:"נו, יוצאים לראות? פתח את הקישור הזה בטלפון — יהיה לך נוח יותר לצלם. כל מה שכבר גילינו נשאר איתנו.",prQrNote:"כוון את מצלמת הטלפון אל הקוד, או העתק את הקישור.",prCopy:"העתקת הקישור",prCopied:"הקישור הועתק",prExpire:"הקישור תקף ל־15 דקות ונפתח פעם אחת בלבד.",prHere:"או התחל ממש כאן:",prWithMe:"סיור איתי",prWithMeNote:"הולכים לפי הרשימה שהכנתי בדיוק לנכס הזה.",prFree:"סיור חופשי",prFreeNote:"טייל בבית וצלם מה שבא לך. אפשר להוסיף הערה לכל תמונה.",prLinkFail:"לא הצלחתי ליצור קישור לטלפון. אפשר להתחיל כאן.",prExpired:"הקישור פג או כבר נוצל. פתח את הנכס שוב במחשב.",prQrAlt:"קוד לפתיחת הנכס בטלפון",frSay:"לא רוצה ללכת לפי הרשימה שלי? פשוט טייל בבית וצלם כל מה שמוצא חן בעיניך או מעורר ספק. אפשר להוסיף הערות משלך. אני אבחן את התמונות אחר כך ואעזור להבין.",frTitle:"סיור חופשי",frItem:"תמונה חופשית",frNone:"עדיין אין תמונות. לחץ על הכפתור למעלה וצלם.",frProg:"מעלה {n} מתוך {m}…",frComment:"הערה או תגובה (לא חובה)",frReview:"לעבור על התמונות",frReviewing:"בוחן את התמונות…",frDone:"מוכן: התצפיות מוינו לפי חלקים וייכנסו לדוח.",frFail:"לא הצלחתי לעבור על התמונות. נסו שוב.",frLimit:"כבר יש יותר מדי בדיקות לנכס הזה.",frObsTitle:"מהסיור החופשי",frConcern:"כדאי שמומחה יבדוק",frCalled:"קראתי למומחה",frToWithMe:"לרשימת הבדיקה"}
};for(var l in X)for(var k in X[l])TC[l][k]=X[l][k];})();
function t(k){return (TC[st.lang]&&TC[st.lang][k])||(TL[st.lang]&&TL[st.lang][k])||(TK[st.lang]&&TK[st.lang][k])||(TX[st.lang]&&TX[st.lang][k])||(TM[st.lang]&&TM[st.lang][k])||(TA[st.lang]&&TA[st.lang][k])||(TO[st.lang]&&TO[st.lang][k])||(TQ[st.lang]&&TQ[st.lang][k])||(TP[st.lang]&&TP[st.lang][k])||T[st.lang][k]||k;}
// K-030: results that already exist are shown in the screen language. Texts of the case (card, talk, analysis, specialists,
// questions, plan, notes) are translated for display by the server once per language and cached there; nothing is analysed
// or calculated again. Interface texts are already localized; stored originals never change.
var TR={c:{},asked:{},split:{},tries:{},q:[],busy:false,timer:null},DSET={};
function dictSet(){if(DSET[st.lang])return DSET[st.lang];var s={};[TC,TL,TK,TX,TM,TA,TO,TQ,TP,T].forEach(function(d){var o=d&&d[st.lang];if(o)for(var k in o)if(typeof o[k]==='string')s[o[k].trim()]=1;});DSET[st.lang]=s;return s;}
function baseLang(){return (st.data&&st.data.case&&st.data.case.lang)||st.lang;}
function looksWrong(s){var lat=(s.match(/[A-Za-z\u00C0-\u017F]{3,}/g)||[]).filter(function(w){return /^[a-z\u00E0-\u017F]/.test(w)&&!/^(eur|usd|rsd|pvc|kwh|led|wifi)$/i.test(w);}),cy=/[\u0400-\u04FF]/.test(s),he=/[\u0590-\u05FF]/.test(s);
 if(st.lang==='ru')return he||lat.length>0||/[\u0402\u0452\u0408\u0458\u0409\u0459\u040A\u045A\u040B\u045B\u040F\u045F]/.test(s);
 if(st.lang==='he')return cy||lat.length>0;
 if(st.lang==='en')return cy||he||/[\u010D\u0107\u017E\u0161\u0111]/.test(s);
 return cy||he||/\b(the|and|with|is|are|of|not|this|that)\b/i.test(s);}
function trNeed(seg){var k=seg.trim();if(!k||(k.match(/\p{L}/gu)||[]).length<2||!st.caseId)return false;if(dictSet()[k])return false;return st.lang!==baseLang()||looksWrong(k);}
function trText(s){
 if(typeof s!=='string'||!st.caseId||!st.data||!st.started||st.view==='research'||st.view==='portfolio')return s;
 var L=st.lang,c=TR.c[L]||(TR.c[L]={}),a=TR.asked[L]||(TR.asked[L]={}),sp=TR.split[L]||(TR.split[L]={});
 var whole=s.trim();if(c[whole]!==undefined)return s.replace(whole,c[whole]);
 function ask(k){if(!a[k]){a[k]=1;TR.q.push([L,k]);if(!TR.timer)TR.timer=setTimeout(trFlush,30);}}
 if(!sp[whole]){if(trNeed(whole)){ask(whole);if(/: | · |; |\n/.test(whole))whole.split(/(: | · |; |\n)/).forEach(function(p){var k=p.trim().replace(/^[•\-–]\s*/,'');if(trNeed(k)&&c[k]===undefined)ask(k);});}return s;} // the whole text and its parts in one round
 // a composed text (label + value, list): its parts are translated one by one
 return s.split(/(: | · |; |\n)/).map(function(p){var k=p.trim().replace(/^[•\-–]\s*/,'');if(!trNeed(k))return p;if(c[k]!==undefined)return p.replace(k,c[k]);ask(k);return p;}).join('');
}
async function trFlush(){
 TR.timer=null;if(TR.busy||!TR.q.length||!st.caseId)return;
 var L=st.lang;TR.q=TR.q.filter(function(e){if(e[0]===L)return true;if(TR.asked[e[0]])delete TR.asked[e[0]][e[1]];return false;});
 var q=TR.q.splice(0,150).map(function(e){return e[1];}),c=TR.c[L]||(TR.c[L]={}),sp=TR.split[L]||(TR.split[L]={}),a=TR.asked[L]||(TR.asked[L]={});TR.busy=true;var ch=false;
 try{var r=await fetch('/api/report?action=translate&id='+encodeURIComponent(st.caseId)+'&lang='+L,{method:'POST',headers:caseHdr({'content-type':'application/json'}),body:JSON.stringify({texts:q})});
  if(!r.ok){q.forEach(function(k){c[k]=k;});TR.busy=false;return;} // refused (no access, not configured): shown as it is, not asked again
  var j=await r.json(),skip={};((j&&j.skip)||[]).forEach(function(k){skip[k]=1;});
  q.forEach(function(k){var v=j&&j.t?j.t[k]:undefined;
   if(typeof v==='string'){c[k]=v;if(v!==k)ch=true;}
   else if(skip[k]){if(/: | · |; |\n/.test(k)&&!sp[k]){sp[k]=1;ch=true;}else c[k]=k;} // not a text of the case: shown as it is
   else{var n=(TR.tries[L+'|'+k]||0)+1;TR.tries[L+'|'+k]=n;if(n<3)setTimeout(function(){delete a[k];if(L===st.lang)render();},2500);else c[k]=k;}}); // failed: asked again later
 }catch(e){q.forEach(function(k){delete a[k];});}
 TR.busy=false;if(TR.q.length)trFlush();if(ch&&L===st.lang)render();
}
// K-037: the specialists are professions, never persons (a generated text sometimes named the Moisture Engineer «Моисей»)
var PN=[[/(?<!\p{L})Мо[иий]сеем(?!\p{L})/gu,'инженером по сырости'],[/(?<!\p{L})Мо[иий]сея(?!\p{L})/gu,'инженера по сырости'],[/(?<!\p{L})Мо[иий]сею(?!\p{L})/gu,'инженеру по сырости'],[/(?<!\p{L})Мо[иий]сее(?!\p{L})/gu,'инженере по сырости'],[/(?<!\p{L})Мо[иий]сей(?!\p{L})/gu,'инженер по сырости'],[/(?<!\p{L})(Mojsij[ea]|Mojsej[a]?|Moisej)(?!\p{L})/gu,'inženjer za vlagu'],[/(?<!\p{L})(Moses|Moisey|Moishe)(?!\p{L})/gu,'the Moisture Engineer'],[/(?<![\u0590-\u05FF])משה(?![\u0590-\u05FF])/gu,'מהנדס הרטיבות']];
function profNames(s){if(typeof s!=='string'||!s)return s;PN.forEach(function(r){s=s.replace(r[0],r[1]);});return s.replace(/(^|[.!?]\s+)(инженер|inženjer|the Moisture)/g,function(m,a,w){return a+w.charAt(0).toUpperCase()+w.slice(1);});}
function el(tag,attrs,kids){var n=document.createElement(tag);for(var k in (attrs||{})){if(k==='class')n.className=attrs[k];else if(k==='text')n.textContent=(attrs.translate==='no'||attrs['data-notr'])?attrs[k]:profNames(trText(attrs[k]));else if(k.slice(0,2)==='on')n.addEventListener(k.slice(2),attrs[k]);else n.setAttribute(k,attrs[k]);}(kids||[]).forEach(function(c){if(c)n.append(c);});return n;}
function say(kind){var list=D.phrases[kind]||[];if(!list.length)return;st.bubble=list[Math.floor(Math.random()*list.length)];}
function bubbleText(){return st.bubble?st.bubble[st.lang]:'';}
async function api(method,qs,body,tok){
 var r=await fetch('/api/case'+qs,{method:method,headers:{'x-case-token':tok||st.token||'','content-type':'application/json'},body:body?JSON.stringify(body):undefined});
 var j=null;try{j=await r.json();}catch(e){}
 if(!r.ok){var e=new Error((j&&j.error)||('HTTP '+r.status));e.status=r.status;throw e;}
 return j;
}
function lt(item,field){var m=item[field+'I18n']||{};return m[st.lang]||item[field]||'';}
function isFree(i){return i.section==='free';}
function items(){return st.data?st.data.checklist.filter(function(i){return i.sessionId===st.sessionId&&!isFree(i);}):[];}
function freeItems(){return st.data?st.data.checklist.filter(function(i){return i.sessionId===st.sessionId&&isFree(i);}).sort(function(a,b){return a.code<b.code?-1:a.code>b.code?1:0;}):[];} // the code holds the time: the same order on every device
function freeReview(){var r=null;((st.data&&st.data.events)||[]).forEach(function(e){if(e.eventType==='free.review'&&e.payload)r=e.payload;});return r;}
function isDone(i){return i.status!=='not_checked';}
function syncStatus(it){var r=document.querySelectorAll('input[name="st-'+it.id+'"]');for(var k=0;k<r.length;k++){r[k].checked=r[k].value===it.status;}var c=document.querySelector('[data-card-item="'+it.id+'"] [data-mat]');if(c)c.style.display=(it.status==='not_checked'&&hasMaterials(it))?'':'none';}
function hasMaterials(i){return ((st.data&&st.data.evidence)||[]).some(function(e){return e.itemId===i.id&&e.status!=='deleted';});}
// data written before the rule «a note on an unchecked item is a remark»: the same rule is applied once on load, unless the buyer chose «not checked» himself
function manualNC(it){if(it.manualNC)return true;return ((st.data&&st.data.events)||[]).some(function(e){var p=e.payload||{};return e.eventType==='checklist.item_updated'&&p.item_id===it.id&&p.to_status==='not_checked'&&p.from_status&&p.from_status!=='not_checked';});}
function repairStatuses(){
 items().forEach(function(it){
  if(it.status!=='not_checked'||!(it.comment||'').trim())return;
  if(!manualNC(it))save(it,{status:'attention'},null);
 });
}
function elementKeys(){var seen={},keys=[];items().forEach(function(i){var k=i.element||'general';if(!seen[k]){seen[k]=1;keys.push(k);}});keys.sort(function(a,b){return ((D.elements[a]||{order:99}).order)-((D.elements[b]||{order:99}).order);});return keys;}
function elLabel(k){var e=D.elements[k];return e?e.label[st.lang]:(k==='general'?t('spGroup'):k);}

async function load(){
 st.data=await api('GET','?id='+encodeURIComponent(st.caseId));
 var sess=st.data.sessions.filter(function(s){return s.status==='active';});
 st.sessionId=sess.length?sess[sess.length-1].id:null;
 if(!st.sessionId){var ns=await api('POST','?id='+st.caseId+'&action=session',{lang:srv()});st.sessionId=ns.id;await api('POST','?action=seed&session_id='+st.sessionId);st.data=await api('GET','?id='+encodeURIComponent(st.caseId));}
 if(st.langCase!==st.caseId){st.langCase=st.caseId;var pl=null;try{pl=localStorage.getItem('yle.lang.'+st.caseId);}catch(e){}if(!applyLangCode(pl)&&st.data.case&&st.data.case.lang)applyLangCode(st.data.case.lang);try{localStorage.setItem('yle.lang.'+st.caseId,langCode());}catch(e){}}
 persist();
 talkFromData();
 repairStatuses();
 await Promise.all([loadQuestions(),loadOverview(),loadSpecs()]);
}
// K-032: the full answers of the specialists (form fields, what is missing, checks), not only the short lines kept in the history
async function loadSpecs(){if(!st.specs||!st.specs.length)return;try{var r=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{headers:caseHdr()});if(r.ok){var j=await r.json();if(j&&j.specialists&&j.specialists.length)st.specs=j.specialists;}}catch(e){}}
// K-021: the newest engineer talk and whether the one clarification was used, from the case history.
function talkFromData(){var ev=(st.data&&st.data.events)||[],tk=null,cl=false;ev.forEach(function(e){if(e.eventType==='analysis.talk'&&e.payload&&e.payload.talk)tk=e.payload.talk;if(e.eventType==='analysis.clarified')cl=true;});st.talk=tk;st.clarified=cl;var fd={},fl={},rq=null;ev.forEach(function(e){var p=e.payload||{};if(e.eventType==='specialist.finding'&&p.result&&p.specialist)fd[p.specialist]=p;if(e.eventType==='specialist.failed'&&p.specialist)fl[p.specialist]=1;if(e.eventType==='specialist.requested')rq=p;});
 st.specs=((rq&&rq.jobs)||[]).map(function(j){var k=j.specialist;return fd[k]?{specialist:k,state:'done',reason:fd[k].reason,summary:fd[k].result.summary}:{specialist:k,state:fl[k]?'failed':'queued'};});}
function caseHdr(extra){var h=extra||{};if(st.token&&!signedIn())h['x-case-token']=st.token;return h;}
async function loadMats(){try{var r=await fetch('/api/materials?case_id='+encodeURIComponent(st.caseId),{headers:caseHdr()});var j=r.ok?await r.json():null;st.mats=j&&j.materials?j.materials:[];}catch(e){st.mats=[];}}
async function viewOriginal(x){
 if(st.orig&&st.orig[x.id]){st.orig[x.id]=null;render();return;}
 var win=x.mime==='application/pdf'?window.open('','_blank'):null;
 try{var r=await fetch('/api/materials?case_id='+encodeURIComponent(st.caseId)+'&action=original&material_id='+encodeURIComponent(x.id),{headers:caseHdr()});
  if(!r.ok)throw new Error('HTTP '+r.status);var u=URL.createObjectURL(await r.blob());
  if(win){win.location.href=u;return;}st.orig=st.orig||{};st.orig[x.id]=u;render();
 }catch(e){if(win)win.close();st.flowMsg=t('photoFail');render();}
}
async function runAssess(clarify){
 st.busy=true;st.busyKind='ai';st.busyText=t('wtThink');st.flowMsg=null;render();window.scrollTo(0,0);
 try{
  var r=await fetch('/api/materials?action=assess&case_id='+encodeURIComponent(st.caseId),{method:'POST',headers:caseHdr({'content-type':'application/json'}),body:JSON.stringify({display_lang:st.lang,clarify:!!clarify})});
  var j=null;try{j=await r.json();}catch(e){}
  if(r.status===201&&j&&j.talk){st.talk=j.talk;if(j.overview)st.overview=j.overview;specTries=0;try{var q=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{headers:caseHdr()});if(q.ok){var qj=await q.json();st.specs=qj.specialists||[];}}catch(e){}st.view='talk';}
  else st.flowMsg=r.status===429?t('lnGuestLimit'):t('asFail');
 }catch(e){st.flowMsg=t('asFail');}
 st.busy=false;st.busyKind=null;st.busyText=null;render();window.scrollTo(0,0);
}
async function sendClarify(text){
 st.clText=String(text||'');text=st.clText.trim();if(!text){st.flowMsg=t('clEmpty');render();return;}
 if(!st.fxOk){st.flowMsg=t('cfNeed');render();return;}
 st.busy=true;st.busyKind='ai';st.busyText=t('wtRead');st.flowMsg=null;render();window.scrollTo(0,0);
 var ok=false;
 try{
  var r=await fetch('/api/materials?action=analyze&case_id='+encodeURIComponent(st.caseId),{method:'POST',headers:caseHdr({'content-type':'application/json'}),body:JSON.stringify({materials:[{kind:'text',role:'seller',label:t('clLabel'),text:text}],lang:srv(),display_lang:st.lang,clarification:true,confirmation:{terms_version:D.termsVersion,fictional:!!D.fictionalOnly}})});
  var j=null;try{j=await r.json();}catch(e){}
  if(r.status===200){st.clarified=true;st.clText='';if(j&&j.overview)st.overview=j.overview;st.mats=null;ok=true;}
  else if(r.status===409){st.clarified=true;st.view='talk';}
  else st.flowMsg=r.status===429?t('lnGuestLimit'):r.status===400&&j&&j.error==='confirmation_required'?t('cfNeed'):t('asFail');
 }catch(e){st.flowMsg=t('asFail');}
 st.busy=false;st.busyKind=null;
 if(ok){await runAssess(true);return;}
 render();
}
function goInspect(){
 st.handoff=null;st.copied=false;
 st.view='prep';render();window.scrollTo(0,0);
 if(st.questions&&!st.questions.length)seedQuestions();
}
function startWithMe(){
 st.bubble={ru:TC.ru.goSay,sr:TC.sr.goSay,en:TC.en.goSay,he:TC.he.goSay};
 st.view='elements';render();window.scrollTo(0,0);
}
function ensureHandoff(){
 if(st.handoff)return;
 st.handoff={loading:true};
 fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=handoff',{method:'POST',headers:caseHdr({'content-type':'application/json'}),body:JSON.stringify({lang:langCode()})})
  .then(function(r){return r.json().catch(function(){return null;}).then(function(j){return {r:r,j:j};});})
  .then(function(x){st.handoff=(x.r.ok&&x.j&&x.j.link)?{link:x.j.link,qr:x.j.qr,min:x.j.expiresInMinutes}:{fail:true};if(st.handoff.link)startSyncTimer();if(st.view==='prep')render();})
  .catch(function(){st.handoff={fail:true};if(st.view==='prep')render();});
}
function qrSvg(rows){
 var n=rows.length,q=2,NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg');
 sv.setAttribute('viewBox','0 0 '+(n+2*q)+' '+(n+2*q));sv.setAttribute('class','qr');sv.setAttribute('role','img');sv.setAttribute('aria-label',t('prQrAlt'));sv.setAttribute('shape-rendering','crispEdges');
 var bg=document.createElementNS(NS,'rect');bg.setAttribute('width',n+2*q);bg.setAttribute('height',n+2*q);bg.setAttribute('fill','#fff');sv.appendChild(bg);
 var d='';rows.forEach(function(r,y){for(var x=0;x<n;x++)if(r.charAt(x)==='1')d+='M'+(x+q)+' '+(y+q)+'h1v1h-1z';});
 var pa=document.createElementNS(NS,'path');pa.setAttribute('d',d);pa.setAttribute('fill','#000');sv.appendChild(pa);return sv;
}
function viewPrep(m){
 m.append(el('button',{class:'link back',type:'button','data-flow':'prep-back',text:'‹ '+(st.talk?t('tkBackTalk'):t('tkBack')),onclick:function(){st.view=st.talk?'talk':'card';render();window.scrollTo(0,0);}}));
 m.append(el('h2',{text:t('prTitle')}));
 m.append(el('div',{class:'bubble',text:t('prSay')}));
 if(!canCapture()){ // on a computer: a one-time link and a QR picture; on a phone the visit simply goes on here
  ensureHandoff();
  var h=st.handoff||{};
  if(h.link){
   var box=el('div',{class:'card flat handoff','data-prep':'qr'},[el('p',{class:'small',text:t('prQrNote')}),qrSvg(h.qr)]);
   var inp=el('input',{type:'text',readonly:'readonly','data-prep':'link',value:h.link,'aria-label':t('prCopy')});inp.style.width='100%';
   box.append(inp);
   var fail=function(){inp.focus();inp.select();};
   box.append(el('button',{class:'sec','data-prep':'copy',type:'button',text:st.copied?t('prCopied'):t('prCopy'),onclick:function(){try{navigator.clipboard.writeText(h.link).then(function(){st.copied=true;render();},fail);}catch(e){fail();}}}));
   box.append(el('p',{class:'small muted',text:t('prExpire')}));
   m.append(box);
  }else if(h.fail)m.append(el('p',{class:'small muted','data-prep':'fail',text:t('prLinkFail')}));
  else m.append(el('p',{class:'small muted',text:'…'}));
  m.append(el('p',{class:'small',text:t('prHere')}));
 }
 m.append(el('button',{class:'primary','data-prep':'with-me',type:'button',text:t('prWithMe'),onclick:startWithMe}),el('p',{class:'small muted',text:t('prWithMeNote')}));
 m.append(el('button',{class:'primary','data-prep':'free',type:'button',style:'margin-top:10px',text:t('prFree'),onclick:function(){st.view='free';render();window.scrollTo(0,0);}}),el('p',{class:'small muted',text:t('prFreeNote')}));
}
// ---- free inspection: any photos, any order, notes optional; the AI sorts them into sections
st.free={busy:false,prog:null,msg:null,done:false,called:[]};
async function freeAdd(files){
 if(!files||!files.length||st.free.busy||!st.sessionId)return;
 st.free.busy=true;st.free.msg=null;st.free.done=false;var ok=0;
 for(var i=0;i<files.length;i++){
  st.free.prog=t('frProg').replace('{n}',i+1).replace('{m}',files.length);render();
  try{
   var blob=await compress(files[i]);
   var it=await api('POST','?action=item&session_id='+encodeURIComponent(st.sessionId),{code:'free-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),section:'free',title:t('frItem')+' '+(freeItems().length+1),guidance:''});
   st.data.checklist.push(it);
   var r=await fetch('/api/evidence?item_id='+encodeURIComponent(it.id),{method:'POST',headers:{'x-case-token':st.token||'','content-type':'image/jpeg','x-captured-at':new Date().toISOString()},body:blob});
   var j=null;try{j=await r.json();}catch(e){}
   if(!r.ok){st.free.msg=photoError(r.status,j&&j.error);continue;}
   st.data.evidence=(st.data.evidence||[]).concat([j]);blobUrls[j.id]=URL.createObjectURL(blob);ok++;
  }catch(e){st.free.msg=e&&e.message==='toobig'?t('tooBig'):t('photoFail');}
 }
 st.free.busy=false;st.free.prog=null;if(ok){say('photo');st.free.saved=ok;}render();
}
async function freeReviewRun(){
 if(st.free.busy)return;
 st.free.busy=true;st.free.msg=null;st.free.done=false;st.free.prog=t('frReviewing');render();
 try{
  var r=await fetch('/api/evidence?action=review&case_id='+encodeURIComponent(st.caseId)+'&lang='+encodeURIComponent(st.lang),{method:'POST',headers:caseHdr()});
  var j=null;try{j=await r.json();}catch(e){}
  if(r.status===429)st.free.msg=t('frLimit');
  else if(!r.ok||!j)st.free.msg=t('frFail');
  else{await load();st.free.done=true;st.free.called=j.specialistsCalled||[];}
 }catch(e){st.free.msg=t('frFail');}
 st.free.busy=false;st.free.prog=null;render();
}
function freeBtn(key,capture){
 var inp=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp,image/heic,image/heif','aria-label':t(key),'data-free':key});
 if(capture)inp.setAttribute('capture','environment');else inp.setAttribute('multiple','multiple');
 inp.addEventListener('change',function(){var f=Array.prototype.slice.call(inp.files||[]);inp.value='';freeAdd(f);});
 return el('label',{class:'pbtn'},[document.createTextNode(t(key)),inp]);
}
function viewFree(m){
 m.append(el('button',{class:'link back',type:'button','data-flow':'free-back',text:'‹ '+t('prTitle'),onclick:function(){st.view='prep';render();window.scrollTo(0,0);}}));
 m.append(el('h2',{text:t('frTitle')}));
 m.append(el('div',{class:'bubble',text:t('frSay')}));
 var bar=el('div',{class:'flow-actions','data-free':'add'});
 if(canCapture())bar.append(freeBtn('photoCam',true));
 bar.append(freeBtn('photoPick',false));m.append(bar);
 if(st.free.prog)m.append(el('div',{class:'saved',role:'status','data-free':'progress',text:st.free.prog}));
 if(st.free.saved&&!st.free.prog)m.append(el('div',{class:'saved',role:'status','data-free':'saved',text:t('frSaved').replace('{n}',st.free.saved)}));
 if(st.free.msg)m.append(el('div',{class:'saved err',role:'alert',text:st.free.msg}));
 var list=freeItems(),rev=freeReview(),obs={};((rev&&rev.observations)||[]).forEach(function(o){obs[o.itemId]=o;});
 if(!list.length)m.append(el('p',{class:'small muted',text:t('frNone')}));
 list.forEach(function(it){
  var card=el('div',{class:'card','data-free-item':it.id});
  var saved=el('div',{class:'saved','aria-live':'polite'});
  card.append(el('h3',{text:lt(it,'title')}));
  card.append(photoBlock(it));
  var ta=el('textarea',{maxlength:'3000',placeholder:t('frComment'),'aria-label':t('frComment')});ta.value=it.comment||'';
  var tmr=null,flush=async function(){clearTimeout(tmr);tmr=null;if(ta.value!==(it.comment||''))await save(it,{comment:ta.value},saved);};
  ta.addEventListener('input',function(){clearTimeout(tmr);tmr=setTimeout(flush,600);});ta.addEventListener('blur',flush);
  card.append(ta,saved);
  var o=obs[it.id];
  if(o)card.append(el('div',{class:'obs','data-free-obs':o.element},[el('span',{class:'tag'+(o.concern?' hi':''),text:elLabel(o.element)}),el('p',{text:o.observation+(o.concern?' — '+t('frConcern'):'')})]));
  m.append(card);
 });
 if(list.length){var rb=el('button',{class:'primary','data-free':'review',type:'button',text:t('frReview'),onclick:freeReviewRun});if(st.free.busy)rb.setAttribute('disabled','disabled');m.append(rb);}
 if(st.free.done){m.append(el('div',{class:'saved',role:'status','data-free':'done',text:t('frDone')}));
  (st.free.called||[]).forEach(function(k){m.append(el('p',{class:'small','data-free':'called',text:t('frCalled')+': '+t({energy:'spE',moisture:'spM',electrical:'spL'}[k]||'spM')}));});}
 m.append(el('button',{class:'link',type:'button','data-flow':'free-to-list',text:t('frToWithMe'),onclick:startWithMe}));
}
async function loadQuestions(){
 try{st.questions=await qApi('GET','?case_id='+encodeURIComponent(st.caseId));st.qFail=false;}
 catch(e){st.questions=null;st.qFail=true;} // the inspection itself keeps working without questions
}
// K-031: two reports. The preliminary one (materials + analysis) is read on screen only; the final one (results of the
// inspection) opens on screen and downloads as PDF. Both come from the existing report generator, in the screen language.
(function(){var X={
 ru:{rpPreTitle:'Предварительный отчёт',rpPreNote:'По материалам и анализу, до осмотра.',rpPreMake:'Составить предварительный отчёт',rpPreUpd:'Обновить предварительный отчёт',rpPreOpen:'Открыть предварительный отчёт',rpPreBusy:'Составляю предварительный отчёт… Это может занять до двух минут.',rpPreDone:'Предварительный отчёт готов.',rpPreSame:'Данные не изменились — отчёт уже актуален.',rpPreFail:'Не получилось составить отчёт. Попробуй ещё раз.',rpPreOff:'Сейчас отчёт составить нельзя. Попробуй позже.',rpFinTitle:'Итоговый отчёт по осмотру',rpFinNote:'По результатам твоего осмотра: что проверено, что замечено, что осталось.',rpFinOpen:'Открыть итоговый отчёт',rpOpening:'Открываю отчёт…',rpOpenFail:'Не получилось открыть отчёт. Попробуй ещё раз.',rpPdfDone:'PDF скачан.'},
 sr:{rpPreTitle:'Preliminarni izveštaj',rpPreNote:'Na osnovu materijala i analize, pre pregleda.',rpPreMake:'Sastavi preliminarni izveštaj',rpPreUpd:'Osveži preliminarni izveštaj',rpPreOpen:'Otvori preliminarni izveštaj',rpPreBusy:'Sastavljam preliminarni izveštaj… Može trajati do dva minuta.',rpPreDone:'Preliminarni izveštaj je spreman.',rpPreSame:'Podaci se nisu promenili — izveštaj je već ažuran.',rpPreFail:'Izveštaj nije uspeo. Pokušaj ponovo.',rpPreOff:'Izveštaj sada ne može da se sastavi. Pokušaj kasnije.',rpFinTitle:'Završni izveštaj o pregledu',rpFinNote:'Po rezultatima tvog pregleda: šta je provereno, šta je uočeno, šta je ostalo.',rpFinOpen:'Otvori završni izveštaj',rpOpening:'Otvaram izveštaj…',rpOpenFail:'Izveštaj nije moguće otvoriti. Pokušaj ponovo.',rpPdfDone:'PDF je preuzet.'},
 en:{rpPreTitle:'Preliminary report',rpPreNote:'From the materials and the analysis, before the inspection.',rpPreMake:'Write the preliminary report',rpPreUpd:'Update the preliminary report',rpPreOpen:'Open the preliminary report',rpPreBusy:'Writing the preliminary report… This can take up to two minutes.',rpPreDone:'The preliminary report is ready.',rpPreSame:'Nothing has changed — the report is up to date.',rpPreFail:'Could not write the report. Please try again.',rpPreOff:'The report cannot be written right now. Please try later.',rpFinTitle:'Final inspection report',rpFinNote:'From your inspection: what was checked, what was seen, what is left.',rpFinOpen:'Open the final report',rpOpening:'Opening the report…',rpOpenFail:'Could not open the report. Please try again.',rpPdfDone:'PDF downloaded.'},
 he:{rpPreTitle:"דוח מקדים",rpPreNote:"לפי החומרים והניתוח, לפני הבדיקה.",rpPreMake:"לכתוב דוח מקדים",rpPreUpd:"לעדכן את הדוח המקדים",rpPreOpen:"לפתוח את הדוח המקדים",rpPreBusy:"כותב את הדוח המקדים… זה יכול לקחת עד שתי דקות.",rpPreDone:"הדוח המקדים מוכן.",rpPreSame:"שום דבר לא השתנה — הדוח עדכני.",rpPreFail:"לא הצלחתי לכתוב את הדוח. נסו שוב.",rpPreOff:"אי אפשר לכתוב את הדוח כרגע. נסו מאוחר יותר.",rpFinTitle:"דוח סופי של הבדיקה",rpFinNote:"לפי תוצאות הבדיקה שלך: מה נבדק, מה נראה, מה נשאר.",rpFinOpen:"לפתוח את הדוח הסופי",rpOpening:"פותח את הדוח…",rpOpenFail:"לא הצלחתי לפתוח את הדוח. נסו שוב.",rpPdfDone:"ה־PDF הורד."}
};for(var l in X)for(var k in X[l])TC[l][k]=X[l][k];})();
function hasDraft(){return !!st.aiDraft||((st.data&&st.data.events)||[]).some(function(e){return e.eventType==='report.ai_draft';});}
async function aiDraft(){
 st.busy=true;st.busyText=t('rpPreBusy');st.aiMsg=null;render();
 try{
  var r=await fetch('/api/report?action=ai_draft&id='+encodeURIComponent(st.caseId)+'&lang='+st.lang,{method:'POST',headers:{'x-case-token':st.token||''}});
  var j=null;try{j=await r.json();}catch(e){}
  if((r.status===201||r.status===200)&&j&&j.draft){st.aiDraft=j.draft;st.aiMsg={key:j.unchanged?'rpPreSame':'rpPreDone',err:false};}
  else st.aiMsg={key:r.status===503?'rpPreOff':'rpPreFail',err:true};
 }catch(e){st.aiMsg={key:'rpPreFail',err:true};}
 st.busy=false;st.busyText=null;render();
}
// kind: 'prelim' | 'final'; format: 'html' (on screen) | 'pdf' (final only)
async function getReport(format,kind){
 var win=format==='html'?window.open('','_blank'):null;
 st.rpMsg={key:'rpOpening',err:false,kind:kind};render();
 try{
  var r=await fetch('/api/report?id='+encodeURIComponent(st.caseId)+'&format='+format+'&kind='+kind+'&lang='+st.lang,{headers:caseHdr()});
  if(!r.ok)throw new Error('HTTP '+r.status);
  var u=URL.createObjectURL(await r.blob());
  if(format==='pdf'){var a=document.createElement('a');a.href=u;a.download='final-report.pdf';document.body.append(a);a.click();a.remove();st.rpMsg={key:'rpPdfDone',err:false,kind:kind};}
  else{if(win)win.location.href=u;else window.location.href=u;st.rpMsg=null;}
  setTimeout(function(){URL.revokeObjectURL(u);},120000);
 }catch(e){if(win)try{win.close();}catch(x){}st.rpMsg={key:'rpOpenFail',err:true,kind:kind};}
 render();
}
async function loadOverview(){
 try{st.overview=await api('GET','?id='+encodeURIComponent(st.caseId)+'&action=overview&display_lang='+st.lang);}catch(e){st.overview=null;} // older cases have none
}
async function openDemo(kind){
 st.busy=true;st.demoMsg=null;render();
 try{
  // Public demo: no server token. The server answers with this case's own access token only.
  var r=await fetch('/api/case?action=demo',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({fixture:kind==='apartment'?'apartment':'house',lang:srv(),display_lang:st.lang})});
  var c=null;try{c=await r.json();}catch(e){}
  if(!r.ok){var er=new Error((c&&c.error)||('HTTP '+r.status));er.status=r.status;throw er;}
  st.overview=c.overview||null;
  st.caseId=c.case.id;st.token=c.accessToken;
  var s=await api('POST','?id='+st.caseId+'&action=session',{lang:srv()});
  st.sessionId=s.id;
  await api('POST','?action=seed&session_id='+s.id);
  persist();await load();say('start');st.view=st.overview?'overview':'elements';
 }catch(e){st.bubble=null;st.demoMsg=notReady(e)?t('langNotReady'):e&&e.status===429?t('demoBusy'):e&&e.status===403?t('demoOff'):t('demoFail');}
 st.busy=false;render();
}
async function save(item,patch,node){
 var prev={status:item.status,comment:item.comment};
 if(patch.status!==undefined)item.status=patch.status;if(patch.comment!==undefined)item.comment=patch.comment;
 function show(text,err){st.flash={id:item.id,text:text,err:err};if(node&&node.isConnected){node.className='saved'+(err?' err':'');node.textContent=text;}}
 show(t('saving'),false);st.saveState='saving';paintSave();
 try{
  var u=await api('PATCH','?action=item&item_id='+item.id,patch);
  item.status=u.status;item.comment=u.comment;
  show(t('saved'),false);st.saveState='saved';paintSave();
 }catch(e){
  item.status=prev.status;item.comment=prev.comment;
  show(t('fail'),true);st.saveState='fail';paintSave();
 }
}
function saveText(){if(navigator.onLine===false)return t('ss_offline');return st.saveState?t('ss_'+st.saveState):'';}
function paintSave(){var n=document.querySelector('header .savestate');if(n){n.textContent=saveText();n.className='savestate'+(st.saveState==='fail'||navigator.onLine===false?' err':'');}}
var MAXPX=2048,MAXSEND=3500000,blobUrls={};
function loadImg(file){return new Promise(function(res,rej){var u=URL.createObjectURL(file),i=new Image();i.onload=function(){URL.revokeObjectURL(u);res(i);};i.onerror=function(){URL.revokeObjectURL(u);rej(new Error('decode'));};i.src=u;});}
async function defaultCompress(file){
 var src;try{src=await createImageBitmap(file);}catch(e){src=await loadImg(file);}
 var w=src.width||src.naturalWidth,h=src.height||src.naturalHeight;if(!w||!h)throw new Error('decode');
 var scale=Math.min(1,MAXPX/Math.max(w,h)),blob=null;
 for(var round=0;round<4;round++){
  var cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale)),c=document.createElement('canvas');c.width=cw;c.height=ch;
  var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cw,ch);x.drawImage(src,0,0,cw,ch);
  blob=await new Promise(function(r){c.toBlob(r,'image/jpeg',round<2?0.85:0.7);});
  if(blob&&blob.size<=MAXSEND)return blob;scale*=0.75;
 }
 throw new Error('toobig');
}
function compress(file){return window.yleCompress?window.yleCompress(file):defaultCompress(file);}
function sizeText(n){return n>=1048576?(n/1048576).toFixed(1)+' '+t('mb'):Math.max(1,Math.round(n/1024))+' '+t('kb');}
function photoError(status,msg){
 if(status===413)return t('tooBig');
 if(status===415)return /HEIC/.test(msg||'')?t('heic'):t('unsupported');
 if(status===409)return /at most/.test(msg||'')?t('limit'):t('dup');
 if(status===503)return t('storageDown');
 return t('photoFail');
}
async function onFile(item,file){
 if(!file)return;
 st.photoMsg=null;st.pending={itemId:item.id,busy:'prep'};render();
 try{
  var blob=await compress(file);
  st.pending={itemId:item.id,blob:blob,url:URL.createObjectURL(blob),name:file.name||'photo'};
 }catch(e){
  st.pending=null;st.photoMsg={id:item.id,text:e&&e.message==='toobig'?t('tooBig'):t('heic'),err:true};
 }
 render();
}
async function sendPhoto(item){
 var p=st.pending;if(!p||!p.blob)return;
 p.busy='send';st.photoMsg=null;render();
 try{
  var r=await fetch('/api/evidence?item_id='+encodeURIComponent(item.id),{method:'POST',headers:{'x-case-token':st.token||'','content-type':'image/jpeg','x-captured-at':new Date().toISOString()},body:p.blob});
  var j=null;try{j=await r.json();}catch(e){}
  if(!r.ok){st.photoMsg={id:item.id,text:photoError(r.status,j&&j.error),err:true};p.busy=null;render();return;}
  st.data.evidence=(st.data.evidence||[]).concat([j]);
  blobUrls[j.id]=p.url;
  st.pending=null;st.photoMsg={id:item.id,text:t('uploaded'),err:false};say('photo');
 }catch(e){st.photoMsg={id:item.id,text:t('photoFail'),err:true};p.busy=null;}
 render();
}
function cancelPhoto(){if(st.pending&&st.pending.url)URL.revokeObjectURL(st.pending.url);st.pending=null;render();}
async function photoUrl(id){
 if(blobUrls[id])return blobUrls[id];
 var r=await fetch('/api/evidence?id='+encodeURIComponent(id),{headers:{'x-case-token':st.token||''}});
 if(!r.ok)throw new Error('HTTP '+r.status);
 blobUrls[id]=URL.createObjectURL(await r.blob());return blobUrls[id];
}
async function deletePhoto(id){
 if(!confirm(t('delConfirm')))return;
 try{
  var r=await fetch('/api/evidence?id='+encodeURIComponent(id),{method:'DELETE',headers:{'x-case-token':st.token||''}});
  if(!r.ok)throw new Error('HTTP '+r.status);
  st.data.evidence=(st.data.evidence||[]).filter(function(e){return e.id!==id;});
  if(blobUrls[id]){URL.revokeObjectURL(blobUrls[id]);delete blobUrls[id];}
  st.viewer=null;say('photo_deleted');
 }catch(e){alert(t('photoFail'));}
 render();
}
function canCapture(){try{return navigator.maxTouchPoints>0&&/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)&&'capture' in document.createElement('input');}catch(e){return false;}}
function fileButton(item,key,capture){
 var inp=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp,image/heic,image/heif','aria-label':t(key)});
 if(capture)inp.setAttribute('capture','environment');
 inp.addEventListener('change',function(){onFile(item,inp.files&&inp.files[0]);});
 return el('label',{class:'pbtn'},[document.createTextNode(t(key)),inp]);
}
function photoBlock(item){
 var box=el('div',{class:'photos'});
 var list=(st.data.evidence||[]).filter(function(e){return e.itemId===item.id;});
 if(list.length){
  var th=el('div',{class:'thumbs'});
  list.forEach(function(e){
   var img=el('img',{alt:t('viewerAlt'),loading:'lazy'});
   var b=el('button',{class:'thumb',type:'button','aria-label':t('viewerAlt'),onclick:function(){st.viewer=e.id;render();}},[img]);
   photoUrl(e.id).then(function(u){img.src=u;}).catch(function(){b.append(document.createTextNode('!'));});
   var n=th.children.length+1;
   th.append(el('div',{class:'thumbw'},[b,el('button',{class:'thumbx',type:'button','aria-label':t('removePhoto')+' '+n,text:'×',onclick:function(){deletePhoto(e.id);}})]));
  });
  box.append(th);
 }
 var p=st.pending&&st.pending.itemId===item.id?st.pending:null;
 if(p&&p.busy==='prep')box.append(el('p',{class:'small',text:t('preparing')}));
 else if(p&&p.blob){
  box.append(el('div',{class:'preview'},[el('img',{src:p.url,alt:t('previewAlt')}),el('p',{class:'small',text:sizeText(p.blob.size)})]));
  var bar=el('div',{});
  var send=el('button',{class:'primary',type:'button',text:p.busy==='send'?t('uploading'):t('send'),onclick:function(){sendPhoto(item);}});
  if(p.busy==='send')send.disabled=true;
  bar.append(send,el('button',{class:'link',type:'button',text:t('cancel'),onclick:cancelPhoto}));
  box.append(bar);
 }else{
  if(canCapture())box.append(fileButton(item,'photoCam',true));box.append(fileButton(item,'photoPick',false));
 }
 if(st.photoMsg&&st.photoMsg.id===item.id)box.append(el('div',{class:'saved'+(st.photoMsg.err?' err':''),role:st.photoMsg.err?'alert':'status',text:st.photoMsg.text}));
 return box;
}
function viewerEl(){
 var id=st.viewer;if(!id)return null;
 var img=el('img',{alt:t('viewerAlt')}),holder=el('div',{class:'img'},[img]);
 photoUrl(id).then(function(u){img.src=u;}).catch(function(){holder.textContent='!';});
 var bar=el('div',{class:'bar'},[
  el('button',{type:'button',class:'danger',text:t('del'),onclick:function(){deletePhoto(id);}}),
  el('button',{type:'button',text:t('close'),onclick:function(){st.viewer=null;render();}})
 ]);
 return el('div',{class:'viewer',role:'dialog','aria-modal':'true','aria-label':t('viewerAlt')},[holder,bar]);
}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&st.viewer){st.viewer=null;render();}});
async function qApi(method,qs,body){
 var r=await fetch('/api/questions'+qs,{method:method,headers:{'x-case-token':st.token||'','content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 var j=null;try{j=await r.json();}catch(e){}
 if(!r.ok){var e=new Error((j&&j.error)||('HTTP '+r.status));e.status=r.status;throw e;}
 return j;
}
function qError(e){
 if(notReady(e))return t('langNotReady');
 if(e.message==='translation_not_configured')return t('trNotConfigured');
 if(e.message==='translation_unavailable')return t('trUnavailable');
 if(e.message==='translation_limit')return t('trLimit');
 if(e.status===409)return t('qConflict');if(e.status===400)return t('qInvalid');return t('qSaveFail');}
function qReplace(v){st.questions=(st.questions||[]).map(function(q){return q.id===v.id?v:q;});}
async function qRun(id,fn){
 st.qMsg=null;
 try{await fn();}catch(e){st.qMsg={id:id,text:qError(e),err:true};if(e.status===409||e.status===404)await loadQuestions();}
 render();
}
function itemTitle(itemId){var it=((st.data&&st.data.checklist)||[]).filter(function(i){return i.id===itemId;})[0];return it?lt(it,'title'):'';}
// K-027: a question follows what is already known (rules: modules/inspection-case/question-state.ts).
function isLet(c){return c.toLowerCase()!==c.toUpperCase()||(c>='\u0590'&&c<='\u05ff');}
function qStems(t){var o={},w='';String(t).toLowerCase().split('').concat([' ']).forEach(function(c){if(isLet(c))w+=c;else{if(w.length>=4)o[w.slice(0,5)]=1;w='';}});return o;}
function qElement(q){
 if(q.itemId){var it=items().filter(function(i){return i.id===q.itemId;})[0];return it?(it.element||'general'):null;}
 var plan=(st.overview&&st.overview.ai&&st.overview.ai.sellerQuestions)||[];
 for(var i=0;i<plan.length;i++){if(plan[i].element&&String(plan[i].text).slice(0,1000)===q.text)return plan[i].element;}
 var qs=qStems(q.text),best=null,bs=0;
 elementKeys().forEach(function(e){var txt=elLabel(e)+' '+items().filter(function(i){return (i.element||'general')===e;}).map(function(i){return lt(i,'title')+' '+lt(i,'guidance');}).join(' ');var es=qStems(txt),sc=0;for(var k in qs)if(es[k])sc++;if(sc>bs){bs=sc;best=e;}});
 return bs>=2?best:null;
}
function qState(q){
 if(q.answers&&q.answers.length)return {kind:'answered',done:0,total:0,obs:[]};
 if(q.status==='no_answer')return {kind:'no_answer',done:0,total:0,obs:[]};
 var e0=qElement(q),about=q.itemId?items().filter(function(i){return i.id===q.itemId;}):(e0?items().filter(function(i){return (i.element||'general')===e0;}):[]);
 if(!about.length)return {kind:'open',done:0,total:0,obs:[]};
 var done=about.filter(isDone).length,noted=about.some(function(i){return (i.comment||'').trim();});
 var obs=about.filter(function(i){return isDone(i)||(i.comment||'').trim();});
 return {kind:done===about.length?'observed':((done>0||noted)?'partial':'open'),done:done,total:about.length,obs:obs};
}
function openCount(){return (st.questions||[]).filter(function(q){var k=qState(q).kind;return k==='open'||k==='partial';}).length;}
function invalid(){var e=new Error('invalid');e.status=400;return e;}
function selectEl(label,options,value,onchange){
 var sel=el('select',{'aria-label':label});
 options.forEach(function(o){sel.append(el('option',{value:o[0],text:o[1]}));});
 sel.value=value;sel.addEventListener('change',function(){onchange(sel.value);});return sel;
}
function trFor(q,answerId,target){
 var found=null;(q.translations||[]).forEach(function(x){if((x.answerId||null)===(answerId||null)&&x.targetLang===target)found=x;});return found;
}
function defaultTarget(lang){return lang==='sr'?'ru':'sr';}
function langOptions(except){return LANGS.filter(function(l){return l!==except;}).map(function(l){return [l,t('l_'+l)];});}
async function doTranslate(q,aid,target){
 st.qMsg={id:q.id,text:t('qTranslating'),err:false};render();
 try{qReplace(await qApi('POST','?id='+q.id+'&action=translate',{to:target,answer_id:aid}));st.qMsg=null;}
 catch(e){st.qMsg={id:q.id,text:qError(e),err:true};if(e.status===409||e.status===404)await loadQuestions();}
 render();
}
function buyerLang(){return st.lang==='sr'||st.lang==='en'||st.lang==='he'?st.lang:'ru';}
function sellerLang(){return st.sellerLang||'sr';}
function setSellerLang(v){st.sellerLang=v;st.autoTr={};try{localStorage.setItem('yle.sl.'+st.caseId,v);}catch(e){}}
function isDemoCase(){return !!(st.overview&&st.overview.sources&&st.overview.sources.some(function(x){return /^sample-demo/.test(x.sourceId||x.id||'');}));}
var DEMO_ANS={moisture:'Vlaga se javlja posle jakih kiša. Spoljna hidroizolacija podruma dugo nije obnavljana. Prinudne ventilacije podruma nema.',electric:'Napajanje je trofazno, glavni osigurač je 25 A po fazi. Instalacija je delimično zamenjena 2008. godine. Uzemljenje i FID sklopku niko nije proveravao.',heat:'Tavan je izolovan mineralnom vunom, oko 5 cm. Gasa potrošimo oko 2400 m3 godišnje. Prozori su PVC u prizemlju, a stari drveni na spratu.',other:'Kuća je 150 m2 sa dogradnjom na spratu; izvod iz katastra je stariji od dogradnje.'};
function demoAnswer(q){var x=(q.text||'').toLowerCase()+' '+((q.translations||[]).map(function(y){return y.text;}).join(' ')).toLowerCase();
 if(/vlag|сыр|влаж|подвал|podrum|damp|basement|кров|krov|крыш|tavan|протеч|רטיב|מרתף/.test(x))return DEMO_ANS.moisture;
 if(/struj|электр|щит|elektr|panel|wiring|fuse|חשמל|осигур|проводк/.test(x))return DEMO_ANS.electric;
 if(/grej|отоплен|утепл|izolac|kotao|котёл|котел|gas|газ|heat|insulat|prozor|окн|window|חימום/.test(x))return DEMO_ANS.heat;
 return DEMO_ANS.other;}
async function autoTr(q,aid,target){
 var key=q.id+':'+(aid||'q')+':'+target;st.autoTr=st.autoTr||{};if(st.autoTr[key])return;st.autoTr[key]=1;
 try{qReplace(await qApi('POST','?id='+q.id+'&action=translate',{to:target,answer_id:aid}));}catch(e){st.autoTrFail=true;}
 if(st.view==='questions'||st.view==='show')render();
}
function autoTranslateAll(){
 var sl=sellerLang(),bl=buyerLang();
 (st.questions||[]).forEach(function(q){
  if(q.lang!==sl&&!trFor(q,null,sl))autoTr(q,null,sl);
  (q.answers||[]).forEach(function(a){if(a.lang!==bl&&!trFor(q,a.id,bl))autoTr(q,a.id,bl);});
 });
}
function trBlock(q,answer){
 var aid=answer?answer.id:null,subj=answer?answer.lang:q.lang,target=answer?buyerLang():sellerLang();
 if(subj===target)return el('span',{});
 var box=el('div',{class:'tr'}),cur=trFor(q,aid,target);
 if(cur){
  box.append(el('div',{class:'trmeta',text:(answer?t('qTranslation'):t('forSeller'))+arrow()+t('l_'+target)}));
  var tx=el('div',{class:'trtext',dir:'auto',text:cur.text});tx.setAttribute('lang',target);box.append(tx);
  if(cur.stale)box.append(el('div',{class:'stale',role:'status',text:t('trStale')}));
  if(answer)box.append(el('div',{class:'trmeta',text:t('trNote')}));
 }else{
  box.append(el('div',{class:'trmeta','data-tr':'wait',text:st.autoTrFail?'':t('trWait')}));
  if(st.autoTrFail)box.append(el('button',{class:'link',type:'button','data-tr':'retry',text:t('trRetry'),onclick:function(){st.autoTrFail=false;st.autoTr={};render();}}));
 }
 return box;
}
function serbianTextOf(q){var sl=sellerLang();return q.lang===sl?q.text:(trFor(q,null,sl)||{}).text;}
function otherTextOf(q){return q.lang===buyerLang()?q.text:(trFor(q,null,buyerLang())||{}).text||q.text;}
function showScreen(){
 var list=st.questions||[],q=list[st.showIdx];
 var wrap=el('div',{class:'show'});
 var bar=el('div',{class:'showbar'},[el('button',{type:'button','data-show':'back',text:t('showBack'),onclick:function(){st.view='questions';render();window.scrollTo(0,0);}})]);
 wrap.append(bar);
 if(!q){wrap.append(el('div',{class:'showtext none',text:t('qEmpty')}));return wrap;}
 var seller=st.showMode!=='other',txt=seller?serbianTextOf(q):otherTextOf(q);
 bar.append(el('button',{type:'button','data-show':'toggle',text:seller?t('showOther'):t('showSerbian'),onclick:function(){st.showMode=seller?'other':'seller';render();}}));
 if(seller&&txt&&sellerLang()==='sr')bar.append(el('button',{type:'button','data-show':'script',text:st.script==='cyr'?t('showLat'):t('showCyr'),onclick:function(){st.script=st.script==='cyr'?'lat':'cyr';render();}}));
 var shown=txt?(seller&&sellerLang()==='sr'?(st.script==='cyr'?toCyr(txt):toLat(txt)):txt):(seller?t('showNone'):t('showNoOther'));
 bar.append(el('button',{type:'button','data-show':'larger','aria-pressed':String(st.large),text:t('larger'),onclick:function(){st.large=!st.large;render();}}));
 var big=el('div',{class:'showtext'+(txt?'':' none')+(st.large?' large':''),'data-show':'text',dir:txt?'auto':null,text:shown});if(!txt)big.removeAttribute('dir');
 if(txt){var bl=seller?sellerLang():buyerLang();big.setAttribute('lang',bl);big.setAttribute('dir',bl==='he'?'rtl':'auto');}
 wrap.append(big);
 var nav=el('div',{class:'shownav'});
 nav.append(el('button',{type:'button','aria-label':t('showPrev'),'data-show':'prev',text:'‹',onclick:function(){st.showIdx=(st.showIdx+list.length-1)%list.length;render();}}));
 nav.append(el('span',{class:'small',text:(st.showIdx+1)+' / '+list.length}));
 nav.append(el('button',{type:'button','aria-label':t('showNext'),'data-show':'next',text:'›',onclick:function(){st.showIdx=(st.showIdx+1)%list.length;render();}}));
 wrap.append(nav);
 return wrap;
}
function questionCard(q){
 var card=el('div',{class:'card'});
 var tags=el('div',{});
 var qsx=qState(q),qk=qsx.kind;
 tags.append(el('span',{class:'tag'+((qk==='answered'||qk==='observed')?'':' unknown'),'data-qstate':qk,text:qk==='observed'?t('qs_observed'):(qk==='partial'?t('qs_partial')+' '+qsx.done+'/'+qsx.total:t('qs_'+(qk==='answered'?'answered':(qk==='no_answer'?'no_answer':'open'))))}));
 if(D.accountsUi)tags.append(document.createTextNode(' '),el('span',{class:'tag'+(q.priority==='high'?' hi':''),text:t('pr_'+q.priority)})); // K-021: priority is the engineer's, not shown in the demo
 if(q.itemId&&itemTitle(q.itemId))tags.append(document.createTextNode(' '),el('span',{class:'tag',text:itemTitle(q.itemId)}));
 card.append(tags);
 if(st.qEdit===q.id){
  var ta=el('textarea',{maxlength:'1000','aria-label':t('qEdit')});ta.value=st.qEditText;
  ta.addEventListener('input',function(){st.qEditText=ta.value;});
  card.append(ta,el('div',{class:'qrow'},[
   el('button',{class:'primary',type:'button',text:t('qSave'),onclick:function(){qRun(q.id,async function(){
    var text=st.qEditText.trim();if(!text)throw invalid();
    qReplace(await qApi('PATCH','?id='+q.id,{text:text,expected_version:q.version}));st.qEdit=null;});}}),
   el('button',{class:'sec',type:'button',text:t('qCancel'),onclick:function(){st.qEdit=null;render();}})
  ]));
 }else{
  card.append(el('p',{class:'qtext',dir:'auto',lang:q.lang,text:q.text}),trBlock(q,null));
 }
 if(q.answers.length){
  var last=q.answers[q.answers.length-1];
  card.append(el('span',{class:'claim',text:t('qClaim')}),el('div',{class:'ans',dir:'auto',lang:last.lang,text:last.text}),trBlock(q,last));
  if(q.answers.length>1){
   var det=el('details',{},[el('summary',{text:t('qEarlier')+' ('+(q.answers.length-1)+')'})]);
   q.answers.slice(0,-1).reverse().forEach(function(a){
    det.append(el('div',{class:'ans',dir:'auto',lang:a.lang,text:a.text}));
    var old=(q.translations||[]).filter(function(x){return x.answerId===a.id;}).pop();
    if(old)det.append(el('div',{class:'trmeta',text:t('qTranslation')+arrow()+t('l_'+old.targetLang)+': '+iso(old.text)}));
   });
   card.append(det);
  }
 }else if(q.status==='no_answer')card.append(el('p',{class:'small',text:t('qs_no_answer')}));
 if(qsx.obs.length){var ob=el('div',{class:'obs','data-q':'observations'},[el('div',{class:'small muted',text:t('obsTitle')})]);var oul=el('ul',{class:'talk'});
  qsx.obs.forEach(function(i){oul.append(el('li',{text:lt(i,'title')+(isDone(i)?' — '+t('st_'+i.status):'')+((i.comment||'').trim()?': '+i.comment.trim():'')}));});
  ob.append(oul,el('div',{class:'small muted',text:t('obsNote')}));card.append(ob);}
 if(st.qAnswering===q.id){
  var at=el('textarea',{maxlength:'2000',placeholder:t('qAnswerPlaceholder'),'aria-label':t('qAnswer')});at.value=st.aDraft[q.id]||'';
  at.addEventListener('input',function(){st.aDraft[q.id]=at.value;});
  card.append(at,el('div',{class:'small muted',text:t('qAnswerLang')+': '+t('l_'+sellerLang())}));
  if(isDemoCase())card.append(el('button',{class:'link','data-q':'example-answer',type:'button',text:t('exAns'),onclick:function(){st.aDraft[q.id]=demoAnswer(q);st.aEx=st.aEx||{};st.aEx[q.id]=1;render();}}));
  if(st.aEx&&st.aEx[q.id])card.append(el('div',{class:'small muted',text:t('exAnsNote')}));
  card.append(el('div',{class:'qrow'},[
   el('button',{class:'primary',type:'button',text:t('qSaveAnswer'),onclick:function(){qRun(q.id,async function(){
    var text=(st.aDraft[q.id]||'').trim();if(!text)throw invalid();
    var v=await qApi('POST','?id='+q.id+'&action=answer',{text:text,lang:sellerLang(),source:'typed',expected_version:q.version});
    qReplace(v);st.aDraft[q.id]='';st.qAnswering=null;if(st.aEx)st.aEx[q.id]=0;say('answer');autoTranslateAll();});}}),
   el('button',{class:'sec',type:'button',text:t('qCancel'),onclick:function(){st.qAnswering=null;render();}})
  ]));
 }else if(st.qEdit!==q.id){
  var row=el('div',{class:'qrow'});
  row.append(el('button',{class:'primary','data-show':'open',type:'button',text:t('showSeller'),onclick:function(){st.showIdx=Math.max(0,(st.questions||[]).indexOf(q));st.showMode='seller';st.view='show';render();window.scrollTo(0,0);}}));
  row.append(el('button',{class:'sec','data-q':'answer',type:'button',text:t('qAnswer'),onclick:function(){st.qAnswering=q.id;render();}}));
  if(q.status!=='no_answer')row.append(el('button',{class:'sec','data-q':'noanswer',type:'button',text:t('qNoAnswerBtn'),onclick:function(){qRun(q.id,async function(){qReplace(await qApi('POST','?id='+q.id+'&action=no_answer',{expected_version:q.version}));});}}));
  var more=el('details',{class:'q-more','data-q':'more'},[el('summary',{text:'⋯','aria-label':t('qMore')})]);
  more.append(el('button',{class:'sec',type:'button',text:t('qEdit'),onclick:function(){st.qEdit=q.id;st.qEditText=q.text;render();}}),
   el('button',{class:'sec warn',type:'button',text:t('qDelete'),onclick:function(){if(!confirm(t('qDeleteConfirm')))return;qRun(q.id,async function(){await qApi('DELETE','?id='+q.id);st.questions=st.questions.filter(function(x){return x.id!==q.id;});});}}));
  row.append(more);
  card.append(row);
 }
 if(st.qMsg&&st.qMsg.id===q.id)card.append(el('div',{class:'saved'+(st.qMsg.err?' err':''),role:st.qMsg.err?'alert':'status',text:st.qMsg.text}));
 return card;
}
function viewQuestions(m){
 m.append(el('button',{class:'link back',type:'button','data-flow':'back-insp',text:'‹ '+t('qBack'),onclick:function(){st.view='elements';render();window.scrollTo(0,0);}}));
 m.append(el('h2',{text:t('questions')}));
 if(!st.sellerLang){try{st.sellerLang=localStorage.getItem('yle.sl.'+st.caseId)||'sr';}catch(e){st.sellerLang='sr';}}
 m.append(el('div',{class:'trrow','data-q':'seller-lang'},[selectEl(t('sellerLang'),LANGS.map(function(l){return [l,t('l_'+l)];}),sellerLang(),function(v){setSellerLang(v);render();})]));
 setTimeout(autoTranslateAll,0);
 if(st.questions&&!st.questions.length&&!st.qSeeding)seedQuestions();
 m.append(el('div',{class:'bubble',text:(st.questions&&st.questions.length&&st.qSeededNow)?t('qSeeded'):bubbleText()}));
 m.append(el('div',{class:'notice',role:'note',text:t('qNote')}));
 if(st.qFail||st.questions===null){
  m.append(el('div',{class:'card'},[el('p',{class:'saved err',role:'status',text:t('qLoadFail')}),el('button',{class:'sec',type:'button',text:t('qRetry'),onclick:async function(){await loadQuestions();render();}})]));
  return;
 }
 var f=el('div',{class:'card'},[el('h3',{text:t('qNew')})]);
 var ta=el('textarea',{maxlength:'1000',placeholder:t('qPlaceholder'),'aria-label':t('qPlaceholder')});ta.value=st.qDraft.text;
 ta.addEventListener('input',function(){st.qDraft.text=ta.value;});
 var itemOpts=[['',t('qNoItem')]].concat(items().map(function(i){return [i.id,lt(i,'title')];}));
 var prOpts=['low','normal','high'].map(function(p){return [p,t('pr_'+p)];});
 // K-021: priority, item link and language are decided by the engineer; for a specialist they are folded away
 var more=el('details',{class:'q-more','data-q':'more'},[el('summary',{text:t('qMore')}),selectEl(t('qItem'),itemOpts,st.qDraft.itemId,function(v){st.qDraft.itemId=v;}),
  selectEl(t('qPriority'),prOpts,st.qDraft.priority,function(v){st.qDraft.priority=v;}),
  selectEl(t('qLang'),[['ru',t('l_ru')],['sr',t('l_sr')],['en',t('l_en')],['he',t('l_he')]],st.qDraft.lang||srv(),function(v){st.qDraft.lang=v;})]);
 if(st.qDraft.itemId)more.setAttribute('open','');
 f.append(ta,more,
  el('button',{class:'primary',type:'button',text:t('qAdd'),onclick:function(){qRun('new',async function(){
   var text=st.qDraft.text.trim();if(!text)throw invalid();
   var v=await qApi('POST','?case_id='+encodeURIComponent(st.caseId),{text:text,item_id:st.qDraft.itemId||null,priority:st.qDraft.priority,lang:st.qDraft.lang||srv()});
   st.questions=(st.questions||[]).concat([v]);st.qDraft={text:'',itemId:'',priority:'normal',lang:''};say('question');});}}));
 if(st.qMsg&&st.qMsg.id==='new')f.append(el('div',{class:'saved err',role:'status',text:st.qMsg.text}));
 m.append(f);
 if(!st.questions.length)m.append(el('p',{class:'small',text:st.qSeeding?'…':t('qEmpty')}));
 st.questions.forEach(function(q){m.append(questionCard(q));});
 m.append(el('button',{class:'primary',type:'button','data-flow':'q-next',text:t('qBack'),onclick:function(){st.view='elements';render();window.scrollTo(0,0);}}));
}
// K-021 §8: the engineer's 3-5 most important seller questions from the analysis already made (no new AI call), once per case.
async function seedQuestions(){
 var qs=(st.overview&&st.overview.ai&&st.overview.ai.sellerQuestions)||[];
 var key='yle.seeded.'+st.caseId;try{if(localStorage.getItem(key))return;}catch(e){}
 if(!st.caseId)return;
 if(!qs.length||(st.questions||[]).length){try{localStorage.setItem(key,'1');}catch(e){}syncSpecNeeds();return;} // the case already has its questions (another device): nothing twice
 st.qSeeding=true;
 try{
  var lang=(st.talk&&st.talk.lang)||srv(),made=[];
  for(var i=0;i<Math.min(5,qs.length);i++){var v=await qApi('POST','?case_id='+encodeURIComponent(st.caseId),{text:String(qs[i].text).slice(0,1000),item_id:null,priority:i<3?'high':'normal',lang:lang});made.push(v);}
  st.questions=(st.questions||[]).concat(made);st.qSeededNow=true;try{localStorage.setItem(key,'1');}catch(e){}
 }catch(e){}
 st.qSeeding=false;render();syncSpecNeeds();
}
function goHome(){
 // K-020: back to the open welcome page. The guest case (id + its token) stays in this browser: «Continue» resumes it.
 endSession();st.view='start';st.addTo=null;st.mat=[];st.mMsg=null;st.qMsg=null;st.aiMsg=null;st.rpMsg=null;st.photoMsg=null;st.flash=null;st.bubble=null;st.busy=false;
 render();window.scrollTo(0,0);var b=document.querySelector('[data-ln=hello]');if(b){b.setAttribute('tabindex','-1');try{b.focus({preventScroll:true});}catch(e){}}
}
function header(){
 var logo=charEl('greet','Little Engineer');logo.setAttribute('class','char logo');
 var ss=el('span',{class:'savestate'+(st.saveState==='fail'||navigator.onLine===false?' err':''),role:'status','aria-live':'polite',text:saveText()});
 // K-031 (owner decision): a switch for all five languages in the header, on every screen.
 var home=el('a',{href:'/',class:'home','data-home':'logo',title:t('lnHome'),onclick:function(ev){ev.preventDefault();goHome();}},[logo,el('span',{class:'title'},[el('span',{class:'brand',translate:'no',text:t('app')}),el('small',{text:t('sub')})])]);
 var kids=[home,ss];
 var cur=LANG_OPTS.filter(function(o){return st.lang===o[0]&&(!o[1]||st.uiScript===o[1]);})[0]||LANG_OPTS[3];
 var sw=el('div',{class:'langsw'+(st.langOpen?' open':''),'data-ln':'langs',role:'radiogroup','aria-label':t('lnLang2')},[el('button',{type:'button',class:'langbtn','aria-expanded':String(!!st.langOpen),'aria-label':t('lnLang2'),translate:'no',text:cur[4],onclick:function(){st.langOpen=!st.langOpen;render();}})]);
 sw.append(el('div',{class:'ln-langs'},LANG_OPTS.map(function(o){
  var on=o===cur;
  return el('button',{type:'button',role:'radio','data-ln-lang':o[0]+(o[1]?'-'+o[1]:''),lang:o[3],translate:'no',dir:o[0]==='he'?'rtl':'ltr','aria-checked':String(on),'aria-pressed':String(on),class:'ln-lang'+(on?' on':''),text:o[2],
   onclick:function(){st.langOpen=false;setLang(o[0],o[1]);var b=document.querySelector('[data-ln-lang="'+o[0]+(o[1]?'-'+o[1]:'')+'"]');if(b)try{b.focus();}catch(e){}}});})));
 kids.push(sw);
 if(st.started)kids.push(el('button',{type:'button',class:'link homelink','data-home':'link',text:t('lnHome'),onclick:goHome}));
 return el('header',{},kids);
}
function critCodes(){var c={};((st.overview&&st.overview.focusAreas)||[]).forEach(function(f){(f.checklistCodes||[]).forEach(function(x){c[x]=1;});});return c;}
function critOpenOf(list){var c=critCodes();return list.filter(function(i){return c[i.code]&&i.status==='not_checked';}).length;}
var CRIT_SVG='<svg viewBox="0 0 16 16" aria-hidden="true" class="crit"><path d="M8 1.5 15 14H1z" fill="#c2491a"/><path d="M8 6v4" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="12" r="1" fill="#fff"/></svg>';
function critMark(){var w=el('span',{class:'critm'});w.innerHTML=CRIT_SVG;w.append(el('span',{class:'sr',text:t('critical')}));return w;}
function progress(){var all=items(),d=all.filter(isDone).length,co=critOpenOf(all),mt=all.filter(function(i){return !isDone(i)&&hasMaterials(i);}).length;return el('div',{},[el('p',{class:'small',text:t('done')+': '+d+' '+t('of')+' '+all.length+(mt?' · '+t('matCount')+': '+mt:'')}),co?el('p',{class:'small crittext',text:t('critOpen')+co}):null,el('div',{class:'meter',role:'progressbar','aria-valuemin':'0','aria-valuemax':String(all.length),'aria-valuenow':String(d)},[el('div',{style:'width:'+(all.length?Math.round(d*100/all.length):0)+'%'})])]);}
// ---- K-016 accounts: the session lives in an HttpOnly cookie the page cannot read; only the server sees it. ----
function signedIn(){return !!(st.acct&&typeof st.acct==='object'&&st.acct.account);}
async function acctApi(method,action,body){
 var r=await fetch('/api/account?action='+action,{method:method,headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined});
 var j=null;try{j=await r.json();}catch(e){}
 return {status:r.status,ok:r.ok,body:j};
}
async function loadPortfolio(){
 try{var r=await acctApi('GET','portfolio');st.entries=r.ok&&r.body?r.body.entries:[];st.portfolios=r.ok&&r.body&&r.body.portfolios?r.body.portfolios:(st.acct&&st.acct.portfolios)||[];}catch(e){st.entries=[];}
 if(st.pfSel&&!(st.portfolios||[]).some(function(p){return p.id===st.pfSel;}))st.pfSel=null;
}
function pfName(p){return p.isDefault&&(!p.name||p.name==='Personal')?t('pfDefault'):p.name;}
async function createPortfolio(name){
 name=String(name||'').trim();if(!name||name.length>80){st.pfMsg=t('pfPfFail');render();return;}
 st.busy=true;st.pfMsg=null;render();
 try{var r=await acctApi('POST','portfolio_create',{name:name});
  if(r.status===201){st.pfSel=r.body.id;await loadPortfolio();}else st.pfMsg=r.status===409?t('pfPfLimit'):t('pfPfFail');
 }catch(e){st.pfMsg=t('pfPfFail');}
 st.busy=false;render();
}
async function initAccount(){
 // K-020 (owner decision): the contest version is open demo only. Sign-in, registration and the account are hidden;
 // Neon Auth, accounts and their data stay on the server unchanged (ACCOUNTS_UI=on shows them again).
 if(!D.accountsUi){st.acct='off';render();return;}
 var acct=null;
 try{
  // K-018: sign-in is a 6-digit e-mail code checked by Neon Auth; there are no sign-in links.
  var me=await acctApi('GET','me');
  // 200 = signed in, 401 = signed out; anything else = sign-in is not available here (the start without saving stays).
  acct=me.ok&&me.body&&me.body.account?me.body:(me.status===401?'out':'off');
 }catch(e){acct='off';}
 st.acct=acct;
 if(signedIn()&&st.started&&acct.account.lang!==st.lang)saveAccountLang(); // K-020: the visit's chosen language wins
 else if(signedIn()&&acct.account.lang&&LANGS.indexOf(acct.account.lang)>=0&&acct.account.lang!==st.lang){var mine=false;try{mine=!!JSON.parse(localStorage.getItem(KEY)||'{}').lang;}catch(e){}if(mine)saveAccountLang();else{st.lang=acct.account.lang;persist();}}
 if(signedIn()){
  st.token=null;
  if(!st.data||st.view==='start'){st.caseId=null;st.sessionId=null;st.data=null;st.overview=null;persist();st.view='portfolio';}
  await loadPortfolio();
 }
 render();
}
var RESEND_S=30;
function authMsg(r){var e=r.body&&r.body.error;if(notReady(r.body))return t('langNotReady');if(e==='email_invalid')return t('acBadEmail');
 if(e==='code_invalid'||e==='code_expired'||e==='too_many_attempts'||e==='too_many_requests'||e==='auth_unavailable')return t(e);
 if(r.status===429)return t('too_many_requests');if(r.status===503)return t('auth_unavailable');return t('acFail');}
function resendLeft(){return st.otp&&st.otp.at?Math.max(0,Math.ceil((st.otp.at+RESEND_S*1000-Date.now())/1000)):0;}
function tickResend(){clearTimeout(st.otpTimer);if(resendLeft()>0)st.otpTimer=setTimeout(function(){if(st.view==='signin'||st.acct==='out'){var b=document.querySelector('[data-acct=resend]');if(b){var n=resendLeft();b.disabled=n>0;b.textContent=n>0?t('acResendIn')+n+t('acSec'):t('acResend');}}tickResend();},1000);}
async function sendCode(email){
 email=String(email||'').trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){st.acctMsg=t('acBadEmail');st.acctOk=false;render();return;}
 st.busy=true;st.acctMsg=null;render();
 try{
  var r=await acctApi('POST','send_code',{email:email,lang:srv()});
  if(r.status===202){st.otp={email:email,at:Date.now()};st.acctMsg=t('acCodeSent');st.acctOk=true;}
  else{st.acctMsg=authMsg(r);st.acctOk=false;}
 }catch(e){st.acctMsg=t('acFail');st.acctOk=false;}
 st.busy=false;render();tickResend();
 var c=document.querySelector('[data-acct=code]');if(c)try{c.focus();}catch(e){}
}
async function verifyCode(code){
 code=String(code||'').replace(/\s+/g,'');
 if(!/^\d{6}$/.test(code)){st.acctMsg=t('acCodeShape');st.acctOk=false;render();return;}
 st.busy=true;st.acctMsg=null;render();
 try{
  var r=await acctApi('POST','verify_code',{email:st.otp.email,code:code,lang:srv()});
  if(r.ok&&r.body&&r.body.account){
   st.acct=r.body;st.otp=null;st.acctMsg=null;st.token=null;st.caseId=null;st.sessionId=null;st.data=null;st.overview=null;persist();
   st.view='portfolio';await loadPortfolio();
  }else{
   var e=r.body&&r.body.error;st.acctMsg=authMsg(r);st.acctOk=false;
   if(e==='code_expired'||e==='too_many_attempts')st.otp.at=0; // a new code is needed at once
  }
 }catch(x){st.acctMsg=t('acFail');st.acctOk=false;}
 st.busy=false;render();tickResend();
}
async function openCase(caseId){
 st.busy=true;st.pfMsg=null;render();
 try{st.caseId=caseId;st.token=null;st.sessionId=null;st.data=null;persist();await load();say('resume');st.view='elements';}
 catch(e){st.pfMsg=notReady(e)?t('langNotReady'):t('pfOpenFail');st.view='portfolio';}
 st.busy=false;render();
}
async function signOut(){
 try{await acctApi('POST','signout');}catch(e){}
 st.acct='out';st.entries=[];st.caseId=null;st.token=null;st.sessionId=null;st.data=null;st.overview=null;st.questions=null;persist();
 endSession();st.view='start';st.acctMsg=null;st.otp=null;render(); // K-020: back to the open welcome page
}
async function exportData(){
 try{
  var r=await fetch('/api/account?action=export');if(!r.ok)throw new Error('HTTP '+r.status);
  var u=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=u;a.download='your-little-engineer-account.json';document.body.append(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(u);},60000);
 }catch(e){st.acctMsg=t('acFail');render();}
}
async function requestDeletion(){
 if(!window.confirm(t('acDelConfirm')))return;
 var r=await acctApi('POST','delete_request');st.acctMsg=r.status===202?t('acDelDone'):t('acFail');render();
}
function entryLabel(e){
 var s=e.summary||{},parts=[t('t_'+(s.type||'other'))];
 if(s.area)parts.push(iso(s.area+' '+t('m2')));if(s.city)parts.push(iso(s.city));
 return parts.join(' · ');
}
function viewSignIn(m){
 m.append(el('div',{class:'bubble',text:bubbleText()||D.phrases.start[0][st.lang]}));
 var form;
 if(!st.otp){
  // step 1: e-mail
  var input=el('input',{id:'acct-email',type:'email',dir:'ltr',translate:'no',name:'email',autocomplete:'email',inputmode:'email','data-acct':'email',placeholder:'name@example.com'});
  form=el('form',{class:'card','data-acct':'signin',novalidate:'',onsubmit:function(ev){ev.preventDefault();sendCode(input.value);}},[
   el('h2',{text:t('acTitle')}),el('p',{class:'small',text:t('acWhy')}),el('label',{class:'small',for:'acct-email',text:t('acEmail')}),input,
   el('button',{class:'primary',type:'submit','data-acct':'send',text:t('acSendCode')})]);
 }else{
  // step 2: the 6-digit code from the e-mail; Neon Auth sends and checks it
  var code=el('input',{id:'acct-code',type:'text',dir:'ltr',translate:'no',name:'code',inputmode:'numeric',autocomplete:'one-time-code',pattern:'[0-9]{6}',maxlength:'6','data-acct':'code',placeholder:'123456'});
  var n=resendLeft();
  form=el('form',{class:'card','data-acct':'verify',novalidate:'',onsubmit:function(ev){ev.preventDefault();verifyCode(code.value);}},[
   el('h2',{text:t('acTitle')}),el('p',{dir:'ltr',translate:'no','data-acct':'otp-email',text:st.otp.email}),
   el('label',{class:'small',for:'acct-code',text:t('acCode')}),code,
   el('button',{class:'primary',type:'submit','data-acct':'verify-btn',text:t('acVerify')}),
   el('button',{class:'link',type:'button','data-acct':'resend',text:n>0?t('acResendIn')+n+t('acSec'):t('acResend'),onclick:function(){sendCode(st.otp.email);}}),
   el('button',{class:'link',type:'button','data-acct':'other-email',text:t('acOtherEmail'),onclick:function(){st.otp=null;st.acctMsg=null;render();}})]);
  if(n>0)form.querySelector('[data-acct=resend]').setAttribute('disabled','');
 }
 if(st.acctMsg)form.append(el('div',{class:'saved'+(st.acctOk?'':' err'),role:st.acctOk?'status':'alert','data-acct':'msg',text:st.acctMsg}));
 form.append(el('p',{class:'small',text:t('acPrivacy')}));
 m.append(form);
}
function viewPortfolio(m){
 m.append(el('h2',{text:t('pfTitle')}));
 if((st.entries||[]).length)m.append(el('div',{class:'bubble',text:D.phrases.resume[0][st.lang]}));
 var pfs=st.portfolios||[],list=(st.entries||[]).filter(function(e){return !st.pfSel||e.portfolioId===st.pfSel;});
 // K-018: one account, several portfolios; each case belongs to one portfolio.
 if(pfs.length>1){
  var opts=[['',t('pfAll')]].concat(pfs.map(function(p){return [p.id,pfName(p)];}));
  var ps=selectEl(t('pfPortfolio'),opts,st.pfSel||'',function(v){st.pfSel=v||null;render();});ps.setAttribute('data-pf','select');m.append(ps);
 }
 if(!list.length)m.append(el('div',{class:'empty','data-empty':'portfolio'},[charEl('empty'),el('p',{class:'hand',text:t('pfEmptySay')}),el('p',{class:'small',text:t('pfEmpty')})]));
 var byId={};pfs.forEach(function(p){byId[p.id]=p;});
 list.forEach(function(e){
  var p=byId[e.portfolioId];
  m.append(el('button',{class:'el',type:'button','data-entry':e.caseId,'data-portfolio':e.portfolioId||'',onclick:function(){openCase(e.caseId);}},[el('span',{class:'dot'}),el('b',{text:entryLabel(e)}),el('small',{text:fmtDate(e.createdAt)+(pfs.length>1&&p?' · '+pfName(p):'')})]));
 });
 var c=el('div',{class:'card'},[el('h2',{text:t('pfNew')}),el('p',{class:'small',text:t('pfNewNote')}),
  el('button',{class:'primary',type:'button','data-new':'research',text:t('pfNew'),onclick:function(){openResearch(null);}})]);
 if(st.pfMsg)c.append(el('div',{class:'saved err',role:'alert',text:st.pfMsg}));
 m.append(c);
 var pn=el('input',{id:'pf-name',type:'text',maxlength:'80','data-pf':'name',dir:'auto'});
 m.append(el('details',{class:'card','data-pf':'new'},[el('summary',{text:t('pfNewPf')}),el('label',{class:'small',for:'pf-name',text:t('pfPfName')}),pn,
  el('button',{class:'sec',type:'button','data-pf':'create',text:t('pfCreatePf'),onclick:function(){createPortfolio(pn.value);}})]));
 m.append(el('button',{class:'link',type:'button','data-acct':'account',text:t('acAccount')+': '+iso(st.acct.account.email),onclick:function(){st.view='account';st.acctMsg=null;render();}}));
}
function viewAccount(m){
 var a=st.acct.account;
 var c=el('div',{class:'card','data-acct':'panel'},[el('h2',{text:t('acAccount')}),el('p',{dir:'ltr',text:a.email}),el('p',{class:'small',text:t('acSince')+' '+fmtDate(a.createdAt)}),
  el('button',{class:'primary',type:'button','data-acct':'export',text:t('acExport'),onclick:exportData}),
  el('button',{class:'link',type:'button','data-acct':'delete',text:t('acDelete'),onclick:requestDeletion}),
  el('button',{class:'link',type:'button','data-acct':'signout',text:t('acSignOut'),onclick:signOut})]);
 if(st.acctMsg)c.append(el('div',{class:'saved',role:'status',text:st.acctMsg}));
 c.append(el('p',{class:'small',text:t('acPrivacy')}));
 m.append(c);
 m.append(el('button',{class:'link',type:'button',text:t('pfBack'),onclick:function(){st.view='portfolio';loadPortfolio().then(render);}}));
}
// ---- K-017 materials: one flow for samples and own materials; the server decides the property type. ----
function openResearch(caseId){st.mat=[];st.mMsg=null;st.addTo=caseId||null;st.view='research';render();window.scrollTo(0,0);}
function roleSelect(){return selectEl(t('mRole'),[['listing',t('r_listing')],['seller',t('r_seller')],['official',t('r_official')]],'listing',function(){});}
function addMat(x){st.mat=(st.mat||[]).concat([x]);st.mMsg=null;render();}
function readFile(file,role,priv){
 var fr=new FileReader();
 fr.onload=function(){var s=String(fr.result||''),i=s.indexOf(',');addMat({kind:'file',role:role,name:file.name,content_base64:i>=0?s.slice(i+1):'',size:file.size,private:!!priv});};
 fr.onerror=function(){st.mMsg=t('mReadFail');render();};
 fr.readAsDataURL(file);
}
async function runAnalysis(){
 var list=(st.mat||[]).map(function(x){var y={};for(var k in x)if(k!=='size')y[k]=x[k];return y;});
 if(!list.length&&!st.addTo){st.mMsg=t('mEmpty');render();return;}
 // K-020: a guest may research own materials and samples without an account; own materials need the confirmation.
 var ownMat=list.some(function(x){return x.kind!=='sample'&&x.origin!=='link';}); // K-030: a public listing needs no extra confirmation
 if(!st.fxOk&&ownMat){st.mMsg=t('cfNeed');render();return;}
 st.busy=true;st.busyKind='ai';st.busyText=t('wtRead');st.mMsg=null;render();
 try{
  var hdr={'content-type':'application/json'};if(st.addTo&&st.token&&!signedIn())hdr['x-case-token']=st.token;
  var r=await fetch('/api/materials?action=analyze'+(st.addTo?'&case_id='+encodeURIComponent(st.addTo):''),{method:'POST',headers:hdr,body:JSON.stringify({materials:list,lang:srv(),display_lang:st.lang,confirmation:st.fxOk&&ownMat?{terms_version:D.termsVersion,fictional:!!D.fictionalOnly}:null,portfolio_id:!st.addTo&&st.pfSel?st.pfSel:undefined})});
  var j=null;try{j=await r.json();}catch(e){}
  if(r.status===201||r.status===200){
   st.caseId=j.caseId;if(r.status===201)st.token=signedIn()?null:(j.accessToken||null);st.overview=j.overview;st.mat=[];st.link={busy:false,msg:null,ok:false};st.showManual=false;persist();
   var fresh=r.status===201;
   if(fresh){st.sessionId=null;await load();st.overview=j.overview;st.talk=null;st.clarified=false;st.mats=null;st.orig=null;st.purl=null;st.lightbox=null;}
   st.view=fresh?'card':'overview';st.addTo=null; // K-021: a new research opens on the object card
  }else st.mMsg=notReady(j)?t('langNotReady'):r.status===429?t('lnGuestLimit'):r.status===422?t('mNotEnough'):r.status===413?t('mTooBig'):r.status===415?t('mBadFile'):r.status===503&&j&&j.error==='storage_unavailable'?t('mNoStore'):r.status===400&&j&&/at least one/.test(j.error||'')?t('mEmpty'):r.status===400&&j&&j.error==='fictional_confirmation_required'?t('fxNeed'):r.status===400&&j&&j.error==='confirmation_required'?t('cfNeed'):t('mFail');
  if(r.status===422)st.draft=j.overview;
 }catch(e){st.mMsg=t('mFail');}
 st.busy=false;st.busyKind=null;st.busyText=null;render();window.scrollTo(0,0);
}

// K-033: a pasted listing link is the main way in: the page is read in a permitted way and becomes ordinary materials.
(function(){var X={
 ru:{lkRes:'Вот что я взял из объявления',lkSrc:'Ссылка',lkDesc:'Описание объявления',lkPhotos:'Фото',lkDel:'Удалить',lkAsk:'Хочешь что-нибудь добавить или приступим к изучению объекта?',lkAdd:'Добавить материалы',lkStudy:'Изучить объект',lkTitle:'Вставь ссылку на объявление',lkNote:'Я сам открою объявление и возьму описание, цену, характеристики и фото — если сайт это разрешает.',lkGet:'Получить материалы объявления',lkBusy:'Открываю объявление…',lkOk:'Готово: взял текст объявления и фото: {n}. Проверь список ниже.',lkOkNoPhoto:'Готово: взял текст объявления. Фото с сайта получить не удалось — загрузи их сам.',lkBlocked:'Сайт не дал мне открыть объявление. Скопируй описание в поле ниже и загрузи фото — разберёмся вместе.',lkRobots:'Этот сайт просит роботов не читать такие страницы. Скопируй описание в поле ниже и загрузи фото сам.',lkNotFound:'Объявление по этой ссылке не найдено. Проверь ссылку или скопируй описание вручную.',lkUnsafe:'Эту ссылку я открыть не могу. Нужна обычная ссылка https:// на страницу объявления.',lkFail:'Не получилось открыть объявление. Скопируй описание в поле ниже и загрузи фото.',lkLimit:'Слишком много ссылок за час. Скопируй описание вручную или попробуй позже.',lkPage:'Страница объявления',lkPhoto:'Фото из объявления',lkOr:'Или добавь материалы сам:'},
 sr:{lkRes:'Evo šta sam uzeo iz oglasa',lkSrc:'Link',lkDesc:'Opis oglasa',lkPhotos:'Slike',lkDel:'Ukloni',lkAsk:'Hoćeš li nešto da dodaš ili da počnemo da proučavamo nekretninu?',lkAdd:'Dodaj materijale',lkStudy:'Prouči nekretninu',lkTitle:'Nalepi link oglasa',lkNote:'Sam ću otvoriti oglas i uzeti opis, cenu, karakteristike i slike — ako sajt to dozvoljava.',lkGet:'Preuzmi materijale oglasa',lkBusy:'Otvaram oglas…',lkOk:'Gotovo: uzeo sam tekst oglasa i slike: {n}. Proveri listu ispod.',lkOkNoPhoto:'Gotovo: uzeo sam tekst oglasa. Slike sa sajta nisam mogao da preuzmem — dodaj ih sam.',lkBlocked:'Sajt mi nije dozvolio da otvorim oglas. Kopiraj opis u polje ispod i dodaj slike — razmotrićemo zajedno.',lkRobots:'Ovaj sajt traži od robota da ne čitaju takve stranice. Kopiraj opis u polje ispod i sam dodaj slike.',lkNotFound:'Oglas na ovom linku nije pronađen. Proveri link ili ručno kopiraj opis.',lkUnsafe:'Ovaj link ne mogu da otvorim. Potreban je običan https:// link na stranicu oglasa.',lkFail:'Nije uspelo otvaranje oglasa. Kopiraj opis u polje ispod i dodaj slike.',lkLimit:'Previše linkova za sat vremena. Kopiraj opis ručno ili pokušaj kasnije.',lkPage:'Stranica oglasa',lkPhoto:'Slika iz oglasa',lkOr:'Ili sam dodaj materijale:'},
 en:{lkRes:'Here is what I took from the listing',lkSrc:'Link',lkDesc:'Listing description',lkPhotos:'Photos',lkDel:'Remove',lkAsk:'Do you want to add something, or shall we start studying the property?',lkAdd:'Add materials',lkStudy:'Study the property',lkTitle:'Paste the link to the listing',lkNote:'I will open the listing myself and take the description, price, features and photos — if the site allows it.',lkGet:'Get the listing materials',lkBusy:'Opening the listing…',lkOk:'Done: I took the listing text and {n} photos. Check the list below.',lkOkNoPhoto:'Done: I took the listing text. I could not get the photos from the site — please upload them.',lkBlocked:'The site did not let me open the listing. Copy the description into the field below and upload the photos — we will go through it together.',lkRobots:'This site asks robots not to read such pages. Copy the description into the field below and upload the photos yourself.',lkNotFound:'No listing found at this link. Check the link or copy the description by hand.',lkUnsafe:'I cannot open this link. I need an ordinary https:// link to the listing page.',lkFail:'I could not open the listing. Copy the description into the field below and upload the photos.',lkLimit:'Too many links this hour. Copy the description by hand or try later.',lkPage:'Listing page',lkPhoto:'Photo from the listing',lkOr:'Or add the materials yourself:'},
 he:{lkRes:"זה מה שלקחתי מהמודעה",lkSrc:"קישור",lkDesc:"תיאור המודעה",lkPhotos:"תמונות",lkDel:"הסרה",lkAsk:"רוצה להוסיף משהו, או שנתחיל לבדוק את הנכס?",lkAdd:"להוסיף חומרים",lkStudy:"לבדוק את הנכס",lkTitle:"הדבק קישור למודעה",lkNote:"אפתח את המודעה בעצמי ואקח את התיאור, המחיר, המאפיינים והתמונות — אם האתר מאפשר זאת.",lkGet:"לקבל את חומרי המודעה",lkBusy:"פותח את המודעה…",lkOk:"מוכן: לקחתי את טקסט המודעה ו־{n} תמונות. בדוק את הרשימה למטה.",lkOkNoPhoto:"מוכן: לקחתי את טקסט המודעה. לא הצלחתי לקבל את התמונות מהאתר — העלה אותן בעצמך.",lkBlocked:"האתר לא איפשר לי לפתוח את המודעה. העתק את התיאור לשדה למטה והעלה את התמונות — נעבור על זה יחד.",lkRobots:"האתר הזה מבקש מרובוטים לא לקרוא דפים כאלה. העתק את התיאור לשדה למטה והעלה את התמונות בעצמך.",lkNotFound:"לא נמצאה מודעה בקישור הזה. בדוק את הקישור או העתק את התיאור ידנית.",lkUnsafe:"אני לא יכול לפתוח את הקישור הזה. צריך קישור https:// רגיל לדף המודעה.",lkFail:"לא הצלחתי לפתוח את המודעה. העתק את התיאור לשדה למטה והעלה את התמונות.",lkLimit:"יותר מדי קישורים בשעה. העתק את התיאור ידנית או נסה מאוחר יותר.",lkPage:"דף המודעה",lkPhoto:"תמונה מהמודעה",lkOr:"או הוסף את החומרים בעצמך:"}
};for(var l in X)for(var k in X[l])TC[l][k]=X[l][k];})();
st.link={busy:false,msg:null,ok:false};
async function getListing(v){
 v=String(v||'').trim();if(!v||st.link.busy)return;
 st.link={busy:true,msg:t('lkBusy'),ok:false};render();
 var key={blocked:'lkBlocked',robots:'lkRobots',not_found:'lkNotFound',unsafe:'lkUnsafe',empty:'lkBlocked',failed:'lkFail'};
 try{
  var r=await fetch('/api/materials?action=fetch_link',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:v})});
  var j=null;try{j=await r.json();}catch(e){}
  if(r.status===429){st.link={busy:false,msg:t('lkLimit'),ok:false};render();return;}
  if(!r.ok||!j){st.link={busy:false,msg:t('lkFail'),ok:false};render();return;}
  if(j.outcome!=='ok'){st.link={busy:false,msg:t(key[j.outcome]||'lkFail'),ok:false};if(!(st.mat||[]).some(function(x){return x.kind==='url'&&x.url===v;}))addMat({kind:'url',url:v,label:v.slice(0,60)});else render();return;}
  var host='';try{host=new URL(j.finalUrl||v).host;}catch(e){}
  var room=Math.max(0,10-(st.mat||[]).length-2),imgs=(j.images||[]).slice(0,room);
  var add=[{kind:'url',origin:'link',url:v,label:v.slice(0,60)},{kind:'text',origin:'link',role:'listing',label:(t('lkPage')+': '+(j.title||host)).slice(0,120),text:String(j.text||'').slice(0,20000),title:j.title||host}];
  imgs.forEach(function(im,i){add.push({kind:'file',origin:'link',mime:im.mime,role:'listing',name:t('lkPhoto')+' '+(i+1)+(im.mime==='image/png'?'.png':im.mime==='image/webp'?'.webp':'.jpg'),content_base64:im.base64,size:Math.round(im.base64.length*0.75)});});
  st.mat=(st.mat||[]).filter(function(x){return !(x.kind==='url'&&x.url===v);}).concat(add);
  st.link={busy:false,msg:imgs.length?t('lkOk').replace('{n}',imgs.length):t('lkOkNoPhoto'),ok:true,url:v};st.showManual=false;render();
  var pn=document.querySelector('[data-m=import]');if(pn)try{pn.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){}
 }catch(e){st.link={busy:false,msg:t('lkFail'),ok:false};render();}
}
// K-030: the result of a link import is shown at once: the link, the description, the photos as a gallery; each can be removed.
function importPanel(){
 var c=el('div',{class:'card','data-m':'import'},[el('h3',{text:t('lkRes')})]);
 var rm=function(x){var i=st.mat.indexOf(x);if(i>=0)st.mat.splice(i,1);render();};
 (st.mat||[]).forEach(function(x){
  if(x.origin!=='link')return;
  if(x.kind==='url')c.append(el('p',{class:'small imp-src'},[document.createTextNode(t('lkSrc')+': '),el('a',{href:x.url,target:'_blank',rel:'noopener noreferrer',dir:'ltr',translate:'no','data-m':'import-link',text:x.url.length>70?x.url.slice(0,70)+'…':x.url})]));
  else if(x.kind==='text'){var d=el('details',{class:'imp-desc','data-m':'import-text'},[el('summary',{},[el('b',{text:t('lkDesc')}),el('span',{class:'small muted',translate:'no',text:x.title||''})]),el('div',{class:'imp-body',dir:'auto',translate:'no',text:x.text})]);
   c.append(el('div',{class:'imp-row'},[d,el('button',{class:'link',type:'button','data-m':'import-remove',text:t('lkDel'),onclick:function(){rm(x);}})]));}
 });
 var ph=(st.mat||[]).filter(function(x){return x.origin==='link'&&x.kind==='file';});
 if(ph.length){var g=el('div',{class:'imp-gal','data-m':'import-photos'});
  ph.forEach(function(x){g.append(el('div',{class:'imp-ph'},[el('img',{src:'data:'+(x.mime||'image/jpeg')+';base64,'+x.content_base64,alt:x.name}),el('button',{type:'button',class:'imp-x','data-m':'import-photo-remove','aria-label':t('lkDel'),text:'×',onclick:function(){rm(x);}})]));});
  c.append(el('p',{class:'small muted',text:t('lkPhotos')+': '+ph.length}));c.append(g);}
 c.append(el('div',{class:'say'},[charEl('guide'),el('p',{class:'bubble','data-m':'import-ask',text:t('lkAsk')})]));
 if(ownMatOnScreen())c.append(confirmEl());
 c.append(el('div',{class:'flow-actions'},[
  el('button',{class:'sec',type:'button','data-m':'import-add',text:t('lkAdd'),onclick:function(){st.showManual=true;render();var a=document.querySelector('[data-m=manual]');if(a)try{a.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){}}}),
  el('button',{class:'primary',type:'button','data-m':'import-study',text:t('lkStudy'),onclick:runAnalysis})]));
 return c;
}
function ownMatOnScreen(){return (st.mat||[]).some(function(x){return x.kind!=='sample'&&x.origin!=='link';});}
function confirmEl(){var fx=el('input',{type:'checkbox','data-m':'confirm',onchange:function(){st.fxOk=fx.checked;}});if(st.fxOk)fx.checked=true;return el('label',{class:'small check'},[fx,document.createTextNode(' '+t('cfText'))]);}
function viewResearch(m){
 m.append(el('h2',{text:st.addTo?t('mAddTo'):t('mTitle')}));
 m.append(el('p',{class:'small',text:t('mIntro')}));
 // K-018: a new research goes to the portfolio chosen here (default = the main one).
 if(signedIn()&&!st.addTo&&(st.portfolios||[]).length>1){
  var pp=selectEl(t('pfPortfolio'),(st.portfolios||[]).map(function(p){return [p.id,pfName(p)];}),st.pfSel||((st.portfolios||[]).filter(function(p){return p.isDefault;})[0]||{}).id||'',function(v){st.pfSel=v;});
  pp.setAttribute('data-m','portfolio');m.append(el('label',{class:'small',text:t('pfPortfolio')}));m.append(pp);
 }
 var lu=el('input',{type:'url',dir:'ltr','data-m':'url','aria-label':t('lkTitle'),placeholder:'https://',onkeydown:function(e){if(e.key==='Enter'){e.preventDefault();getListing(lu.value);}}});
 var lcard=el('div',{class:'card','data-m':'link-card'},[el('h3',{text:t('lkTitle')}),lu,el('p',{class:'small muted',text:t('lkNote')})]);
 var lb=el('button',{class:'primary',type:'button','data-m':'get-link',text:t('lkGet'),onclick:function(){getListing(lu.value);}});if(st.link.busy)lb.setAttribute('disabled','disabled');
 lcard.append(lb);
 if(st.link.msg)lcard.append(el('div',{class:'saved'+(st.link.ok||st.link.busy?'':' err'),role:st.link.ok||st.link.busy?'status':'alert','data-m':'link-msg',text:st.link.msg}));
 m.append(lcard);
 var imported=(st.mat||[]).filter(function(x){return x.origin==='link';});
 var panel=st.link.ok&&imported.length;
 if(panel)m.append(importPanel());
 if(panel&&!st.showManual){if(st.mMsg)m.append(el('div',{class:'saved err',role:'alert','data-m':'msg',text:st.mMsg}));return;}
 m.append(el('p',{class:'small','data-m':'manual',text:t('lkOr')}));
 function privBox(key){var cb=el('input',{type:'checkbox','data-m':key});return {box:cb,row:el('label',{class:'small check'},[cb,document.createTextNode(' '+t('mPrivate'))])};}
 var ta=el('textarea',{dir:'auto','data-m':'text','aria-label':t('mText'),placeholder:t('mText'),maxlength:'20000'}),rs=roleSelect(),tp=privBox('text-private');
 m.append(el('div',{class:'card'},[ta,rs,tp.row,el('button',{class:'primary',type:'button','data-m':'add-text',text:t('mAddText'),onclick:function(){var v=ta.value.trim();if(v)addMat({kind:'text',role:rs.value,label:v.slice(0,40),text:v,private:tp.box.checked});}})]));
 var fs=roleSelect(),fp=privBox('file-private'),fi=el('input',{type:'file','data-m':'file',accept:'application/pdf,image/jpeg,image/png,image/webp','aria-label':t('mFile'),onchange:function(){if(fi.files&&fi.files[0])readFile(fi.files[0],fs.value,fp.box.checked);}});
 m.append(el('div',{class:'card'},[el('p',{class:'small',text:t('mFile')}),fi,fs,fp.row,el('p',{class:'small','data-m':'image-note',text:t('mImgNote')})]));
 var lc=el('div',{class:'card','data-m':'list'},[el('h3',{text:t('mList')})]);
 if(!(st.mat||[]).filter(function(x){return !(panel&&x.origin==='link');}).length)lc.append(el('p',{class:'small',text:t('mNone')}));
 (st.mat||[]).forEach(function(x,i){
  if(panel&&x.origin==='link')return;
  var kind=x.kind==='file'?(/\.pdf$/i.test(x.name||'')?'pdf':'image'):x.kind;
  lc.append(el('div',{class:'ovrow'},[el('span',{class:'tag',text:t('m_'+kind)}),document.createTextNode(' '+(x.name||x.label||'')+(x.role&&x.kind!=='sample'&&x.kind!=='url'?' · '+t('r_'+x.role):'')+(x.private?' · '+t('cls_private'):'')),
   el('button',{class:'link',type:'button','data-m':'remove',text:t('mRemove'),onclick:function(){st.mat.splice(i,1);render();}})]));
 });
 m.append(lc);
 m.append(el('p',{class:'small',text:t('mPrivacy')}));
 // K-030: data minimization is automatic (the exact address is not sent to the AI); a public listing needs no extra confirmation.
 // The user's own uploads keep the one confirmation (06 §4a), right next to the button.
 if(ownMatOnScreen())m.append(confirmEl());
 m.append(el('button',{class:'primary',type:'button','data-m':'run',text:st.addTo&&!(st.mat||[]).length?t('mRerun'):t('mRun'),onclick:runAnalysis}));
 if(st.mMsg)m.append(el('div',{class:'saved err',role:'alert','data-m':'msg',text:st.mMsg}));
 if(st.draft&&st.mMsg===t('mNotEnough')){
  var dc=el('div',{class:'card','data-m':'draft'},[el('h3',{text:t('ov_missing')})]);
  (st.draft.missing||[]).forEach(function(x){dc.append(el('div',{class:'ovrow',text:x.question}));});
  m.append(dc);
 }
 if(!st.addTo){var ex=el('details',{class:'card','data-m':'samples'},[el('summary',{text:t('mSamplesTitle')}),el('p',{class:'small',text:t('mSamplesNote')}),
  el('button',{class:'link',type:'button','data-m':'sample-apartment',text:t('mSampleApt'),onclick:function(){addMat({kind:'sample',sample:'apartment',label:t('mSampleApt')});}}),
  el('button',{class:'link',type:'button','data-m':'sample-house',text:t('mSampleHouse'),onclick:function(){addMat({kind:'sample',sample:'house',label:t('mSampleHouse')});}})]);
  if((st.mat||[]).some(function(x){return x.kind==='sample';}))ex.setAttribute('open','');m.append(ex);}
 if(signedIn()||st.addTo)m.append(el('button',{class:'link',type:'button',text:t('pfBack'),onclick:function(){st.view=st.addTo&&st.data?'overview':'portfolio';st.addTo=null;if(st.view==='portfolio')loadPortfolio().then(render);else render();}}));
}
function viewLanding(m){
 // K-020 stage A: open welcome page — greeting, what/who/how/result, working language, two actions, sign-in kept.
 m.append(el('div',{class:'bubble','data-ln':'hello',text:t('lnHello')}));
 m.append(el('h1',{class:'ln-title',translate:'no',text:t('app')}));
 var acts=el('div',{class:'card ln-actions','data-ln':'actions'},[
  el('button',{class:'primary',type:'button','data-start':'demo',text:t('lnDemo'),onclick:startDemo}),el('p',{class:'small',text:t('lnDemoNote')}),
  el('button',{class:'sec',type:'button','data-start':'own',text:t('lnOwn'),onclick:function(){startSession();st.addTo=null;st.mat=[];st.mMsg=null;st.view='research';render();window.scrollTo(0,0);}}),el('p',{class:'small',text:t('lnOwnNote')})]);
 if(!signedIn()&&st.caseId&&st.token)acts.append(el('button',{class:'link',type:'button','data-start':'resume',text:t('lnResume'),onclick:async function(){startSession();st.busy=true;render();try{await load();say('resume');st.view=st.talk||!(st.overview&&st.overview.identity)?'elements':'card';}catch(e){st.caseId=null;st.token=null;persist();st.view='start';}st.busy=false;render();}}));
 if(signedIn())acts.append(el('button',{class:'link',type:'button','data-start':'account',text:t('lnAccount'),onclick:function(){startSession();saveAccountLang();st.view='portfolio';loadPortfolio().then(render);}}));
 else if(st.acct==='out')acts.append(el('button',{class:'link',type:'button','data-start':'signin',text:t('lnSignIn'),onclick:function(){startSession();st.view='signin';st.otp=null;st.acctMsg=null;render();}}));
 if(st.mMsg)acts.append(el('div',{class:'saved err',role:'alert','data-m':'msg',text:st.mMsg}));
 m.append(acts);
 m.append(el('section',{class:'ln-about','data-ln':'about'},[
  el('h3',{text:t('lnQ')}),el('p',{text:t('lnHi')}),el('p',{text:t('lnP1')}),el('p',{text:t('lnP2')}),el('p',{text:t('lnP3')}),
  el('p',{class:'hand ln-motto',text:t('lnMotto')})]));
 m.append(el('p',{class:'small','data-ln':'disc',text:t('lnDisc')}));
}
// «Try a ready example»: the normal intake with the prepared fictional sample set and the real AI (Q1; K-020 A4).
async function startDemo(){
 startSession();st.addTo=null;st.mMsg=null;
 st.mat=[{kind:'sample',sample:'demo',label:t('lnDemo')}]; // K-022: the demo house
 // K-035: the prepared materials need no confirmation (K-030), so a signed-in user starts the demo the same way.
 // If the demo cannot start (e.g. the guest limit), the user stays on the home page with the reason, never on the
 // empty form for own materials.
 st.view='research';await runAnalysis();
 if(st.view==='research'){var msg=st.mMsg;st.mat=[];endSession();st.view='start';st.mMsg=msg;render();window.scrollTo(0,0);}
}
function cardPhotos(){return (st.mats||[]).filter(function(x){return x.kind==='image'&&x.status==='stored';});}
async function loadPhotoUrls(){
 st.purl=st.purl||{};
 await Promise.all(cardPhotos().map(async function(x){if(st.purl[x.id])return;try{var r=await fetch('/api/materials?case_id='+encodeURIComponent(st.caseId)+'&action=original&material_id='+encodeURIComponent(x.id),{headers:caseHdr()});if(r.ok)st.purl[x.id]=URL.createObjectURL(await r.blob());}catch(e){}}));
}
function nameOf(x,card,i){
 // photos: the AI caption in the session language; documents: our own localized names (never the stored English labels)
 if(x.kind==='image'){var ps=card.photos||[];for(var k=0;k<ps.length;k++)if(ps[k].sourceId===x.sourceId)return ps[k].text;return t('docPhoto')+' '+(i+1);}
 var sid=String(x.sourceId||'');
 if(/agent-fields$/.test(sid))return t('docAgent');
 if(/register$|cadastre-pdf$/.test(sid))return t('docRegister')+(x.kind==='pdf'?' (PDF)':'');
 if(/plan-pdf$/.test(sid))return t('docPlan');
 if(/-url$/.test(sid)||x.kind==='url')return t('docLink');
 return t(x.role==='seller'?'docSeller':x.role==='official'?'docOfficial':'docListing')+(x.kind==='pdf'?' (PDF)':'');
}
function lightboxEl(){
 var ph=cardPhotos(),i=st.lightbox;if(i==null||!ph[i]||!st.purl[ph[i].id])return null;
 var card=(st.overview.ai&&st.overview.ai.card)||{};
 var go=function(d){st.lightbox=(i+d+ph.length)%ph.length;render();};
 var o=el('div',{class:'lightbox',role:'dialog','aria-modal':'true','data-card':'lightbox',onclick:function(ev){if(ev.target===o){st.lightbox=null;render();}}},[
  el('img',{src:st.purl[ph[i].id],alt:nameOf(ph[i],card,i)}),
  el('p',{class:'lb-cap',text:nameOf(ph[i],card,i)+' · '+(i+1)+'/'+ph.length}),
  (/^Photo: /.test(ph[i].note||'')?el('p',{class:'lb-credit',translate:'no',dir:'ltr',text:'© '+String(ph[i].note).slice(7)}):el('span',{})),
  el('button',{type:'button',class:'lb-x','aria-label':t('close'),text:'×',onclick:function(){st.lightbox=null;render();}})]);
 if(ph.length>1){o.append(el('button',{type:'button',class:'lb-prev','aria-label':'‹',text:'‹',onclick:function(){go(-1);}}));o.append(el('button',{type:'button',class:'lb-next','aria-label':'›',text:'›',onclick:function(){go(1);}}));}
 return o;
}
function viewCard(m){
 var o=st.overview,card=(o.ai&&o.ai.card)||{location:[],price:null,included:[],systems:[]};
 if(st.mats==null){st.mats=[];loadMats().then(loadPhotoUrls).then(render);}
 // gallery: the user's photos (or the example's), first large, others as thumbnails; click to enlarge
 var ph=cardPhotos(),shown=ph.filter(function(x){return st.purl&&st.purl[x.id];});
 if(shown.length){
  var g=el('div',{class:'gallery','data-card':'gallery'});
  g.append(el('button',{type:'button',class:'g-main','aria-label':nameOf(shown[0],card,0),onclick:function(){st.lightbox=ph.indexOf(shown[0]);render();}},[el('img',{src:st.purl[shown[0].id],alt:nameOf(shown[0],card,0)})]));
  if(shown.length>1){var th=el('div',{class:'g-thumbs'});shown.slice(1).forEach(function(x){var i=ph.indexOf(x);th.append(el('button',{type:'button',class:'g-th','aria-label':nameOf(x,card,i),onclick:function(){st.lightbox=i;render();}},[el('img',{src:st.purl[x.id],alt:nameOf(x,card,i)})]));});g.append(th);}
  m.append(g);
 }
 // headline: title, price, where
 var head=el('div',{class:'c-head','data-card':'identity'},[el('h2',{class:'c-title',text:card.title||o.identity.title})]);
 if(card.price)head.append(el('div',{class:'c-price','data-card':'price',dir:'ltr',translate:'no',text:(function(){try{return new Intl.NumberFormat(LOCALE[st.lang]).format(card.price.amount);}catch(e){return String(card.price.amount);}})()+(card.price.currency?' '+card.price.currency:'')}));
 var where=(card.location||[]).map(function(x){return x.text;});if(!where.length&&o.identity.location)where.push(o.identity.location);
 if(where.length)head.append(el('p',{class:'c-where','data-card':'where','data-notr':'1',text:'📍 '+where.map(trText).join(' · ')}));
 m.append(head);
 // facts: merged label/value lines; official ones marked once
 var facts=card.facts&&card.facts.length?card.facts:null;
 var dl=el('dl',{class:'c-facts','data-card':'facts'});
 if(facts)facts.forEach(function(f){dl.append(el('dt',{text:f.label}));var dd=el('dd',{text:f.value});if(f.status==='confirmed')dd.append(el('span',{class:'c-doc',text:t('cdDoc')}));dl.append(dd);});
 else (o.characteristics||[]).filter(function(x){return x.status==='confirmed'||x.status==='reported';}).concat(o.uncertain||[]).forEach(function(x){var p=String(x.text).split(': ');dl.append(el('dt',{text:p.length>1?p[0]:''}));dl.append(el('dd',{text:p.length>1?p.slice(1).join(': '):x.text}));});
 if(dl.children.length)m.append(el('section',{class:'c-sec'},[el('h3',{text:t('cdFacts')}),dl]));
 if((card.included||[]).length){var ul=el('ul',{class:'c-chips','data-card':'included'});card.included.forEach(function(x){ul.append(el('li',{text:x.text}));});m.append(el('section',{class:'c-sec'},[el('h3',{text:t('cdIncl')}),ul]));}
 var seen={};card.systems=(card.systems||[]).filter(function(x){var k=(x.system||'')+'|'+String(x.text).toLowerCase();if(seen[k])return false;seen[k]=1;return true;});
 if(card.systems.length){var sl=el('dl',{class:'c-facts','data-card':'systems'});card.systems.forEach(function(x){sl.append(el('dt',{text:t('sys_'+(x.system||'other'))}));sl.append(el('dd',{text:x.text}));});m.append(el('section',{class:'c-sec'},[el('h3',{text:t('cdSys')}),sl]));}
 // documents below the characteristics
 var docs=(st.mats||[]).filter(function(x){return x.kind!=='image'&&x.kind!=='url';});
 if(docs.length){var dlst=el('ul',{class:'c-docs','data-card':'materials'});docs.forEach(function(x,i){var li=el('li',{'data-mat':x.id},[el('span',{text:'📄 '+nameOf(x,card,i)})]);
   if(x.kind==='pdf'&&x.status==='stored')li.append(el('button',{class:'link',type:'button','data-card':'view',text:t('cdView'),onclick:function(){viewOriginal(x);}}));dlst.append(li);});
  m.append(el('section',{class:'c-sec'},[el('h3',{text:t('cdDocs')}),dlst]));}
 m.append(el('p',{class:'small muted','data-card':'source',text:t('cdSource')+' '+t('cdNote')}));
 m.append(el('div',{class:'bubble','data-card':'say',text:t('cdSay')}));
 m.append(el('p',{class:'hand joke','data-card':'joke',text:t('cdJoke')}));
 if(st.talk)m.append(el('button',{class:'primary',type:'button','data-flow':'to-talk',text:t('cdToTalk'),onclick:function(){st.view='talk';render();window.scrollTo(0,0);}}));
 else m.append(el('button',{class:'primary',type:'button','data-flow':'analyze',text:t('cdAnalyze'),onclick:function(){runAssess(false);}}));
 if(st.flowMsg)m.append(el('div',{class:'saved err',role:'alert','data-flow':'msg',text:st.flowMsg}));
}
var specTimer=null,specTries=0;
async function sendSpec(x,body,box){
 spSay(x,box,'saved','spCalc');
 try{var r=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{method:'POST',headers:caseHdr({'content-type':'application/json'}),body:JSON.stringify(body)});
  var j=await r.json().catch(function(){return null;});
  if(r.status===400){spSay(x,box,'saved err','spBadNum');return;}
  if(!r.ok||!j||!j.specialists)throw new Error('x');st.specs=j.specialists;st.spOpen[x.specialist]=false;st.spMsg[x.specialist]=null;st.spVals[x.specialist]={};specTries=0;render();
 }catch(e){spSay(x,box,'saved err','spSendErr');}
}
// K-032: missing data is a normal engineering situation. The specialist explains what it sees now, what is missing and how
// to get it; the form opens only when the buyer has the data; the missing checks go to the plan and to the seller questions.
(function(){var X={
 ru:{spMsgNeed:'Пока мне не хватает нескольких данных для расчёта. Я добавил необходимые проверки в твой план осмотра. Если у тебя уже есть эти сведения, можешь ввести их сейчас.',spHave:'У меня есть данные для расчёта',spNow:'Что я думаю сейчас',spRisks:'На что обратить внимание',spMissing:'Каких данных не хватает',spHow:'Как это узнать',spAsk:'Спроси у продавца',spWho:'Кто может измерить',spReq:'обязательно',spFillReq:'Заполни поля со звёздочкой — без них честного расчёта не получится.',spBadNum:'Проверь числа: в полях должны быть только цифры (дробь — через точку или запятую).',spSendErr:'Не получилось отправить. Попробуй ещё раз.',spGroup:'Данные для расчётов специалистов',spItemGo:'Ввести данные для расчёта',spItem_moisture:'Замеры для расчёта сырости',spItem_energy:'Данные для расчёта теплопотерь',spItem_electrical:'Данные электрощита для расчёта нагрузки'},
 sr:{spMsgNeed:'Za sada mi nedostaje nekoliko podataka za proračun. Dodao sam potrebne provere u tvoj plan pregleda. Ako već imaš te podatke, možeš ih uneti sada.',spHave:'Imam podatke za proračun',spNow:'Šta sada mislim',spRisks:'Na šta obratiti pažnju',spMissing:'Koji podaci nedostaju',spHow:'Kako to saznati',spAsk:'Pitaj prodavca',spWho:'Ko može da izmeri',spReq:'obavezno',spFillReq:'Popuni polja sa zvezdicom — bez njih nema poštenog proračuna.',spBadNum:'Proveri brojeve: u poljima treba da budu samo cifre (decimale — tačkom ili zarezom).',spSendErr:'Slanje nije uspelo. Pokušaj ponovo.',spGroup:'Podaci za proračune stručnjaka',spItemGo:'Unesi podatke za proračun',spItem_moisture:'Merenja za proračun vlage',spItem_energy:'Podaci za proračun toplotnih gubitaka',spItem_electrical:'Podaci razvodne table za proračun opterećenja'},
 en:{spMsgNeed:'I am still missing a few numbers for the calculation. I have added the checks you need to your inspection plan. If you already have this information, you can enter it now.',spHave:'I have data for the calculation',spNow:'What I think for now',spRisks:'What to watch out for',spMissing:'What data is missing',spHow:'How to find out',spAsk:'Ask the seller',spWho:'Who can measure it',spReq:'required',spFillReq:'Fill in the fields with a star — without them there is no honest calculation.',spBadNum:'Check the numbers: the fields take digits only (decimals with a point or a comma).',spSendErr:'Could not send. Please try again.',spGroup:'Data for the specialists’ calculations',spItemGo:'Enter data for the calculation',spItem_moisture:'Measurements for the damp calculation',spItem_energy:'Data for the heat loss calculation',spItem_electrical:'Distribution board data for the load calculation'},
 he:{spMsgNeed:"עדיין חסרים לי כמה נתונים לחישוב. הוספתי את הבדיקות הנחוצות לתוכנית הבדיקה שלך. אם כבר יש לך את המידע הזה, אפשר להזין אותו עכשיו.",spHave:"יש לי נתונים לחישוב",spNow:"מה אני חושב כרגע",spRisks:"למה לשים לב",spMissing:"אילו נתונים חסרים",spHow:"איך לברר",spAsk:"שאלו את המוכר",spWho:"מי יכול למדוד",spReq:"חובה",spFillReq:"מלאו את השדות עם כוכבית — בלעדיהם אין חישוב הוגן.",spBadNum:"בדקו את המספרים: בשדות רק ספרות (שבר — בנקודה או בפסיק).",spSendErr:"השליחה נכשלה. נסו שוב.",spGroup:"נתונים לחישובי המומחים",spItemGo:"להזין נתונים לחישוב",spItem_moisture:"מדידות לחישוב הרטיבות",spItem_energy:"נתונים לחישוב איבוד החום",spItem_electrical:"נתוני לוח החשמל לחישוב העומס"}
};for(var l in X)for(var k in X[l])TC[l][k]=X[l][k];})();
st.spOpen=st.spOpen||{};st.spVals={};st.spMsg={};
function spSay(x,box,cls,key){st.spMsg[x.specialist]={c:cls,t:t(key)};box.className=cls;box.textContent=t(key);}
// «Кейс описывает…», «In this case…»: helper words of the agent, not the engineer's voice
function plainReason(s){s=String(s||'');var R=[[/^\s*(в данном случае|в этом случае|in this case|u ovom slučaju|במקרה הזה)\s*,\s*/i,''],[/^\s*в данном случае речь идёт о\s+/i,'Речь идёт о '],[/^\s*кейс описывает\s+/i,'Объявление описывает '],[/^\s*the case (describes|is about)\s+/i,'The listing $1 '],[/^\s*the case has\s+/i,'This is '],[/^\s*(в кейсе|в случае) (есть|описан[ао]?)\s+/i,'По материалам: '],[/^\s*slučaj opisuje\s+/i,'Oglas opisuje '],[/^\s*המקרה מתאר\s+/,'המודעה מתארת ']];R.forEach(function(r){s=s.replace(r[0],r[1]);});return s.charAt(0).toUpperCase()+s.slice(1);}
function specForm(x){
 if(!(x.fields||[]).length){if(!st.specLoadAt||Date.now()-st.specLoadAt>20000){st.specLoadAt=Date.now();loadSpecs().then(render);}return el('p',{class:'small muted',text:'…'});}
 var d=el('div',{class:'spform','data-spform':x.specialist});
 if(x.purpose)d.append(el('p',{class:'small','data-spec-purpose':'1',text:x.purpose}));
 var box=el('div',{role:'status','data-spec-msg':x.specialist}),ins={};var bm=st.spMsg[x.specialist];if(bm){box.className=bm.c;box.textContent=bm.t;}
 (x.fields||[]).forEach(function(f){
  var lab=el('label',{class:'small',text:f.label+(f.unit?' ('+f.unit+')':'')+(f.required?' *':'')});var inp;
  if(f.type==='select'){inp=el('select',{});inp.append(el('option',{value:'',text:'—'}));(f.options||[]).forEach(function(o){inp.append(el('option',{value:o,text:o}));});}
  else if(f.type==='text')inp=el('textarea',{rows:'2'});
  else{inp=el('input',{type:'text',inputmode:'decimal'});}
  if(f.required)inp.setAttribute('aria-required','true');
  var keep=st.spVals[x.specialist]||(st.spVals[x.specialist]={});if(keep[f.key]!==undefined)inp.value=keep[f.key];
  inp.addEventListener('input',function(){keep[f.key]=inp.value;});inp.addEventListener('change',function(){keep[f.key]=inp.value;});
  inp.style.width='100%';ins[f.key]=inp;lab.append(inp);d.append(lab);});
 d.append(el('p',{class:'small muted',text:'* '+t('spReq')}));
 var acts=el('div',{class:'flow-actions'});
 acts.append(el('button',{class:'primary',type:'button','data-spec-calc':x.specialist,text:t('spCalcBtn'),onclick:function(){
  var v={},miss=[],bad=false;(x.fields||[]).forEach(function(f){var val=String(ins[f.key].value).trim();if(val==='')return;if(f.type==='number'&&!isFinite(Number(val.replace(',','.'))))bad=true;v[f.key]=ins[f.key].value;});
  (x.fields||[]).forEach(function(f){if(f.required&&v[f.key]===undefined)miss.push(f.key);});
  if(bad){spSay(x,box,'saved err','spBadNum');return;}
  if(miss.length){spSay(x,box,'saved err','spFillReq');var first=ins[miss[0]];if(first)try{first.focus();}catch(e){}return;}
  sendSpec(x,{specialist:x.specialist,values:v},box);}}));
 if(x.example)acts.append(el('button',{class:'sec',type:'button','data-spec-example':x.specialist,text:t('spExample'),onclick:function(){sendSpec(x,{specialist:x.specialist,use_example:true},box);}}));
 d.append(acts);d.append(box);return d;
}
// the missing checks go to the plan (one item per specialist) and the seller questions (no duplicates), once per case
var specSyncing=false;
async function syncSpecNeeds(){
 if(specSyncing||!st.caseId||!st.sessionId||!st.data)return;
 var todo=(st.specs||[]).filter(function(x){return x.state==='done'&&x.view&&!x.view.keyResult;});if(!todo.length)return;
 specSyncing=true;var changed=false;
 try{
  for(var i=0;i<todo.length;i++){var x=todo[i],v=x.view,code='sp-'+x.specialist,key='yle.spsync.'+st.caseId+'.'+x.specialist;
   try{if(localStorage.getItem(key))continue;}catch(e){}
   if(!st.data.checklist.some(function(c){return c.code===code&&c.sessionId===st.sessionId;})){
    var g=[].concat(v.needs||[]).concat(v.checkOnSite||[]).slice(0,10).join(String.fromCharCode(10));
    try{var it=await api('POST','?action=item&session_id='+encodeURIComponent(st.sessionId),{code:code,section:'specialists',title:t('spItem_'+x.specialist),guidance:g.slice(0,2900)});st.data.checklist.push(it);changed=true;}catch(e){}
   }
   var seeded=false;try{seeded=!!localStorage.getItem('yle.seeded.'+st.caseId);}catch(e){}
   if(!seeded)continue; // the analysis questions come first (seedQuestions), then the specialists' ones without duplicates
   if(st.questions){var norm=function(q){return String(q).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();},have=st.questions.map(function(q){return norm(q.text);});
    var lang=(st.talk&&st.talk.lang)||(st.data.case&&st.data.case.lang)||srv();
    for(var j=0;j<Math.min(2,(v.sellerQuestions||[]).length);j++){var q=v.sellerQuestions[j],n=norm(q);
     if(have.some(function(h){return h===n||h.indexOf(n)>=0||n.indexOf(h)>=0;}))continue;
     try{var made=await qApi('POST','?case_id='+encodeURIComponent(st.caseId),{text:String(q).slice(0,1000),item_id:null,priority:'normal',lang:lang});st.questions.push(made);have.push(n);changed=true;}catch(e){}}}
   if(st.questions)try{localStorage.setItem(key,'1');}catch(e){}
  }
 }finally{specSyncing=false;}
 if(changed)render();
}
function flat(o,pre){var out=[];Object.keys(o||{}).forEach(function(k){var v=o[k];if(v&&typeof v==='object'&&!Array.isArray(v))out.push(flat(v,k+'.'));else out.push((pre||'')+k+': '+v);});return out.join(String.fromCharCode(10));}
function specBars(c){
 var lim=c.limit,mx=Math.max(c.before.value,c.after.value,lim?lim.value:0,1),box=el('div',{class:'spcmp','data-spec-compare':'1'},[el('div',{class:'small muted',text:c.label})]);
 function row(b,cls,over){var r=el('div',{class:'spbar'},[el('span',{class:'small',text:b.label}),el('div',{class:'spbarbg'},[el('div',{class:'spbarfg'+cls,style:'width:'+Math.max(3,Math.round(b.value/mx*100))+'%'})]),el('b',{class:over?'spover':'',text:(over?'! ':'')+String(Math.round(b.value*10)/10)+(c.unit?' '+c.unit:'')})]);return r;}
 var o1=!!lim&&c.before.value>lim.value,o2=!!lim&&c.after.value>lim.value;
 box.append(row(c.before,lim?(o1?'':' after'):'',o1),row(c.after,lim?(o2?'':' after'):' after',o2));
 if(lim){box.append(row(lim,' lim',false));if(o1||o2)box.append(el('div',{class:'small spover','data-spec-over':'1',text:'! '+t('spOver')}));}
 return box;
}
function specCard(x){
 var nm=t({energy:'spE',moisture:'spM',electrical:'spL'}[x.specialist]);
 var c=el('div',{class:'card flat','data-specialist':x.specialist,'data-state':x.state});
 var stKey=x.state==='failed'?'spStFail':((x.state==='queued'||x.state==='running')?'spStRun':((x.view&&x.view.keyResult)?'spStDone':'spStNeed'));
 // owner-approved specialist characters (public/characters, used unchanged); the main Little Engineer stays as it is
 c.append(el('div',{class:'sphead'},[el('img',{class:'spchar',src:'/characters/little-engineer-'+x.specialist+'.svg',alt:'','aria-hidden':'true',width:'200',height:'226','data-spec-char':x.specialist}),
  el('h3',{},[document.createTextNode(nm+' '),el('span',{class:'tag'+(stKey==='spStDone'?'':' unknown'),'data-spec-state':stKey,text:t(stKey)})])]));
 if(x.state==='queued'||x.state==='running'){c.append(el('p',{class:'spwait',text:(x.dataSource?t('spCalc'):t('spWait')+' …')}));return c;}
 if(x.state==='failed'){c.append(el('p',{class:'small muted',text:t('spFailed')}));return c;}
 var v=x.view||{};
 if(!v.keyResult){
  // K-032: no numbers yet — the engineer's view for now, the risks, what is missing and how to get it
  c.append(el('p',{class:'small muted',text:t('spWhy')+': '+plainReason(trText(x.reason||''))}));
  c.append(el('div',{class:'say'},[charEl('guide'),el('p',{class:'bubble','data-spec-say':x.specialist,text:t('spMsgNeed')})]));
  c.append(el('h4',{text:t('spNow')}));c.append(el('p',{'data-spec-now':'1',text:x.summary||v.explanation||''}));
  if(v.explanation&&x.summary)c.append(el('p',{class:'small',text:v.explanation}));
  var li=function(title,list,attr){if(!list||!list.length)return;var ul=el('ul',{class:'talk'});list.forEach(function(n){ul.append(el('li',{text:n}));});var b=el('div',{'data-spec-part':attr},[el('h4',{text:title}),ul]);c.append(b);};
  li(t('spRisks'),v.findings,'risks');
  li(t('spMissing'),v.needs,'missing');
  var how=el('details',{class:'spdet','data-spec-part':'how'},[el('summary',{text:t('spHow')})]);
  if(v.sellerQuestions&&v.sellerQuestions.length){how.append(el('b',{text:t('spAsk')}));var uq=el('ul',{class:'talk'});v.sellerQuestions.forEach(function(n){uq.append(el('li',{text:n}));});how.append(uq);}
  if(v.checkOnSite&&v.checkOnSite.length){how.append(el('b',{text:t('spCheck')}));var uc=el('ul',{class:'talk'});v.checkOnSite.forEach(function(n){uc.append(el('li',{text:n}));});how.append(uc);}
  if(v.professional){how.append(el('b',{text:t('spWho')}));how.append(el('p',{class:'small',text:v.professional}));}
  c.append(how);
  if(v.recommendation)c.append(el('p',{},[el('b',{text:t('spRec')+': '}),document.createTextNode(trText(v.recommendation))]));
  if(st.spOpen[x.specialist])c.append(specForm(x));
  else c.append(el('button',{class:'sec',type:'button','data-spec-have':x.specialist,style:'width:100%;margin-top:8px',text:t('spHave'),onclick:function(){st.spOpen[x.specialist]=true;render();var f=document.querySelector('[data-spform='+x.specialist+']');if(f)try{f.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){}}}));
  return c;
 }
 c.append(el('p',{class:'small muted',text:t('spWhy')+': '+plainReason(trText(x.reason||''))}));
 if(v.keyResult)c.append(el('div',{class:'spkey','data-spec-key':'1'},[el('div',{class:'small muted',text:v.keyResult.label}),el('div',{class:'spnum',text:v.keyResult.value+(v.keyResult.unit?' '+v.keyResult.unit:'')})]));
 if(v.comparison)c.append(specBars(v.comparison));
 c.append(el('p',{text:v.explanation||x.summary}));
 if(v.recommendation)c.append(el('p',{},[el('b',{text:t('spRec')+': '}),document.createTextNode(trText(v.recommendation))]));
 if(x.dataSource==='example')c.append(el('p',{class:'small muted',text:t('spFict')}));
 if(!v.keyResult&&v.needs&&v.needs.length){var ul=el('ul',{class:'talk'});v.needs.forEach(function(n){ul.append(el('li',{text:n}));});c.append(el('p',{class:'small',text:t('spNeeds')+':'}));c.append(ul);}
 if(v.keyResult&&v.inputsUsed&&v.inputsUsed.length){var d1=el('details',{class:'spdet'},[el('summary',{text:t('spInputs')})]);var u1=el('ul',{class:'talk'});v.inputsUsed.forEach(function(i){u1.append(el('li',{text:i.label+': '+i.value}));});d1.append(u1);c.append(d1);}
 if(v.calculations&&v.calculations.length){var d2=el('details',{class:'spdet','data-spec-formulas':'1'},[el('summary',{text:t('spFormula')})]);
  v.calculations.forEach(function(k){var b=el('div',{class:'small'},[el('b',{text:k.title}),el('div',{text:k.formula})]);if(k.assumptions&&k.assumptions.length)b.append(el('div',{class:'muted',text:k.assumptions.join('; ')}));b.append(el('pre',{class:'spjson',text:flat(k.result)}));d2.append(b);});c.append(d2);}
 if(v.checkOnSite&&v.checkOnSite.length){var d3=el('details',{class:'spdet'},[el('summary',{text:t('spCheck')})]);var u3=el('ul',{class:'talk'});v.checkOnSite.forEach(function(n){u3.append(el('li',{text:n}));});d3.append(u3);c.append(d3);}
 var ch=el('details',{class:'spform'},[el('summary',{text:t('spChange')})]);ch.append(specForm(x));c.append(ch);
 return c;
}
function pollSpecs(){
 var pend=(st.specs||[]).some(function(x){return x.state==='queued'||x.state==='running';});
 if(!pend||specTimer||specTries>80)return;
 specTimer=setTimeout(async function(){specTimer=null;specTries++;
  try{var r=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{headers:caseHdr()});
   if(r.ok){var j=await r.json();if(j&&j.specialists){st.specs=j.specialists;syncSpecNeeds();if(st.view==='talk')render();}}}catch(e){}
  if(st.view==='talk')pollSpecs();},5000);
}
function viewTalk(m){
 var k=st.talk;
 m.append(el('button',{class:'link back',type:'button','data-flow':'back-card',text:'‹ '+t('tkBack'),onclick:function(){st.view='card';st.flowMsg=null;render();window.scrollTo(0,0);}}));
 m.append(el('h2',{text:t('tkTitle')}));
 m.append(el('div',{class:'bubble','data-talk':'summary',text:k.summary}));
 function part(key,title,list){if(!list||!list.length)return;var c=el('div',{class:'card flat','data-talk':key},[el('h3',{text:title})]);var ul=el('ul',{class:'talk'});list.forEach(function(x){ul.append(el('li',{text:x}));});c.append(ul);m.append(c);}
 (st.specs||[]).forEach(function(x){m.append(specCard(x));});
 if(st.specs&&st.specs.length&&st.specs.every(function(x){return x.state==='failed';}))m.append(el('button',{class:'link',type:'button','data-flow':'spec-retry',text:t('spRetry'),onclick:async function(){
  try{var r=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{method:'POST',headers:caseHdr()});if(r.ok){var j=await r.json();st.specs=j.specialists||[];specTries=0;}}catch(e){}render();}}));
 pollSpecs();syncSpecNeeds();
 if((st.specs||[]).some(function(x){return x.state==='done';}))m.append(el('p',{class:'small muted',text:t('spNote')}));
 if(k.clarified)part('cleared',t('tkCleared'),k.cleared);
 part('liked',t('tkLiked'),(k.liked||[]).slice(0,3));
 part('doubts',t('tkIssues'),((k.doubts&&k.doubts.length?k.doubts:k.unknown)||[]).slice(0,5));
 m.append(el('p',{class:'small muted',text:t('tkNote')}));
 var acts=el('div',{class:'flow-actions'});
 if(!st.clarified)acts.append(el('button',{class:'sec',type:'button','data-flow':'clarify',text:t('tkClarify'),onclick:function(){st.view='clarify';st.flowMsg=null;render();window.scrollTo(0,0);}}));
 acts.append(el('button',{class:'primary',type:'button','data-flow':'go',text:t('tkGo'),onclick:goInspect}));
 m.append(acts);
 if(st.flowMsg)m.append(el('div',{class:'saved err',role:'alert','data-flow':'msg',text:st.flowMsg}));
}
function viewClarify(m){
 m.append(el('button',{class:'link back',type:'button','data-flow':'back-talk',text:'‹ '+t('clBack'),onclick:function(){st.view='talk';st.flowMsg=null;render();window.scrollTo(0,0);}}));
 m.append(el('h2',{text:t('clTitle')}));
 m.append(el('div',{class:'bubble',text:t('clNote')}));
 var ta=el('textarea',{dir:'auto','data-flow':'cl-text','aria-label':t('clTitle'),placeholder:t('clPlaceholder'),maxlength:'4000',oninput:function(){st.clText=ta.value;}});ta.value=st.clText||'';
 var fx=el('input',{type:'checkbox','data-m':'confirm',onchange:function(){st.fxOk=fx.checked;}});if(st.fxOk)fx.checked=true;
 m.append(el('div',{class:'card flat'},[ta,el('label',{class:'small check'},[fx,document.createTextNode(' '+t('cfText'))])]));
 m.append(el('button',{class:'primary',type:'button','data-flow':'cl-send',text:t('clSend'),onclick:function(){sendClarify(ta.value);}}));
 if(st.flowMsg)m.append(el('div',{class:'saved err',role:'alert','data-flow':'msg',text:st.flowMsg}));
}
// K-021 waiting: the original Claude poses take turns (reading the papers / pointing with the gauge); no fake progress.
function waitEl(){
 var a=charEl('thinking');a.classList.add('pa');var b=charEl('guide');b.classList.add('pb');
 return el('div',{class:'wait','data-m':'busy'},[el('div',{class:'wait-art','aria-hidden':'true'},[a,b,el('span',{class:'doc'}),el('span',{class:'gauge'},[el('i',{})])]),el('p',{class:'bubble',role:'status',text:st.busyText||'…'})]);
}
function viewStart(m){
 // v0.3 01 §3-§4, 04 screen 4, Q1: the entry is "New research" from the user's own materials; no house/apartment choice.
 m.append(el('div',{class:'bubble',text:bubbleText()||(st.caseId?D.phrases.resume[0][st.lang]:D.phrases.start[0][st.lang])}));
 if(st.caseId&&st.token){m.append(el('div',{class:'card','data-start':'resume'},[el('h3',{text:t('mResumeTitle')}),
  el('button',{class:'sec',type:'button',style:'width:100%',text:t('resume'),onclick:async function(){st.busy=true;render();try{await load();say('resume');st.view=st.talk||!(st.overview&&st.overview.identity)?'elements':'card';}catch(e){alert(notReady(e)?t('langNotReady'):t('loadErr'));}st.busy=false;render();}}),
  el('button',{class:'link',type:'button',text:t('reset'),onclick:function(){st.caseId=null;st.token=null;st.sessionId=null;st.data=null;st.overview=null;persist();render();}})]));}
 st.addTo=null;viewResearch(m);
 // K-020: sign-in stays optional for regular users (their accounts and portfolios); guests continue without it.
 if(st.acct==='out')m.append(el('button',{class:'link',type:'button','data-start':'signin',text:t('lnSignIn'),onclick:function(){st.view='signin';st.otp=null;st.acctMsg=null;render();window.scrollTo(0,0);}}));
}
function viewOverview(m){
 var o=st.overview;
 m.append(el('h2',{text:t('ovTitle')}));
 m.append(el('div',{class:'notice',role:'note',text:t('ovNote')}));
 if(D.accountsUi)m.append(analysisCard(o)); // K-021: no model names, ids or statuses in the open demo
 var idc=el('div',{class:'card','data-ov':'identity'},[el('h3',{text:o.identity.title}),el('span',{class:'tag'+(o.identity.status==='unknown'?' unknown':''),'data-k':o.identity.status,text:t('ov_'+o.identity.status)})]);
 if(o.identity.subtype)idc.append(el('p',{class:'small',text:o.identity.subtype}));
 m.append(idc);
 function section(key,list,render1){
  if(!list||!list.length)return;
  var c=el('div',{class:'card','data-ov':key},[el('h3',{text:t('ov_'+key)})]);
  list.forEach(function(x){c.append(render1(x));});
  m.append(c);
 }
 function stmt(s){
  var row=el('div',{class:'ovrow'},[el('span',{class:'tag'+(s.status==='unknown'?' unknown':''),'data-k':s.status,text:t('ov_'+s.status)}),document.createTextNode(' '+s.text)]);
  if(D.accountsUi&&s.citations&&s.citations.length)row.append(el('div',{class:'trmeta',text:t('ovSrc')+': '+s.citations.map(function(c){return c.sourceId;}).filter(function(v,i,a){return a.indexOf(v)===i;}).map(iso).join(', ')}));
  return row;
 }
 var focusRow=function(f){return el('div',{class:'ovrow'},[el('span',{class:'tag'+(f.status==='unknown'?' unknown':''),'data-k':f.status,text:t('ov_'+f.status)}),el('b',{text:' '+f.title}),el('div',{class:'small',text:f.why})]);};
 section('focus',o.focusAreas,focusRow);
 section('uncertain',o.uncertain,stmt);
 section('characteristics',o.characteristics,stmt);
 section('contradictions',o.contradictions,function(c){return el('div',{class:'ovrow'},[el('span',{class:'tag unknown','data-k':'unknown',text:t('ov_unknown')}),document.createTextNode(' '+c.text)]);});
 section('missing',o.missing,function(x){return el('div',{class:'ovrow',text:x.question});});
 section('next',o.nextActions,function(x){return el('div',{class:'ovrow',text:'• '+x});});
 section('unsupported',o.unsupportedInputs,function(u){return el('div',{class:'ovrow small',text:iso(u.sourceId)+': '+u.reason});});
 // K-017: AI reasoning, always labelled as inference or suggestion; never shown as an observed defect.
 var ai=o.ai||{};
 function finding(f){var row=el('div',{class:'ovrow'},[el('span',{class:'tag'+(f.status==='unconfirmed'?' unknown':''),'data-k':f.status,text:f.status==='unconfirmed'?t('ov_unconfirmed'):t('ov_inferred')}),el('b',{text:' '+(f.title||f.text)})]);
  if(f.why)row.append(el('div',{class:'small',text:f.why}));
  if(D.accountsUi&&f.citations&&f.citations.length)row.append(el('div',{class:'trmeta',text:t('ovSrc')+': '+f.citations.map(function(c){return iso(c.sourceId)+' «'+iso(c.quote)+'»';}).join('; ')}));
  return row;}
 section('ai_risks',ai.risks,finding);
 section('ai_questions',ai.sellerQuestions,finding);
 section('ai_directions',ai.directions,finding);
 if(st.data&&signedIn())m.append(el('button',{class:'link',type:'button','data-nav':'addmat',text:t('ovAddMat'),onclick:function(){openResearch(st.caseId);}}));
 if(st.data)m.append(el('button',{class:'primary',type:'button','data-nav':'inspect',text:t('ovInspect'),onclick:function(){st.view='elements';render();window.scrollTo(0,0);}}));
 m.append(el('footer',{text:o.disclaimer+(D.accountsUi?' · '+t('ovGen')+': '+iso(o.generator.provider):'')}));
}
function analysisCard(o){
 var a=o.analysis;
 var c=el('div',{class:'notice','data-ov':'analysis',role:'note'},[el('b',{text:o.generator.kind==='ai'?t('aiUsed')+(a&&a.model?' ('+iso(a.model)+')':''):t('aiRules')})]);
 if(a&&a.aiStatus&&a.aiStatus!=='used')c.append(el('div',{class:'small',text:t('ai_'+a.aiStatus)}));
 if(a&&a.masked){var parts=[];for(var k in a.masked)parts.push(t('mk_'+k)+': '+a.masked[k]);if(parts.length)c.append(el('div',{class:'small',text:t('aiMasked')+': '+parts.join(', ')}));}
 if(a&&a.notSent&&a.notSent.length)c.append(el('div',{class:'small',text:t('aiNotSent')+': '+a.notSent.map(function(x){return iso(x.sourceId);}).join(', ')}));
 // K-018: protection class per material and whether it went to the AI (only as a protected copy).
 if(a&&a.protection&&a.protection.length){
  var sent={};(a.sent||[]).forEach(function(x){sent[x.sourceId]=1;});
  var pl=el('div',{class:'small','data-ov':'protection'},[el('b',{text:t('prTitle')+': '})]);
  a.protection.forEach(function(p){pl.append(el('div',{'data-src':p.sourceId,'data-class':p.sourceClass,'data-ai':sent[p.sourceId]?'sent':'not_sent',text:iso(p.sourceId)+' — '+t('cls_'+p.sourceClass)+', '+(sent[p.sourceId]?t('prSent'):t('prNotSent'))}));});
  c.append(pl);
 }
 if(a&&a.kind==='ai'&&a.addressForAI)c.append(el('div',{class:'small','data-ov':'address-ai',text:a.addressForAI==='exact'?t('addrSent'):t('addrWithheld')}));
 return c;
}

// K-030: one button fills the inspection of the prepared FICTIONAL demo house. Only empty items are filled; the buyer's own
// entries are never overwritten. Photos are the demo house's own photos, attached to the matching items. Seller answers come
// from the prepared answers. The specialists get the example data and calculate for real (the server never repeats a done
// calculation). Shown only for the prepared example (isDemoCase()).
var DEMO_FILL=[
 ['site-drainage','attention',{ru:'После дождя у северной стены стоит лужа, отмостка с трещинами.',sr:'Posle kiše uz severni zid stoji bara, trotoar oko kuće je ispucao.',en:'After rain a puddle stands by the north wall; the paving around the house is cracked.',he:'אחרי גשם עומדת שלולית ליד הקיר הצפוני; המדרכה סביב הבית סדוקה.'}],
 ['site-plot','attention',{ru:'Куска забора справа нет, межевые знаки не нашли.',sr:'Deo ograde desno nedostaje, međne oznake nismo našli.',en:'A piece of the fence on the right is missing; no boundary markers found.',he:'חסר קטע גדר מימין; לא נמצאו סימוני גבול.'}],
 ['found-cracks','ok',{ru:'Видимых трещин в цоколе нет.',sr:'Vidljivih pukotina na sokli nema.',en:'No visible cracks in the plinth.',he:'אין סדקים נראים בבסיס הקיר.'}],
 ['found-damp','attention',{ru:'Белый налёт и сырые пятна внизу стен подвала.',sr:'Beli nalet i vlažne mrlje pri dnu zidova podruma.',en:'White deposits and damp patches at the bottom of the basement walls.',he:'משקעים לבנים וכתמי רטיבות בתחתית קירות המרתף.'},'sample-demo-photo-4'],
 ['walls-facade','attention',{ru:'Штукатурка отслаивается у входа и под окнами.',sr:'Malter se ljušti kod ulaza i ispod prozora.',en:'Plaster is peeling by the entrance and under the windows.',he:'הטיח מתקלף ליד הכניסה ומתחת לחלונות.'},'sample-demo-photo-2'],
 ['roof-cover','ok',{ru:'С земли черепица лежит ровно.',sr:'Sa zemlje crep izgleda ravno.',en:'From the ground the roof tiles look even.',he:'מהקרקע הרעפים נראים ישרים.'},'sample-demo-photo-1'],
 ['roof-drain','attention',{ru:'Водосточная труба на углу оторвана снизу.',sr:'Oluk na uglu je odvaljen pri dnu.',en:'The downpipe at the corner is detached at the bottom.',he:'מרזב הניקוז בפינה מנותק בחלקו התחתון.'}],
 ['attic','attention',{ru:'Утеплитель тонкий, около 5 см; на досках тёмные пятна от протечек.',sr:'Izolacija je tanka, oko 5 cm; na daskama tamne mrlje od curenja.',en:'The insulation is thin, about 5 cm; dark leak stains on the boards.',he:'הבידוד דק, כ־5 ס״מ; כתמים כהים מנזילות על הקרשים.'},'sample-demo-photo-3'],
 ['house-basement','attention',{ru:'Затхлый запах, на лестнице в подвал сырое пятно и открытые провода.',sr:'Ustajao miris, na stepeništu za podrum vlažna mrlja i goli kablovi.',en:'Musty smell; a damp patch and exposed wires on the basement stairs.',he:'ריח עבש; כתם רטיבות וחוטים חשופים במדרגות למרתף.'},'sample-demo-photo-5'],
 ['walls-cracks','ok',{ru:'Трещин в стенах не видно.',sr:'Pukotine u zidovima se ne vide.',en:'No cracks seen in the walls.',he:'לא נראים סדקים בקירות.'}],
 ['win-doors','attention',{ru:'Внизу пластиковые окна в порядке; наверху старые деревянные, дует.',sr:'Dole su PVC prozori u redu; gore stari drveni, duva.',en:'Plastic windows downstairs are fine; the old wooden ones upstairs are draughty.',he:'החלונות מפלסטיק למטה תקינים; חלונות העץ הישנים למעלה מכניסים רוח.'},'sample-demo-photo-8'],
 ['stairs','ok',{ru:'Лестница крепкая, ступени не шатаются.',sr:'Stepenice su čvrste, stepenici se ne klimaju.',en:'The staircase is solid; the steps do not wobble.',he:'המדרגות יציבות; השלבים לא מתנדנדים.'}],
 ['slab','ok',{ru:'Прогибов перекрытия не заметно.',sr:'Ugibanja međuspratne konstrukcije se ne vide.',en:'No sagging of the floor slab noticed.',he:'לא נראית שקיעה של התקרה בין הקומות.'}],
 ['interior-moisture','attention',{ru:'В углу спальни наверху тёмное пятно на потолке.',sr:'U uglu spavaće sobe gore tamna mrlja na plafonu.',en:'A dark patch on the ceiling in the corner of the upstairs bedroom.',he:'כתם כהה בתקרה בפינת חדר השינה למעלה.'}],
 ['rooms-walk','ok',{ru:'Обошли все комнаты, ремонт свежий.',sr:'Obišli smo sve sobe, renoviranje je novo.',en:'Walked through all rooms; the decoration is recent.',he:'עברנו בכל החדרים; השיפוץ חדש.'}],
 ['heat-source','ok',{ru:'Газовый котёл Vaillant, бойлер рядом; со слов продавца котлу около 10 лет.',sr:'Gasni kotao Vaillant, bojler pored; po rečima prodavca kotao ima oko 10 godina.',en:'Vaillant gas boiler with a hot water cylinder; the seller says the boiler is about 10 years old.',he:'דוד גז Vaillant עם מיכל מים חמים; לפי המוכר הדוד בן כ־10 שנים.'},'sample-demo-photo-6'],
 ['heat-distribution','ok',{ru:'Радиаторы тёплые, подтёков нет.',sr:'Radijatori su topli, curenja nema.',en:'Radiators are warm; no leaks.',he:'הרדיאטורים חמים; אין נזילות.'}],
 ['heat-flue','not_applicable',{ru:'Дымоход котла посмотреть не удалось, нужен доступ на чердак к трубе.',sr:'Dimnjak kotla nije bilo moguće pogledati, potreban je pristup cevi na tavanu.',en:'Could not see the boiler flue; access to the pipe in the attic is needed.',he:'לא ניתן היה לראות את ארובת הדוד; צריך גישה לצינור בעליית הגג.'}],
 ['water-supply','ok',{ru:'Городской водопровод, напор хороший.',sr:'Gradski vodovod, pritisak je dobar.',en:'Mains water; good pressure.',he:'מים מהרשת העירונית; לחץ טוב.'}],
 ['water-leaks','ok',{ru:'Под раковинами сухо.',sr:'Ispod sudopera je suvo.',en:'Dry under the sinks.',he:'יבש מתחת לכיורים.'}],
 ['sewage-type','ok',{ru:'Септик на участке.',sr:'Septička jama na placu.',en:'A septic tank on the plot.',he:'בור ספיגה במגרש.'}],
 ['sewage-septic','attention',{ru:'Септик в 6 м от дома, когда чистили — продавец не помнит.',sr:'Septička jama je 6 m od kuće, prodavac se ne seća kada je čišćena.',en:'The septic tank is 6 m from the house; the seller does not remember when it was emptied.',he:'בור הספיגה במרחק 6 מ׳ מהבית; המוכר לא זוכר מתי רוקן.'}],
 ['sewage-use','ok',{ru:'Сливы уходят быстро, запаха нет.',sr:'Odvodi brzo odvode, mirisa nema.',en:'Drains empty quickly; no smell.',he:'הניקוזים מתרוקנים מהר; אין ריח.'}],
 ['elec-panel','attention',{ru:'Старый щит, автоматы без подписей, УЗО не видно.',sr:'Stara tabla, osigurači bez oznaka, FID sklopka se ne vidi.',en:'An old panel; breakers not labelled; no RCD visible.',he:'לוח ישן; המפסקים לא מסומנים; לא נראה מפסק פחת.'},'sample-demo-photo-7'],
 ['elec-sockets','ok',{ru:'Розетки целые, следов перегрева нет.',sr:'Utičnice su cele, tragova pregrevanja nema.',en:'Sockets intact; no signs of overheating.',he:'השקעים שלמים; אין סימני התחממות.'}],
 ['docs-area','attention',{ru:'В выписке 132 м², в объявлении 150 м²; пристройка около 18 м² не внесена.',sr:'U izvodu 132 m², u oglasu 150 m²; dogradnja od oko 18 m² nije upisana.',en:'The extract says 132 m², the listing 150 m²; an addition of about 18 m² is not registered.',he:'בנסח 132 מ״ר, במודעה 150 מ״ר; תוספת של כ־18 מ״ר לא רשומה.'}],
 ['docs-permits','attention',{ru:'Разрешения на пристройку продавец не показал.',sr:'Prodavac nije pokazao dozvolu za dogradnju.',en:'The seller did not show a permit for the addition.',he:'המוכר לא הציג היתר לתוספת.'}],
 ['docs-year','ok',{ru:'Год постройки 1989 совпадает с выпиской.',sr:'Godina izgradnje 1989 odgovara izvodu.',en:'Year built 1989 matches the extract.',he:'שנת הבנייה 1989 תואמת לנסח.'}]
];
var FILL_T={
 ru:{fillBtn:'Заполнить демонстрационный осмотр',fillNote:'Вымышленные данные примера, не настоящий осмотр.',fillSkip:'Уже заполненные вами пункты останутся как есть: {n}. Продолжить?',fillRun:'Заполняю осмотр примера…',fillPhotos:'Прикрепляю фото…',fillAns:'Записываю ответы продавца…',fillSpec:'Передаю данные специалистам, они считают…',fillDone:'Готово: заполнено пунктов {n}, фото {p}, ответов продавца {a}. Специалисты считают. Можно открыть отчёт.',fillToReport:'Открыть отчёт',fillTag:'(вымышленные данные примера)'},
 sr:{fillBtn:'Popuni demonstracioni pregled',fillNote:'Izmišljeni podaci primera, nije pravi pregled.',fillSkip:'Stavke koje ste već popunili ostaju kako jesu: {n}. Nastaviti?',fillRun:'Popunjavam pregled primera…',fillPhotos:'Prilažem slike…',fillAns:'Upisujem odgovore prodavca…',fillSpec:'Šaljem podatke stručnjacima, računaju…',fillDone:'Gotovo: popunjeno stavki {n}, slika {p}, odgovora prodavca {a}. Stručnjaci računaju. Možete da otvorite izveštaj.',fillToReport:'Otvori izveštaj',fillTag:'(izmišljeni podaci primera)'},
 en:{fillBtn:'Fill in the demo inspection',fillNote:'Fictional example data, not a real inspection.',fillSkip:'Items you have already filled stay as they are: {n}. Continue?',fillRun:'Filling in the example inspection…',fillPhotos:'Attaching photos…',fillAns:'Recording the seller’s answers…',fillSpec:'Passing the data to the specialists; they are calculating…',fillDone:'Done: {n} items, {p} photos and {a} seller answers filled in. The specialists are calculating. You can open the report.',fillToReport:'Open the report',fillTag:'(fictional example data)'},
 he:{fillBtn:"למלא את בדיקת ההדגמה",fillNote:"נתוני דוגמה בדויים, לא בדיקה אמיתית.",fillSkip:"פריטים שכבר מילאת יישארו כמו שהם: {n}. להמשיך?",fillRun:"ממלא את בדיקת הדוגמה…",fillPhotos:"מצרף תמונות…",fillAns:"רושם את תשובות המוכר…",fillSpec:"מעביר נתונים למומחים; הם מחשבים…",fillDone:"מוכן: מולאו {n} פריטים, {p} תמונות ו־{a} תשובות מוכר. המומחים מחשבים. אפשר לפתוח את הדוח.",fillToReport:"לפתוח את הדוח",fillTag:"(נתוני דוגמה בדויים)"}
};
for(var fl in FILL_T)for(var fk in FILL_T[fl])TC[fl][fk]=FILL_T[fl][fk];
st.fill={busy:false,msg:null,done:null};
async function fillDemo(){
 if(st.fill.busy)return;
 var all=items(),byCode={};all.forEach(function(i){byCode[i.code]=i;});
 var touched=all.filter(function(i){return i.status!=='not_checked'||(i.comment||'').trim();}).length;
 if(touched&&!confirm(t('fillSkip').replace('{n}',touched)))return;
 st.fill={busy:true,msg:t('fillRun'),done:null};render();
 var n=0,ph=0,an=0,tag=' '+t('fillTag');
 // 1. statuses and notes, empty items only
 for(var k=0;k<DEMO_FILL.length;k++){
  var row=DEMO_FILL[k],it=byCode[row[0]];
  if(!it||it.status!=='not_checked'||(it.comment||'').trim())continue;
  try{var u=await api('PATCH','?action=item&item_id='+it.id,{status:row[1],comment:(row[2][st.lang]||row[2].en)+tag});it.status=u.status;it.comment=u.comment;n++;}catch(e){}
 }
 // 2. the demo house's own photos on the matching items (an item that already has a photo gets none)
 st.fill.msg=t('fillPhotos');render();
 try{await loadMats();}catch(e){}
 for(var j=0;j<DEMO_FILL.length;j++){
  var r2=DEMO_FILL[j],it2=byCode[r2[0]];
  if(!r2[3]||!it2||hasMaterials(it2))continue;
  var mat=(st.mats||[]).filter(function(x){return x.sourceId===r2[3];})[0];if(!mat)continue;
  try{
   var g=await fetch('/api/materials?case_id='+encodeURIComponent(st.caseId)+'&action=original&material_id='+encodeURIComponent(mat.id),{headers:caseHdr()});if(!g.ok)continue;
   var blob=await g.blob();
   var up=await fetch('/api/evidence?item_id='+encodeURIComponent(it2.id),{method:'POST',headers:{'x-case-token':st.token||'','content-type':'image/jpeg','x-captured-at':new Date().toISOString()},body:blob});
   var ej=null;try{ej=await up.json();}catch(e){}
   if(up.ok&&ej){st.data.evidence=(st.data.evidence||[]).concat([ej]);blobUrls[ej.id]=URL.createObjectURL(blob);ph++;}
  }catch(e){}
 }
 // 3. the prepared seller answers for questions that have none
 st.fill.msg=t('fillAns');render();
 try{if(!st.questions)await loadQuestions();if(st.questions&&!st.questions.length)await seedQuestions();}catch(e){}
 var qs=(st.questions||[]).slice();
 for(var q=0;q<qs.length;q++){
  var qq=qs[q];if((qq.answers&&qq.answers.length)||qq.status==='no_answer')continue;
  try{var v=await qApi('POST','?id='+qq.id+'&action=answer',{text:demoAnswer(qq),lang:'sr',source:'typed',expected_version:qq.version});qReplace(v);an++;}catch(e){}
 }
 try{autoTranslateAll();}catch(e){}
 // 4. the specialists: the example data; a calculation already done on the same data is not repeated (server)
 st.fill.msg=t('fillSpec');render();
 try{
  var sr=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{headers:caseHdr()});var sj=sr.ok?await sr.json():null;
  var known=(sj&&sj.specialists)||[];
  if(!known.length){var s0=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{method:'POST',headers:caseHdr()});var s0j=s0.ok?await s0.json():null;known=(s0j&&s0j.specialists)||[];}
  for(var x=0;x<known.length;x++){
   var sp=known[x];if(sp.view&&sp.view.keyResult)continue;
   await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{method:'POST',headers:caseHdr({'content-type':'application/json'}),body:JSON.stringify({specialist:sp.specialist,use_example:true})});
  }
 }catch(e){}
 try{await load();}catch(e){}
 st.fill={busy:false,msg:null,done:{n:n,p:ph,a:an}};render(); // counts only: the text follows the screen language
}
function fillBox(){
 if(!isDemoCase())return null;
 var b=el('div',{class:'card flat','data-fill':'box'});
 if(st.fill.busy){b.append(el('div',{class:'saved',role:'status','data-fill':'busy',text:st.fill.msg||'…'}));return b;}
 if(st.fill.done){b.append(el('div',{class:'saved',role:'status','data-fill':'done',text:t('fillDone').replace('{n}',st.fill.done.n).replace('{p}',st.fill.done.p).replace('{a}',st.fill.done.a)}),el('button',{class:'primary',type:'button','data-fill':'report',text:t('fillToReport'),onclick:function(){st.view='report';render();window.scrollTo(0,0);}}));return b;}
 b.append(el('button',{class:'primary',type:'button','data-fill':'run',text:t('fillBtn'),onclick:fillDemo}),el('p',{class:'small muted',text:t('fillNote')})); // K-034: the main action of the demo inspection, right under the progress
 return b;
}

// K-032: two devices, one property. When the tab comes back (or every 15 s while it is visible), the page reads the property
// again and shows what the other device saved: photos, notes, statuses, answers. It never replaces what is being typed or
// uploaded here: while a field has focus, a photo is waiting or a save is running, the refresh waits for the next turn.
var SYNC_VIEWS=['elements','element','questions','free','report','prep','talk','card','overview'];
function caseSig(){
 var d=st.data;if(!d)return '';
 var ev=(d.evidence||[]).filter(function(e){return e.status!=='deleted';}).map(function(e){return e.id;}).sort().join(',');
 var it=(d.checklist||[]).map(function(i){return i.id+':'+i.status+':'+(i.comment||'').length+':'+(i.comment||'').slice(-12);}).sort().join('|');
 var qs=(st.questions||[]).map(function(q){return q.id+':'+q.status+':'+((q.answers||[]).length)+':'+((q.translations||[]).length);}).sort().join('|');
 return ev+'#'+it+'#'+qs+'#'+((d.events||[]).length);
}
function syncBlocked(){
 if(!st.data||!st.caseId||(!st.token&&!signedIn()))return true;
 if(document.hidden||st.busy||st.pending||st.saveState==='saving'||(st.free&&st.free.busy)||(st.fill&&st.fill.busy))return true;
 if(SYNC_VIEWS.indexOf(st.view)<0)return true;
 var a=document.activeElement;if(a&&(a.tagName==='TEXTAREA'||(a.tagName==='INPUT'&&a.type!=='radio'&&a.type!=='checkbox'&&a.type!=='button'))&&a.value)return true;
 return false;
}
var syncing=false,lastSync=0;
async function syncCase(force){
 if(syncing||syncBlocked())return;
 if(!force&&Date.now()-lastSync<4000)return;
 syncing=true;lastSync=Date.now();
 try{
  var before=caseSig();
  var data=await api('GET','?id='+encodeURIComponent(st.caseId));
  var qs=null;try{qs=await qApi('GET','?case_id='+encodeURIComponent(st.caseId));}catch(e){}
  if(syncBlocked()){syncing=false;return;} // something started while we were reading: try again later
  st.data=data;if(qs)st.questions=qs;
  var sess=data.sessions.filter(function(x){return x.status==='active';});if(sess.length)st.sessionId=sess[sess.length-1].id;
  talkFromData();
  if(caseSig()!==before){st.synced=true;render();}
 }catch(e){}
 syncing=false;
}
// the 15 s refresh runs only after this tab has been in the background once, or after the phone link was used: that is
// when another device may be working on the same property
var syncTimer=null;
function startSyncTimer(){if(!syncTimer)syncTimer=setInterval(function(){syncCase(false);},15000);}
document.addEventListener('visibilitychange',function(){if(document.hidden)startSyncTimer();else syncCase(true);});
window.addEventListener('focus',function(){syncCase(true);});
window.addEventListener('pageshow',function(e){if(e&&e.persisted)syncCase(true);});
function viewElements(m){
 if(signedIn())m.append(el('button',{class:'link',type:'button','data-nav':'portfolio',text:t('pfBack'),onclick:function(){st.view='portfolio';loadPortfolio().then(render);}}));
 m.append(el('div',{class:'bubble',text:bubbleText()}));
 m.append(progress());
 var fb=fillBox();if(fb)m.append(fb);
 if(st.talk)m.append(el('button',{class:'link back',type:'button','data-flow':'back-talk-insp',text:'‹ '+t('tkBackTalk'),onclick:function(){st.view='talk';render();window.scrollTo(0,0);}}));
 if(st.overview&&D.accountsUi)m.append(el('button',{class:'el',type:'button','data-nav':'overview',onclick:function(){st.view='overview';render();window.scrollTo(0,0);}},[el('span',{class:'dot done'}),el('b',{text:t('ovTitle')}),el('span',{class:'cnt',text:String((st.overview.focusAreas||[]).length)})]));
 var qn=st.questions?st.questions.length:0,qo=openCount();
 m.append(el('button',{class:'el',type:'button','data-nav':'questions',onclick:function(){st.view='questions';st.qMsg=null;render();window.scrollTo(0,0);}},[el('span',{class:'dot'+(qn&&!qo?' done':'')}),el('b',{text:t('questions')}),el('span',{class:'cnt',text:qn?(qo?qo+' '+t('qOpenWord'):String(qn)):''})]));
 m.append(el('button',{class:'el',type:'button','data-nav':'free',onclick:function(){st.view='free';render();window.scrollTo(0,0);}},[el('span',{class:'dot'+(freeItems().length?' done':'')}),el('b',{text:t('prFree')}),el('span',{class:'cnt',text:String(freeItems().length)})]));
 var chips=el('div',{class:'chips',role:'group','aria-label':t('filterLabel')},['all','critical','open','done'].map(function(f){return el('button',{type:'button','data-filter':f,'aria-pressed':String(st.filter===f),text:t('f_'+f),onclick:function(){st.filter=f;render();}});}));
 m.append(chips);
 elementKeys().forEach(function(k){
  var its=items().filter(function(i){return (i.element||'general')===k;});
  var d=its.filter(isDone).length,warn=its.some(function(i){return i.status==='attention';}),co=critOpenOf(its);
  if(st.filter==='critical'&&!co)return;if(st.filter==='open'&&d===its.length)return;if(st.filter==='done'&&d<its.length)return;
  m.append(el('button',{class:'el',type:'button','data-el':k,onclick:function(){st.element=k;st.view='element';render();window.scrollTo(0,0);}},[el('span',{class:'dot'+(warn?' warn':(d===its.length?' done':(its.some(function(i){return !isDone(i)&&hasMaterials(i);})?' mat':'')))}),co?critMark():null,el('b',{text:elLabel(k)}),el('span',{class:'cnt',text:d+'/'+its.length}),el('span',{class:'chev','aria-hidden':'true',text:'›'})]));
 });
 var rp=el('div',{class:'card','data-report':'1'},[el('h3',{text:t('rpFinTitle')}),el('p',{class:'small',text:t('rpFinNote')})]);
 rp.append(el('button',{class:'primary',type:'button','data-report':'html',text:t('rpFinOpen'),onclick:function(){getReport('html','final');}}),
  el('button',{class:'sec',type:'button','data-report':'pdf',style:'margin-top:8px;width:100%',text:t('rpPdf'),onclick:function(){getReport('pdf','final');}}));
 if(st.rpMsg&&st.rpMsg.kind==='final')rp.append(el('div',{class:'saved'+(st.rpMsg.err?' err':''),role:st.rpMsg.err?'alert':'status',text:t(st.rpMsg.key)}));
 m.append(rp);
 m.append(el('footer',{text:t('disc')}));
}
function viewElement(m){
 var toList=function(){return el('button',{class:'link back',type:'button','data-flow':'to-sections',text:'‹ '+t('secList'),onclick:function(){st.view='elements';render();window.scrollTo(0,0);}});};
 m.append(toList());
 m.append(el('h2',{text:elLabel(st.element)}));
 m.append(el('div',{class:'bubble',text:bubbleText()}));
 (function(){var fo=freeReview(),mine=((fo&&fo.observations)||[]).filter(function(o){return o.element===st.element;});
  if(!mine.length)return;
  var c=el('div',{class:'card flat','data-free-section':st.element},[el('h3',{text:t('frObsTitle')})]);var ul=el('ul',{class:'talk'});
  mine.forEach(function(o){var it=freeItems().filter(function(x){return x.id===o.itemId;})[0],note=it&&(it.comment||'').trim();ul.append(el('li',{text:o.observation+(note?' ('+note+')':'')+(o.concern?' — '+t('frConcern'):'')}));});
  c.append(ul);m.append(c);})();
 items().filter(function(i){return (i.element||'general')===st.element;}).forEach(function(it){
  var fl=st.flash&&st.flash.id===it.id?st.flash:null;
  var saved=el('div',{class:'saved'+(fl&&fl.err?' err':''),'aria-live':'polite',text:fl?fl.text:''});
  var card=el('div',{class:'card','data-card-item':it.id});
  if(critCodes()[it.code])card.append(el('span',{class:'tag hi','data-k':'critical',text:t('critical')}));
  card.append(el('span',{class:'tag'+(it.basis==='unknown'?' unknown':''),text:t(it.basis)}),el('span',{class:'tag','data-mat':'1',style:(it.status==='not_checked'&&hasMaterials(it))?'':'display:none',text:t('matMark')}),el('h3',{text:lt(it,'title')}),el('p',{class:'small',text:lt(it,'guidance')}));
  var spk=/^sp-(moisture|energy|electrical)$/.exec(it.code||'');if(spk){card.append(el('button',{class:'sec',type:'button','data-spec-go':spk[1],text:t('spItemGo'),onclick:function(){st.spOpen[spk[1]]=true;st.view='talk';render();var f=document.querySelector('[data-spform='+spk[1]+']');if(f)try{f.scrollIntoView({block:'start'});}catch(e){}}}));}
  var row=el('fieldset',{class:'st'},[el('legend',{class:'sr',text:lt(it,'title')})]);
  ['ok','attention','not_applicable','not_checked'].forEach(function(s){
   var inp=el('input',{type:'radio',name:'st-'+it.id,value:s,'data-s':s});inp.checked=it.status===s;
   inp.addEventListener('change',async function(){if(!inp.checked)return;
    it.manualNC=(s==='not_checked');
    await save(it,{status:s},saved);say(s);
    var allDone=items().every(isDone);if(allDone)say('done');
    render();
   });
   row.append(el('label',{class:'tile','data-s':s},[inp,el('span',{text:t('st_'+s)})]));
  });
  var ta=el('textarea',{maxlength:'3000',placeholder:t('comment'),'aria-label':t('comment')});ta.value=it.comment||'';
  var tmr=null;var flush=async function(){clearTimeout(tmr);tmr=null;if(ta.value!==(it.comment||'')){var patch={comment:ta.value};if(it.status==='not_checked'&&manualNC(it))patch.status='not_checked';await save(it,patch,saved);syncStatus(it);say('comment');var b=document.querySelector('.bubble');if(b)b.textContent=bubbleText();}};
  ta.addEventListener('input',function(){clearTimeout(tmr);tmr=setTimeout(flush,600);});
  ta.addEventListener('blur',flush);
  card.append(row,ta,saved,photoBlock(it),el('button',{class:'link',type:'button','data-q':'link',text:t('qLink'),onclick:function(){st.qDraft.itemId=it.id;st.view='questions';st.qMsg=null;render();window.scrollTo(0,0);}}));m.append(card);
 });
 m.append(toList());
}
// Little Engineer character, 6 poses: original artwork of the approved design package (docs/design/claude-v0.1/prototype/character.js).
var YLE=(function(){
var C = { ink: '#2b2f36', blue: '#2f5f93', hat: '#c2491a', skin: '#f1d3bd', marker: '#f2c14e', paper: '#fffdf8' };
  var sw = 'stroke="' + C.ink + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"';

  function arm(d) {
    return '<path d="' + d + '" fill="none" stroke="' + C.ink + '" stroke-width="13" stroke-linecap="round"/>' +
           '<path d="' + d + '" fill="none" stroke="' + C.blue + '" stroke-width="8" stroke-linecap="round"/>';
  }
  function hand(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 8) + '" fill="' + C.skin + '" ' + sw + '/>'; }

  var body = '<path d="M66 226V172Q66 146 100 146Q134 146 134 172V226Z" fill="' + C.blue + '" ' + sw + '/>' +
               '<path d="M67 198H133" stroke="' + C.marker + '" stroke-width="7"/>';
  var head = '<circle cx="100" cy="108" r="33" fill="' + C.skin + '" ' + sw + '/>' +
               '<path d="M63 82C63 44 137 44 137 82Z" fill="' + C.hat + '" ' + sw + '/>' +
               '<rect x="52" y="78" width="96" height="10" rx="5" fill="' + C.hat + '" ' + sw + '/>' +
               '<path d="M100 54V78" ' + sw + '/>' +
               '<circle cx="87" cy="108" r="9" fill="#fff" fill-opacity=".4" ' + sw + '/>' +
               '<circle cx="113" cy="108" r="9" fill="#fff" fill-opacity=".4" ' + sw + '/>' +
               '<path d="M96 108H104" ' + sw + '/>';
  var faces = {
    normal: '<circle cx="87" cy="109" r="2.6" fill="' + C.ink + '"/><circle cx="113" cy="109" r="2.6" fill="' + C.ink + '"/>' +
            '<path d="M91 124Q100 130 109 124" fill="none" ' + sw + '/>',
    up: '<circle cx="89" cy="105" r="2.6" fill="' + C.ink + '"/><circle cx="115" cy="105" r="2.6" fill="' + C.ink + '"/>' +
        '<path d="M94 125H106" fill="none" ' + sw + '/>',
    concern: '<circle cx="87" cy="110" r="2.6" fill="' + C.ink + '"/><circle cx="113" cy="110" r="2.6" fill="' + C.ink + '"/>' +
             '<path d="M78 94L92 97M122 94L108 97" fill="none" ' + sw + '/>' +
             '<circle cx="100" cy="126" r="3.6" fill="none" ' + sw + '/>',
    happy: '<path d="M82 109Q87 104 92 109M108 109Q113 104 118 109" fill="none" ' + sw + '/>' +
           '<path d="M89 121Q100 132 111 121" fill="none" ' + sw + '/>'
  };
  var clipboard = function(mark){
    let s = '<rect x="110" y="178" width="38" height="48" rx="3" fill="' + C.paper + '" ' + sw + '/>' +
            '<rect x="121" y="173" width="16" height="8" rx="2" fill="' + C.ink + '"/>';
    if (mark === 'check') s += '<path d="M118 202L126 210L141 192" fill="none" stroke="' + C.blue + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
    else if (mark === 'blank') s += '';
    else s += '<path d="M117 194H141M117 204H137M117 214H141" stroke="' + C.ink + '" stroke-width="1.6"/>';
    return s;
  };
  var clipArm = arm('M128 160Q152 172 146 194') + hand(145, 197, 7);

  var poses = {
    greet: function(){ return body + arm('M74 160Q50 150 46 124') + hand(45, 117, 8.5) + head + faces.normal + clipboard() + clipArm; },
    guide: function(){ return body + clipboard() + clipArm + arm('M126 158Q160 150 182 140') + hand(186, 138, 8) + head + faces.normal; },
    thinking: function(){
      return body + clipboard() + clipArm + arm('M74 162Q66 146 88 136') + hand(92, 134, 7.5) + head + faces.up +
        '<circle cx="152" cy="64" r="5" fill="' + C.blue + '"/><circle cx="166" cy="48" r="7" fill="' + C.blue + '"/><circle cx="184" cy="28" r="9" fill="' + C.blue + '"/>';
    },
    caution: function(){
      return body + clipboard() + clipArm + arm('M74 160Q52 150 50 130') +
        '<rect x="38" y="112" width="24" height="26" rx="10" fill="' + C.skin + '" ' + sw + '/>' + head + faces.concern +
        '<path d="M168 40L190 78H146Z" fill="' + C.hat + '" ' + sw + '/><path d="M168 54V64M168 70V71" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>';
    },
    done: function(){
      return body + clipboard('check') + clipArm + arm('M74 160Q52 152 50 132') + hand(50, 126, 8.5) +
        '<path d="M50 118V108" stroke="' + C.ink + '" stroke-width="6" stroke-linecap="round"/><path d="M50 118V108" stroke="' + C.skin + '" stroke-width="2.5" stroke-linecap="round"/>' +
        head + faces.happy;
    },
    empty: function(){
      return body + clipboard('blank') + clipArm + arm('M74 162Q52 160 40 150') + hand(38, 148, 7.5) +
        '<circle cx="28" cy="128" r="15" fill="#fff" fill-opacity=".5" ' + sw + '/><path d="M36 140L40 146" ' + sw + '/>' + head + faces.normal;
    }
  };

  
return function(pose,label){var pp=poses[pose]||poses.greet;var aria=label?'role="img" aria-label="'+label+'"':'aria-hidden="true" focusable="false"';
 return '<svg class="char" '+aria+' viewBox="0 0 200 226" xmlns="http://www.w3.org/2000/svg">'+pp()+'</svg>';};
})();
function charEl(pose,label){var w=document.createElement('span');w.innerHTML=YLE(pose,label);return w.firstChild;}
function poseFor(){
 if(st.busy)return 'thinking';
 if(!st.started)return 'greet';
 if(st.view==='card')return 'guide';
 if(st.view==='talk')return st.talk&&st.talk.doubts&&st.talk.doubts.length?'caution':'done';
 if(st.view==='clarify')return 'thinking';
 var v=st.view;
 if(v==='report')return 'done';
 if(v==='element')return 'thinking';
 if(v==='overview'&&st.overview&&((st.overview.ai&&st.overview.ai.risks&&st.overview.ai.risks.length)||(st.overview.contradictions||[]).length))return 'caution';
 if(v==='prep'||v==='free')return 'guide';
 if(v==='portfolio'||v==='elements'||v==='questions'||v==='research'||v==='account')return 'guide';
 return 'greet';
}
var TABICON={
 overview:'<path d="M5 4h11l3 3v13H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 10h8M8 14h8M8 18h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
 elements:'<circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4 4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
 questions:'<path d="M4 5h16v11H10l-5 4v-4H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 9.5a2 2 0 1 1 2.5 2c-.5.2-.5.6-.5 1M12 14.5v.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
 report:'<path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 13l2 2 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
 more:'<circle cx="6" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="18" cy="12" r="1.8" fill="currentColor"/>'
};
function tabs(){
 var list=[];
 if(st.overview&&D.accountsUi)list.push(['overview',t('tabOverview')]); // K-021: full analysis stays internal in the demo
 list.push(['elements',t('tabLook')],['questions',t('tabQuestions')],['report',t('tabReport')],['more',D.accountsUi?t('tabMore'):t('lnHome')]); // K-020 demo: no «properties» list, the last tab goes home
 var cur=(st.view==='element'||st.view==='free')?'elements':st.view;
 var nav=el('nav',{class:'tabs','aria-label':t('tabSections'),style:'--n:'+list.length});
 list.forEach(function(x){
  var b=el('button',{type:'button','data-tab':x[0],onclick:function(){
   if(x[0]==='more'){if(!D.accountsUi){goHome();return;}if(signedIn()){st.view='portfolio';loadPortfolio().then(render);}else{st.view='start';render();}return;}
   st.view=x[0];if(x[0]==='questions')st.qMsg=null;render();window.scrollTo(0,0);}});
  if(cur===x[0])b.setAttribute('aria-current','page');
  var ic=document.createElement('span');ic.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+TABICON[x[0]]+'</svg>';
  b.append(ic.firstChild,document.createTextNode(x[1]));nav.append(b);
 });
 return nav;
}
function sayWrap(m){
 m.querySelectorAll('.bubble').forEach(function(bu){if(!bu.textContent)bu.textContent=t(st.view==='element'?'tipItem':st.view==='questions'?'tipQuestions':'tipLook');if(bu.parentNode&&bu.parentNode.classList&&bu.parentNode.classList.contains('say'))return;var w=el('div',{class:'say'});bu.parentNode.insertBefore(w,bu);w.append(charEl(poseFor()),bu);});
}
function viewReport(m){
 m.append(el('div',{class:'bubble',text:t('rpSay')}));
 var msg=function(kind){return st.rpMsg&&st.rpMsg.kind===kind?el('div',{class:'saved'+(st.rpMsg.err?' err':''),role:'status','data-report':kind+'-msg',text:t(st.rpMsg.key)}):null;};
 // preliminary: written once from the analysis, read on screen; updated only when asked (and only when the data changed)
 var pc=el('div',{class:'card','data-report':'prelim'},[el('h3',{text:t('rpPreTitle')}),el('p',{class:'small',text:t('rpPreNote')})]);
 if(hasDraft()){
  pc.append(el('button',{class:'primary',type:'button','data-report':'prelim-open',text:t('rpPreOpen'),onclick:function(){getReport('html','prelim');}}));
  pc.append(el('button',{class:'sec',type:'button','data-report':'ai-draft',style:'margin-top:8px;width:100%',text:t('rpPreUpd'),onclick:aiDraft}));
 }else pc.append(el('button',{class:'primary',type:'button','data-report':'ai-draft',text:t('rpPreMake'),onclick:aiDraft}));
 if(st.aiMsg)pc.append(el('div',{class:'saved'+(st.aiMsg.err?' err':''),role:'status','data-report':'ai-msg',text:t(st.aiMsg.key)}));
 var m1=msg('prelim');if(m1)pc.append(m1);
 m.append(pc);
 // final: the results of the inspection, on screen and as PDF
 var fc=el('div',{class:'card','data-report':'final'},[el('h3',{text:t('rpFinTitle')}),el('p',{class:'small',text:t('rpFinNote')})]);
 fc.append(el('button',{class:'primary',type:'button','data-report':'final-open',text:t('rpFinOpen'),onclick:function(){getReport('html','final');}}),
  el('button',{class:'sec',type:'button','data-report':'pdf',style:'margin-top:8px;width:100%',text:t('rpPdf'),onclick:function(){getReport('pdf','final');}}));
 var m2=msg('final');if(m2)fc.append(m2);
 m.append(fc);
 m.append(el('p',{class:'small',text:t('disc')}));
}
// Serbian UI in Cyrillic: transliterated at render (content stays Latin). Brands, acronyms, e-mails, links and blocks in
// another language (lang attribute) are left as they are.
function cyrWord(w){var ac=/^([A-Z0-9]{2,}-)([a-zčćđšž]+)([^a-zčćđšž]*)$/.exec(w);if(ac)return ac[1]+toCyr(ac[2])+ac[3];if(/[@\/]|\.[a-z]/i.test(w)||/[A-Z].*[A-Z]/.test(w)||/^[a-z]*[A-Z]/.test(w)&&/[a-z][A-Z]/.test(w))return w;return toCyr(w);}
function cyrText(s){return s.replace(/\S+/g,cyrWord);}
function cyrUi(root){
 var skip=function(n){for(var e=n.nodeType===1?n:n.parentNode;e&&e!==root.parentNode;e=e.parentNode){if(e.getAttribute&&(e.getAttribute('translate')==='no'||(e.getAttribute('lang')&&e.getAttribute('lang')!=='sr')||e.getAttribute('dir')==='ltr'))return true;}return false;};
 var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),n,list=[];while((n=w.nextNode()))list.push(n);
 list.forEach(function(x){if(x.nodeValue.trim()&&!skip(x))x.nodeValue=cyrText(x.nodeValue);});
 root.querySelectorAll('[placeholder],[aria-label]').forEach(function(e){if(skip(e))return;['placeholder','aria-label'].forEach(function(a){var v=e.getAttribute(a);if(v)e.setAttribute(a,cyrText(v));});});
}
// First run only: character + one sentence + Skip intro (focused); auto-dismiss after 1.6 s; static under reduced motion.
function endSplash(){if(!st.splash)return;st.splash=false;try{localStorage.setItem('yle.splash','1');}catch(e){}var o=document.querySelector('.splash');if(o)o.remove();}
function splashEl(){var o=el('div',{class:'splash',role:'dialog','aria-modal':'true','aria-label':t('app')},[charEl('greet',t('app')),el('p',{class:'splash-t',translate:'no',text:t('app')}),el('p',{class:'hand',text:t('splashSay')})]);
 var b=el('button',{class:'sec',type:'button','data-splash':'skip',text:t('skipIntro'),onclick:endSplash});o.append(b);setTimeout(function(){try{b.focus();}catch(e){}},0);setTimeout(endSplash,1600);return o;}
function render(){
 var root=document.getElementById('app');root.textContent='';
 document.documentElement.lang=st.lang;document.documentElement.dir=rtl()?'rtl':'ltr';
 if(st.view==='show'&&st.data){root.append(showScreen());return;}
 root.append(header());
 var m=el('main',{});
 if(st.busy&&st.busyKind==='ai')m.append(waitEl());
 else if(st.busy){m.append(el('div',{class:'say'},[charEl('thinking'),el('p',{class:'bubble',role:'status','data-m':'busy',text:st.busyText||'…'})]));}
 else if(!st.started)viewLanding(m); // K-020: open welcome page first, every new visit
 else if(st.view==='card'&&st.data&&st.overview&&st.overview.identity)viewCard(m);
 else if(st.view==='talk'&&st.data&&st.talk)viewTalk(m);
 else if(st.view==='clarify'&&st.data&&!st.clarified)viewClarify(m);
 else if(st.view==='element'&&st.data)viewElement(m);
 else if(st.view==='overview'&&st.data&&st.overview)viewOverview(m);
 else if(st.view==='questions'&&st.data)viewQuestions(m);
 else if(st.view==='prep'&&st.data)viewPrep(m);
 else if(st.view==='free'&&st.data)viewFree(m);
 else if(st.view==='elements'&&st.data)viewElements(m);
 else if(st.view==='report'&&st.data)viewReport(m);
 else if(st.view==='portfolio'&&signedIn())viewPortfolio(m);
 else if(st.view==='research')viewResearch(m);
 else if(st.view==='account'&&signedIn())viewAccount(m);
 else if(st.view==='signin'&&st.acct==='out')viewSignIn(m);
 else viewStart(m);
 sayWrap(m);
 root.append(m);
 var vw=viewerEl();if(vw)root.append(vw);
 if(st.view==='card'&&st.overview&&st.lightbox!=null){var lb=lightboxEl();if(lb)root.append(lb);}
 if(st.splash&&!document.querySelector('.splash'))root.append(splashEl());
 var hasTabs=st.data&&['element','elements','questions','overview','report','free'].indexOf(st.view)>=0;
 if(hasTabs)root.append(tabs());
 document.body.classList.toggle('has-tabs',!!hasTabs);
 if(st.lang==='sr'&&st.uiScript==='cyr')cyrUi(root);
 if(st.lastView!==null&&st.lastView!==st.view){var h=m.querySelector('h1,h2');if(h){h.setAttribute('tabindex','-1');try{h.focus({preventScroll:true});}catch(e){}}}
 st.lastView=st.view;
}
// K-028: ?h=<code> on the phone: exchange the one-time code for the access of the same case; no new case, no new analysis.
async function claimHandoff(){
 var h=null;try{h=new URLSearchParams(location.search).get('h');}catch(e){}
 if(!h)return;
 try{history.replaceState(null,'',location.pathname);}catch(e){}
 st.busy=true;st.busyText='…';
 var okk=false;
 try{
  var r=await fetch('/api/case?action=handoff_claim',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:h})});
  var j=await r.json();
  if(!r.ok||!j||!j.caseId)throw new Error('expired');
  st.caseId=j.caseId;st.token=j.token;st.sessionId=null;if(applyLangCode(j.lang)){st.langCase=j.caseId;try{localStorage.setItem('yle.lang.'+j.caseId,langCode());}catch(e){}}
  startSession();await load();say('resume');
  st.view=st.talk?'prep':'card';okk=true;startSyncTimer();
 }catch(e){}
 st.busy=false;
 if(!okk){try{alert(t('prExpired'));}catch(e){}}
 render();
}
claimHandoff();
render();
initAccount();
})();`;

/** Jury release (v0.3 06 §9): MATERIALS_MODE=fictional_only — only fictional test materials until the privacy gate. */
// K-029 (owner decision 2026-11-26): the «fictional materials only» mode is switched off for good; MATERIALS_MODE is ignored.
export function fictionalOnly(_env: NodeJS.ProcessEnv = process.env): boolean {
  return false;
}

/** K-020 (owner decision): the contest version hides sign-in and the account UI. ACCOUNTS_UI=on shows them again. */
export function accountsUi(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.ACCOUNTS_UI ?? '').trim().toLowerCase() === 'on';
}

export function renderInspectionPage(opts: { fictionalOnly?: boolean; accountsUi?: boolean } = {}): string {
  const boot = safeJson({
    fictionalOnly: false, // K-029: the jury «fictional only» mode is off for good
    accountsUi: !!opts.accountsUi,
    termsVersion: TERMS_VERSION,
    demo: DEMO_PROFILE,
    elements: ELEMENTS,
    phrases: ENGINEER_PHRASES,
  });
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<meta name="robots" content="noindex"><title>Your Little Engineer</title><style>' + CSS + '</style></head><body>' +
    '<div id="app"></div><script type="application/json" id="boot">' + boot + '</script><script>' + SERBIAN_SCRIPT_JS + UI_JS + '</script></body></html>'
  );
}
