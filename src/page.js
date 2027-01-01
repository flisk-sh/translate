// The pages of translate.flisk.si: the home page and the result page. Server-rendered HTML, no framework, no build step.
// Everything that comes from the request (the text, the language codes) goes through esc() before it is printed.
import { ICON_SVG } from './icon.js';
import { SEARCH_LINK } from './opensearch.js';
import { LANGUAGES, POPULAR, langName } from './languages.js';
import { PHRASES } from './phrases.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const svg = (d, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// Two opposing arrows: the sign on the Translate button. The product icon is the delivered /icon.svg (src/icon.js).
const ARROWS = '<path d="M4 8h16M16 4l4 4-4 4"/><path d="M20 16H4M8 12l-4 4 4 4"/>';
export const ICON = {
  mic: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  translate: (s) => svg(ARROWS, s),
  swap: (s) => svg('<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>', s),
  copy: (s) => svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>', s),
  globe: (s) => svg('<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.7 3.9 5.9 3.9 9.5s-1.3 6.8-3.9 9.5c-2.6-2.7-3.9-5.9-3.9-9.5s1.3-6.8 3.9-9.5z"/>', s),
};

const FONTS = '<link rel="stylesheet" href="https://flisk.si/assets/fonts/flisk-sans.css?v=1">';
const BAR = '<script src="https://flisk.si/assets/bar.js" data-product="Translate" data-icon="translate" data-accent="#0d9488" data-text="Translate text into your language, right from the address bar." defer></script>';
const FOOTER = '<script src="https://flisk.si/assets/footer.js" defer></script>';

const CSS = `
*{box-sizing:border-box}html,body{margin:0}body{font:400 15px/1.5 'Flisk Sans',ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;color:#1f2328;background:#fff}
a{color:#0f766e;text-decoration:none}a:hover{text-decoration:underline}
.logo{font-weight:450;font-size:22px;letter-spacing:-.016em;color:#1f2328;display:inline-flex;align-items:center;gap:6px}.logo b{font-weight:inherit}.logo span{color:#0d9488}.logo:hover{text-decoration:none}
.home{display:flex;flex-direction:column;align-items:center;padding:56px 24px 28px}
.home .logo{font-size:44px;margin-bottom:12px}.home form{width:min(680px,100%)}
.home .lede{margin:0 0 24px;color:#4d5156;text-align:center}
header.top{padding:18px 24px 0}
/* The header row is one line at every width: the logo may shrink, the pill never does. The form is not in the header. */
header.top .bar{display:flex;flex-wrap:nowrap;align-items:center;gap:12px;min-width:0}
header.top .bar>.logo{flex:0 1 auto;min-width:0;overflow:hidden;white-space:nowrap}
.lang-pick{position:relative;flex:none;margin-left:auto}
main.res>form.tr{max-width:760px}
@media (max-width:420px){header.top .bar>.logo{font-size:18px}header.top .bar>.logo svg{width:28px;height:28px}}
.lang-pill{display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 14px;border:1px solid #dadce0;border-radius:999px;background:#f8f9fa;color:#3c4043;font:inherit;font-size:14px;font-weight:500;line-height:1;white-space:nowrap;cursor:pointer;list-style:none}
.lang-pill::-webkit-details-marker{display:none}.lang-pill svg{flex:none;stroke-width:1.5}
.lang-pill:hover,.lang-pick[open] .lang-pill{background:#f1f3f4;border-color:#9aa0a6}
.lang-pill:focus-visible,.lang-menu :is(a,button):focus-visible{outline:2px solid #0d9488;outline-offset:2px}
.lang-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:20;width:max-content;min-width:12rem;max-width:calc(100vw - 32px);max-height:min(70vh,520px);overflow:auto;padding:6px;border:1px solid #dadce0;border-radius:12px;background:#fff;box-shadow:0 6px 24px rgba(32,33,36,.16)}
.lang-menu ul{list-style:none;margin:0;padding:0}
.lang-menu :is(a,button){display:flex;align-items:center;justify-content:space-between;gap:16px;padding:7px 10px;border-radius:8px;color:#1f2328;white-space:nowrap}
.lang-menu button{width:100%;border:0;background:transparent;font:inherit;text-align:start;cursor:pointer}
.lang-menu :is(a,button):hover{background:#f1f3f4;text-decoration:none}
.lang-menu [aria-current="true"]{color:#0f766e;font-weight:600}.lang-menu [aria-current="true"]::after{content:"\\2713"}
form.tr .pick{display:flex;align-items:center;gap:8px;margin-bottom:10px}
form.tr select{flex:1;min-width:0;height:40px;border:1px solid #dfe1e5;border-radius:20px;padding:0 14px;font:inherit;background:#fff;color:inherit}
/* Select boxes: our own arrow with room beside it. Where the browser can style the open list, it looks like the page. */
form.tr select { appearance: none; -webkit-appearance: none; padding-right: 38px; background: linear-gradient(45deg, transparent 50%, #8a9099 50%) no-repeat right 19px center / 5px 5px, linear-gradient(135deg, #8a9099 50%, transparent 50%) no-repeat right 14px center / 5px 5px, #fff; text-overflow: ellipsis; cursor: pointer; }
form.tr select option { background-color: #fff; color: #1f2328; }
@supports (appearance: base-select) {
  form.tr select, form.tr select::picker(select) { appearance: base-select; }
  form.tr select { display: inline-flex; align-items: center; white-space: nowrap; }
  form.tr select::picker-icon { display: none; }
  form.tr select::picker(select) { max-height: min(360px, 60vh); overflow-y: auto; margin-block: 6px; padding: 6px; border: 1px solid #dadce0; border-radius: 12px; background: #fff; color: #1f2328; box-shadow: 0 10px 30px rgba(0, 0, 0, .25); }
  form.tr select option { min-height: 0; gap: 12px; padding: 8px 10px; border-radius: 8px; background-color: transparent; }
  form.tr select option:hover, form.tr select option:focus-visible { background-color: #f1f3f4; }
  form.tr select option::checkmark { order: 1; margin-left: auto; }
}
.ib{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;border:0;background:transparent;color:#5f6368;cursor:pointer;flex:none}
.ib:hover{background:#f1f3f4}
.ib[hidden]{display:none}.ib.mic[aria-pressed=true]{background:#0d9488;color:#fff}.tr .row .mic{margin-left:auto}
.ta{border:1px solid #dfe1e5;border-radius:18px;padding:12px 16px;background:#fff;box-shadow:0 1px 6px rgba(32,33,36,.08)}
.ta:focus-within{box-shadow:0 1px 8px rgba(32,33,36,.2);border-color:transparent}
.ta textarea{display:block;width:100%;min-height:110px;resize:vertical;border:0;outline:0;font:inherit;font-size:16px;background:transparent;color:inherit}
form.tr .row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px}
form.tr .hint{color:#5f6368;font-size:13px}
.go{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 20px;border:0;border-radius:20px;background:#0d9488;color:#fff;font:inherit;font-weight:600;cursor:pointer}.go:hover{background:#0f766e}
main.res{padding:20px 24px 60px;max-width:812px}
.out{border:1px solid #dadce0;border-radius:14px;padding:16px 18px;background:#fff}
.langs{color:#5f6368;font-size:13px;margin:0 0 8px}.langs b{color:#1f2328;font-weight:600}
.tx{margin:0;font-size:20px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}
.acts{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px;border:1px solid #dadce0;border-radius:17px;background:#fff;color:#3c4043;font:inherit;font-size:14px;cursor:pointer}.btn:hover{background:#f8f9fa;text-decoration:none}
.note{color:#9a6700;font-size:13px;margin:12px 0 0}
.to{margin:18px 0 0;font-size:14px;color:#4d5156}.to button{margin:0 10px 4px 0}
.lk{display:inline;padding:0;border:0;background:none;color:#0f766e;font:inherit;text-align:start;cursor:pointer}.lk:hover{text-decoration:underline}
:is(.lk,.ph):focus-visible{outline:2px solid #0d9488;outline-offset:2px}
.err{border:1px solid #f1c4c0;background:#fdf3f2;color:#8a1c14;border-radius:14px;padding:14px 18px}.err b{display:block}
.legal{color:#5f6368;font-size:13px;margin:22px 0 0}
.info{width:min(1040px,100%);margin:0 auto;padding:8px 24px 56px}
.info h2{font-size:20px;font-weight:450;letter-spacing:-.016em;margin:36px 0 4px}.info h3{font-size:13px;font-weight:600;color:#5f6368;text-transform:uppercase;letter-spacing:.04em;margin:18px 0 8px}
.info .sub{margin:0 0 4px;color:#4d5156;font-size:14px}
.grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.lg{display:flex;flex-direction:column;border:1px solid #dadce0;border-radius:12px;padding:8px 12px;color:#1f2328;min-height:54px;justify-content:center}
.lg:hover{background:#f8f9fa;text-decoration:none;border-color:#0d9488}
.lg .n{font-weight:600;overflow-wrap:anywhere}.lg .e{font-size:12px;color:#5f6368}
.lg[aria-current=true]{background:#0d9488;border-color:#0d9488;color:#fff}.lg[aria-current=true] .e{color:#d5f2ee}
.pb-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;margin-top:12px}
.pb-cat{border:1px solid #dadce0;border-radius:14px;padding:14px 16px}.pb-cat h3{margin:0 0 8px}
.pb-cat ul{list-style:none;margin:0;padding:0}.pb-cat li{margin:0}
.ph{display:block;width:100%;padding:5px 0;border:0;border-bottom:1px solid #f1f3f4;background:none;color:#0f766e;font:inherit;text-align:start;cursor:pointer}.ph:hover{text-decoration:underline}.ph:disabled{color:#1f2328;cursor:default;text-decoration:none}.pb-cat li:last-child .ph{border-bottom:0}
.pb .enhint{display:none;margin:8px 0 0;padding:8px 12px;border-radius:10px;background:#fff8e5;color:#7a5a00;font-size:14px}.pb[data-to=en] .enhint{display:block}
.how{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;margin-top:12px}
.how .card{border:1px solid #dadce0;border-radius:14px;padding:14px 16px}.how h3{margin:0 0 8px;text-transform:none;letter-spacing:0;font-size:16px;color:#1f2328}
.how p{margin:0 0 8px;font-size:14px;color:#3c4043}.how p:last-child{margin-bottom:0}
h1,h2{font-weight:450;letter-spacing:-.016em}
code,pre{font:13px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;background:#f1f3f4;border-radius:6px}code{padding:1px 5px;overflow-wrap:anywhere}
pre{padding:10px 12px;margin:0 0 8px;overflow-x:auto}pre code{padding:0;background:none;overflow-wrap:normal}
@media (max-width:700px){.home{padding:32px 16px 20px}.info{padding:4px 16px 40px}.home .logo{font-size:36px}header.top{padding:14px 16px 0}main.res{padding:16px 16px 60px}}
`;

const ANALYTICS = '<script defer data-domain="translate.flisk.si" src="https://flisk.sh/a.js"></script>';

const shell = (title, body, extraScript = '', canonical = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${canonical ? `<link rel="canonical" href="${canonical}">` : ''}<meta name="description" content="translate.flisk.si: translate text into your language from the address bar. Free, no sign-in, no tracking ads."><meta property="og:type" content="website"><meta property="og:title" content="Flisk Translate"><meta property="og:description" content="Translate text into your language from the address bar. Free, no sign-in."><meta property="og:url" content="https://translate.flisk.si/"><meta property="og:image" content="https://translate.flisk.si/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="icon" type="image/png" sizes="16x16" href="/icon-16.png">${SEARCH_LINK}${FONTS}${ANALYTICS}<style>${CSS}</style></head><body>${BAR}${body}${SCRIPT}${LANG_SCRIPT}${extraScript}${FOOTER}</body></html>`;

// Languages in the picker are alphabetical; the list in languages.js puts the common ones first.
const SORTED = [...LANGUAGES].sort((a, b) => a.name.localeCompare(b.name));
const options = (selected) => SORTED.map((l) => `<option value="${esc(l.code)}"${l.code === selected ? ' selected' : ''}>${esc(l.name)} (${esc(l.code)})</option>`).join('');

// The product icon, drawn in the page so the logo needs no request. Hidden from screen readers: the name is beside it.
const LOGO_MARK = ICON_SVG.replace('role="img" aria-label="Translate"', 'width="40" height="40" aria-hidden="true"');
const logo = `<a class="logo" href="/">${LOGO_MARK}<b>translate<span>.</span>flisk</b></a>`;

// The language pill in the header: a globe and the current target (EN, DE, ...; the native name for zh, ja, ko).
// It opens one row per language we serve, in its own name, English first. A row goes to the same page in that language:
// on the home, a link to the home page with that target (hrefFor); on a result, a button that sends the same text again.
// Anything that translates is a button, never a link: a crawler follows links, and phrases times languages has no end.
const CJK = new Set(['zh', 'ja', 'ko']);
const shortLabel = (code) => (CJK.has(code) ? LANGUAGES.find((l) => l.code === code).native : code.toUpperCase());
const langPicker = (to, hrefFor) => {
  const rows = LANGUAGES.map((language) => {
    const code = esc(language.code), name = esc(language.native);
    const current = language.code === to ? ' aria-current="true"' : '';
    // One hidden form (translation-target) holds the text for all of them.
    const option = hrefFor
      ? `<a href="${esc(hrefFor(language.code))}" hreflang="${code}" lang="${code}" data-short="${esc(shortLabel(language.code))}"${current}>${name}</a>`
      : `<button type="submit" form="translation-target" name="to" value="${code}" lang="${code}"${current}>${name}</button>`;
    return `<li>${option}</li>`;
  }).join('');
  return `<details class="lang-pick"><summary class="lang-pill" aria-label="Language">${ICON.globe(16)}<span class="lang-label" lang="${esc(to)}">${esc(shortLabel(to))}</span></summary>
<div class="lang-menu"><ul>${rows}</ul></div></details>`;
};

// `result` (translated text) and `detected` let the swap button turn the answer into the next input.
function form({ text, from, to, detected = '', hasResult = false, autofocus = false }) {
  return `<form class="tr" action="/" method="get" data-detected="${esc(detected)}"${hasResult ? ' data-has-result' : ''}>
<div class="pick"><select name="from" aria-label="Translate from"><option value=""${from ? '' : ' selected'}>Detect language</option>${options(from)}</select><button class="ib" type="button" data-swap title="Swap languages" aria-label="Swap languages">${ICON.swap(20)}</button><select name="to" id="to" aria-label="Translate into">${options(to)}</select></div>
<div class="ta"><textarea name="q" maxlength="2000" aria-label="Text to translate" placeholder="Type or paste text to translate"${autofocus ? ' autofocus' : ''}>${esc(text)}</textarea></div>
<div class="row"><span class="hint">Up to 2000 characters. Ctrl or Cmd + Enter translates.</span><button class="ib mic" type="button" data-voice-mic aria-label="Talk" hidden>${ICON.mic}</button><button class="go" type="submit">${ICON.translate(18)}Translate</button></div>
</form>`;
}

const SCRIPT = `<script src="/voice-mic.js" defer></script><script>(()=>{const f=document.querySelector('form.tr');if(!f)return;
const from=f.elements.from,to=f.elements.to,q=f.elements.q,out=document.getElementById('out');
f.querySelector('[data-swap]').addEventListener('click',()=>{const next=from.value||f.dataset.detected||(to.value==='en'?'uk':'en');from.value=to.value;to.value=next;if(out&&f.hasAttribute('data-has-result')){q.value=out.innerText;f.requestSubmit()}});
q.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();f.requestSubmit()}});
to.addEventListener('change',()=>{if(f.hasAttribute('data-has-result'))f.requestSubmit()});
// The microphone listens in the language that is translated from; with "Detect language", in the one found last, else English.
const mic=f.querySelector('[data-voice-mic]'),heard=()=>{mic.dataset.voiceLang=from.value||f.dataset.detected||'en'};
if(mic){mic.addEventListener('pointerdown',heard);mic.addEventListener('keydown',heard);heard()}
document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(out.innerText);const t=b.lastChild.textContent;b.lastChild.textContent='Copied';setTimeout(()=>{b.lastChild.textContent=t},1500)}catch(e){}}));
document.querySelectorAll('[data-focus]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();to.focus()}));
})()</script>`;

// Every page: the language pill closes on Escape (focus goes back to it) and on a click outside it.
const LANG_SCRIPT = `<script>(()=>{document.querySelectorAll('.lang-pick').forEach(d=>{const s=d.querySelector('summary');
d.addEventListener('keydown',e=>{if(e.key==='Escape'&&d.open){d.open=false;s.focus()}});
document.addEventListener('click',e=>{if(d.open&&!d.contains(e.target))d.open=false});
})})()</script>`;

// Home page only: picking a language (a grid link or the select) updates the selection, the phrase buttons, the
// language pill and the address in place. Without JavaScript the grid links are plain /?to=<code> links and do the same with a reload.
const HOME_SCRIPT = `<script>(()=>{const g=document.querySelector('[data-grid]'),pb=document.querySelector('[data-phrases]'),to=document.getElementById('to');if(!g||!to)return;
const pk=document.querySelector('.lang-pick');
const set=c=>{to.value=c;pb.dataset.to=c;
if(pk){const lab=pk.querySelector('.lang-label');pk.querySelectorAll('.lang-menu a').forEach(a=>{if(a.hreflang===c){lab.textContent=a.dataset.short;lab.lang=c;a.setAttribute('aria-current','true')}else a.removeAttribute('aria-current')})}
g.querySelectorAll('[data-lang]').forEach(a=>{if(a.dataset.lang===c)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});
pb.elements.to.value=c;pb.querySelectorAll('.ph').forEach(b=>{b.disabled=c==='en'});
try{history.replaceState(null,'','/?to='+c)}catch(e){}};
g.addEventListener('click',e=>{const a=e.target.closest('[data-lang]');if(a){e.preventDefault();set(a.dataset.lang)}});
to.addEventListener('change',()=>set(to.value));
})()</script>`;

const languageLink = (l, to) =>
  `<li><a class="lg" href="/?to=${esc(l.code)}" data-lang="${esc(l.code)}"${l.code === to ? ' aria-current="true"' : ''}><span class="n" lang="${esc(l.code)}" dir="auto">${esc(l.native)}</span><span class="e">${esc(l.name)}</span></a></li>`;

// Popular languages first, then every other one A to Z by English name. Each language is listed once.
const POPULAR_LANGS = POPULAR.map((c) => LANGUAGES.find((l) => l.code === c)).filter(Boolean);
const OTHER_LANGS = SORTED.filter((l) => !POPULAR.includes(l.code));

const languageGrid = (to) =>
  `<section aria-labelledby="h-langs"><h2 id="h-langs">Translate into</h2><p class="sub">Pick the language you want. It becomes the target of the box above and of the phrases below.</p>
<div data-grid><h3>Popular</h3><ul class="grid">${POPULAR_LANGS.map((l) => languageLink(l, to)).join('')}</ul>
<h3>All languages, A to Z</h3><ul class="grid">${OTHER_LANGS.map((l) => languageLink(l, to)).join('')}</ul></div></section>`;

// A phrase is a button that sends ?to=<target>&q=<phrase>. Into English it is disabled: the phrases are English already,
// so a click would only spend a model call to return the same words.
const phraseButton = (phrase, to) => `<button class="ph" type="submit" name="q" value="${esc(phrase)}"${to === 'en' ? ' disabled' : ''}>${esc(phrase)}</button>`;

const phrasebook = (to) =>
  `<section aria-labelledby="h-pb"><h2 id="h-pb">Phrasebook</h2><p class="sub">Everyday phrases. Click one to translate it into the language selected above. The answer is kept for 24 hours, so it loads fast the next time.</p>
<form class="pb" action="/" method="get" data-phrases data-to="${esc(to)}"><input type="hidden" name="to" value="${esc(to)}"><p class="enhint">The phrases are in English. Choose another language above to translate them.</p><div class="pb-list">${PHRASES.map((c) => `<div class="pb-cat"><h3 id="pb-${esc(c.id)}">${esc(c.title)}</h3><ul aria-labelledby="pb-${esc(c.id)}">${c.items.map((p) => `<li>${phraseButton(p, to)}</li>`).join('')}</ul></div>`).join('')}</div></form></section>`;

const howTo = (origin) => {
  const base = esc(origin);
  return `<section aria-labelledby="h-how"><h2 id="h-how">How to use it</h2><div class="how">
<div class="card"><h3>Translate from the address bar</h3>
<p>Add this site to your browser as a search engine: name <code>Flisk Translate</code>, shortcut <code>tr</code>, URL <code>${base}/?q=%s</code>. In Dia and other Chromium browsers it is under Settings, Search engine, Manage search engines. Firefox offers it from the address bar.</p>
<p>Then type <code>tr</code>, a space, and your text in the address bar. The browser sends only the text, so it is translated into your browser's first language, or English.</p></div>
<div class="card"><h3>Use the API</h3>
<p>Public JSON, no key, no cookies.</p>
<pre><code>curl '${base}/api/translate?q=Dober%20dan&amp;to=en'</code></pre>
<p>It answers <code>{"q":"Dober dan","from":"sl","to":"en","text":"Good day"}</code>. <a href="/api/languages">/api/languages</a> lists the codes.</p></div>
<div class="card"><h3>What happens to your text</h3>
<p>It goes to Workers AI (Cloudflare) in one call that detects the language and translates it. A finished translation is kept in the Cache API for 24 hours under a key made from a hash of the text and the languages, so the same text again costs no model call.</p>
<p>The site also counts how much of its daily free AI it has used, as one number. Nothing else is stored: no accounts, no cookies. A text sent as <code>?q=</code> is part of the address, so your browser keeps it in its history.</p></div>
</div></section>`;
};

// `to` is the code the page translates into: ?to=, else Accept-Language, else English. Rendering the home makes no model call.
export const homePage = ({ to, error = '', origin = 'https://translate.flisk.si' }) =>
  shell(
    'translate.flisk.si: translate text in the address bar',
    `<header class="top"><div class="bar">${langPicker(to, (c) => `/?to=${c}`)}</div></header><div class="home">${logo}<p class="lede">Translate text into ${LANGUAGES.length} languages. The source language is detected for you. No account.</p>${error ? `<p class="err" role="alert"><b>${esc(error)}</b></p>` : ''}${form({ text: '', from: '', to, autofocus: true })}</div>
<main class="info">${languageGrid(to)}${phrasebook(to)}${howTo(origin)}</main>`,
    HOME_SCRIPT,
    'https://translate.flisk.si/',
  );

// Languages offered as one-click targets under the result (the picker has all of them).
const QUICK = ['en', 'uk', 'ru', 'de', 'fr', 'es', 'it', 'pl'];

const targetButton = (to, label) => `<button class="lk" type="submit" form="translation-target" name="to" value="${esc(to)}">${esc(label)}</button>`;

export function resultPage({ text, from, to, translation = '', detected = '', truncated = false, error = '', canRetry = true }) {
  const src = from || detected;
  const srcLabel = src ? `${esc(langName(src) || src.toUpperCase())} (${esc(src)})` : 'unknown language';
  const kind = from ? 'From' : 'Detected';
  const quick = QUICK.filter((c) => c !== to).map((c) => targetButton(c, langName(c))).join('');
  const targetForm = `<form id="translation-target" action="/" method="get" hidden><input type="hidden" name="q" value="${esc(text)}">${from ? `<input type="hidden" name="from" value="${esc(from)}">` : ''}</form>`;
  const body = error
    ? `<div class="err" role="alert"><b>${esc(error)}</b>Your text is still in the box above.${canRetry ? ` ${targetButton(to, 'Try again')}.` : ''}</div>`
    : `<section class="out" aria-live="polite">
<p class="langs">${kind}: <b>${srcLabel}</b> &rarr; <b>${esc(langName(to))} (${esc(to)})</b></p>
<p class="tx" id="out" lang="${esc(to)}" dir="auto">${esc(translation)}</p>
<div class="acts"><button class="btn" type="button" data-copy>${ICON.copy(16)}<span>Copy</span></button><a class="btn" href="#to" data-focus>Change target language</a></div>
${truncated ? '<p class="note">Your text was longer than 2000 characters, so only the first 2000 were translated.</p>' : ''}
</section>
<p class="to">Translate into: ${quick}</p>`;
  return shell(
    `${text.replace(/\s+/g, ' ').slice(0, 60)}: translate`,
    `<header class="top"><div class="bar">${logo}${langPicker(to)}</div></header><main class="res">${form({ text, from, to, detected: src, hasResult: !error })}${targetForm}${body}<p class="legal">Machine translation can make mistakes. Check anything important.</p></main>`,
  );
}
