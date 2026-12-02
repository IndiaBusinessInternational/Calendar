// IBI Calendar v1.0 — the app. Month, year and festival views; day panchangam; my events; six languages;
// install, share, backup/restore, print and .ics export. Everything runs on the phone; no server, no cost.
import { buildYear, dayDetail, wall, DAY, GOWRI_GOOD, OFFICIAL_TN, RELIGIONS } from './engine.js?v=1.0';
import { LANGS, names, festName, markName, relName, t, KURAL, GOWRI_ORDER } from './i18n.js?v=1.0';

const VERSION = '1.0';
const MIN_Y = 1900, MAX_Y = 2125;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

// ── storage ──
const LS = {
  get(k, def) { try { const v = localStorage.getItem('ibical:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { if (v == null) localStorage.removeItem('ibical:' + k); else localStorage.setItem('ibical:' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  del(k) { try { localStorage.removeItem('ibical:' + k); } catch (e) { /* ignore */ } }
};

// ── places (for sunrise, Rahu Kalam, Gowri times) ──
const PLACES = [
  ['chennai', 'Chennai', 13.0827, 80.2707], ['nagercoil', 'Nagercoil', 8.1833, 77.4119], ['kanyakumari', 'Kanyakumari', 8.0883, 77.5385],
  ['madurai', 'Madurai', 9.9252, 78.1198], ['coimbatore', 'Coimbatore', 11.0168, 76.9558], ['trichy', 'Tiruchirappalli', 10.7905, 78.7047],
  ['salem', 'Salem', 11.6643, 78.146], ['tirunelveli', 'Tirunelveli', 8.7139, 77.7567], ['thoothukudi', 'Thoothukudi', 8.7642, 78.1348],
  ['vellore', 'Vellore', 12.9165, 79.1325], ['erode', 'Erode', 11.341, 77.7172], ['thanjavur', 'Thanjavur', 10.787, 79.1378],
  ['tiruppur', 'Tiruppur', 11.1085, 77.3411], ['kumbakonam', 'Kumbakonam', 10.9617, 79.3881], ['dindigul', 'Dindigul', 10.3673, 77.9803],
  ['kanchipuram', 'Kanchipuram', 12.8342, 79.7036], ['tiruvannamalai', 'Tiruvannamalai', 12.2253, 79.0747], ['rameswaram', 'Rameswaram', 9.2876, 79.3129],
  ['ooty', 'Ooty', 11.4102, 76.695], ['puducherry', 'Puducherry', 11.9416, 79.8083], ['trivandrum', 'Thiruvananthapuram', 8.5241, 76.9366],
  ['kochi', 'Kochi', 9.9312, 76.2673], ['thrissur', 'Thrissur', 10.5276, 76.2144], ['kozhikode', 'Kozhikode', 11.2588, 75.7804],
  ['bengaluru', 'Bengaluru', 12.9716, 77.5946], ['mysuru', 'Mysuru', 12.2958, 76.6394], ['mangaluru', 'Mangaluru', 12.9141, 74.856],
  ['hyderabad', 'Hyderabad', 17.385, 78.4867], ['tirupati', 'Tirupati', 13.6288, 79.4192], ['vijayawada', 'Vijayawada', 16.5062, 80.648],
  ['visakhapatnam', 'Visakhapatnam', 17.6868, 83.2185], ['mumbai', 'Mumbai', 19.076, 72.8777], ['pune', 'Pune', 18.5204, 73.8567],
  ['delhi', 'New Delhi', 28.6139, 77.209], ['kolkata', 'Kolkata', 22.5726, 88.3639], ['ahmedabad', 'Ahmedabad', 23.0225, 72.5714],
  ['jaipur', 'Jaipur', 26.9124, 75.7873], ['lucknow', 'Lucknow', 26.8467, 80.9462], ['varanasi', 'Varanasi', 25.3176, 82.9739],
  ['bhubaneswar', 'Bhubaneswar', 20.2961, 85.8245], ['patna', 'Patna', 25.5941, 85.1376], ['bhopal', 'Bhopal', 23.2599, 77.4126],
  ['nagpur', 'Nagpur', 21.1458, 79.0882], ['chandigarh', 'Chandigarh', 30.7333, 76.7794], ['guwahati', 'Guwahati', 26.1445, 91.7362]
];

// ── settings ──
const S = Object.assign({ lang: 'ta', place: 'chennai', custom: null, hol: 'TN', rel: RELIGIONS.slice() }, LS.get('settings', {}));
if (!Array.isArray(S.rel)) S.rel = RELIGIONS.slice();
S.rel = S.rel.filter((r) => RELIGIONS.includes(r));
const saveS = () => LS.set('settings', S);
const L = () => S.lang;
const T = (k) => t(k, L());
const locale = () => (LANGS.find((x) => x.code === L()) || LANGS[0]).locale;
function place() {
  if (S.place === 'here' && S.custom) return { lat: S.custom.lat, lon: S.custom.lon, tz: S.custom.tz || 'Asia/Kolkata', name: S.custom.name || T('myLocation') };
  const p = PLACES.find((x) => x[0] === S.place) || PLACES[0];
  return { lat: p[2], lon: p[3], tz: 'Asia/Kolkata', name: p[1] };
}

// ── names ──
const monthName = (m, style = 'long') => new Intl.DateTimeFormat(locale(), { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2000, m - 1, 1)));
const wkShort = () => names('weekShort', L());
const wkLong = () => names('weekLong', L());
const tamilMonth = (i) => names('tamilMonth', L())[i];
const tithiName = (k) => names('tithi', L())[k === 14 ? 14 : k === 29 ? 15 : k % 15];
const karanaName = (k6) => names('karana', L())[k6 === 0 ? 0 : k6 >= 57 ? k6 - 49 : ((k6 - 1) % 7) + 1];
const yearName = (i) => names('year', L())[i];
function fmtTime(ms, off) {
  if (ms == null) return '—';
  const w = wall(ms, off); const h12 = ((w.h + 11) % 12) + 1;
  return `${pad(h12)}:${pad(w.m)} ${w.h < 12 ? 'AM' : 'PM'}`;
}
function timeTill(ms, d) {
  if (ms == null) return '';
  const w = wall(ms, d.off), next = (w.y !== d.y || w.mo !== d.m || w.d !== d.d);
  const tm = fmtTime(ms, d.off) + (next ? ' (' + T('nextDay') + ')' : '');
  return L() === 'en' ? `${T('till')} ${tm}` : `${tm} ${T('till')}`;
}

// ── data access ──
const yearCache = {};
function Y(y) { return buildYear(y, place()); }
function rec(y, m, d) { const yd = Y(y); const i = yd.first + Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / DAY); return { yd, i, d: yd.days[i] }; }
const isHol = (f) => f.gov && f.gov.split(' ').includes(S.hol);
const shown = (f) => S.rel.includes(f.rel);
const srcText = (f) => T('src_' + (f.src || 'fixed'));
const relsOf = (list) => [...new Set(list.map((f) => f.rel))];
const events = () => LS.get('events', []);
function eventsOn(y, m, d) { return events().filter((e) => { const [ey, em, ed] = e.date.split('-').map(Number); return em === m && ed === d && (e.yearly ? ey <= y : ey === y); }); }

// ── state ──
const now = new Date();
const todayLocal = () => { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }; };
let view = 'month';
let cur = { y: Math.min(MAX_Y, Math.max(MIN_Y, now.getFullYear())), m: now.getMonth() + 1 };
let sel = todayLocal();
let festFilter = 'all', festQuery = '';

// ── month illustration: a calm landscape drawn in SVG, a palette per month (no photos, no copyright, works offline) ──
const PAL = [
  ['#fde68a', '#f59e0b', '#fff7d6', '#7c2d12', '#9a3412', '#c2410c'], ['#bae6fd', '#38bdf8', '#fffbeb', '#065f46', '#047857', '#10b981'],
  ['#fecdd3', '#fb7185', '#fff1f2', '#4c0519', '#881337', '#be123c'], ['#fef3c7', '#fbbf24', '#fffbeb', '#14532d', '#166534', '#22c55e'],
  ['#fed7aa', '#fb923c', '#fff7ed', '#7c2d12', '#b45309', '#d97706'], ['#c7d2fe', '#6366f1', '#eef2ff', '#1e1b4b', '#312e81', '#4f46e5'],
  ['#a5f3fc', '#06b6d4', '#ecfeff', '#164e63', '#155e75', '#0e7490'], ['#d9f99d', '#84cc16', '#f7fee7', '#1a2e05', '#365314', '#4d7c0f'],
  ['#fbcfe8', '#ec4899', '#fdf2f8', '#500724', '#831843', '#be185d'], ['#fde68a', '#f97316', '#fffbeb', '#431407', '#7c2d12', '#c2410c'],
  ['#ddd6fe', '#8b5cf6', '#f5f3ff', '#2e1065', '#4c1d95', '#6d28d9'], ['#bfdbfe', '#1d4ed8', '#eff6ff', '#0c1a3d', '#1e3a8a', '#1d4ed8']
];
function rand(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function scene(y, m) {
  const p = PAL[m - 1], r = rand(y * 13 + m * 7919), W = 720, H = 300;
  const ridge = (base, amp, n) => { let d = `M0 ${H} L0 ${base}`; const k = 6 + Math.floor(r() * 4); for (let i = 1; i <= k; i++) { const x = (W / k) * i; d += ` Q${x - W / k / 2} ${base - amp * (0.4 + r())} ${x} ${base - amp * r() * 0.6}`; } return d + ` L${W} ${H} Z`; };
  const sx = 120 + r() * 480, sy = 70 + r() * 50, night = m === 12 || m === 6;
  const palm = (x, h) => `<g fill="${p[3]}" opacity=".9"><path d="M${x} ${H} q4 -${h * 0.5} -2 -${h} l4 0 q4 ${h * 0.5} 2 ${h} z"/><path d="M${x} ${H - h} q-30 -6 -44 10 q24 -16 44 -10 q-26 -18 -40 -4 q22 -10 40 4 q10 -26 32 -24 q-20 4 -32 24 q28 -14 44 2 q-26 -6 -44 -2z"/></g>`;
  const birds = Array.from({ length: 3 }, () => { const bx = r() * W, by = 40 + r() * 60; return `<path d="M${bx} ${by} q6 -6 12 0 q6 -6 12 0" fill="none" stroke="${p[3]}" stroke-width="2" opacity=".6"/>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="">
<defs><linearGradient id="sk${m}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#0f172a' : p[0]}"/><stop offset="1" stop-color="${night ? p[5] : p[1]}"/></linearGradient>
<radialGradient id="sg${m}"><stop offset="0" stop-color="${p[2]}" stop-opacity=".95"/><stop offset="1" stop-color="${p[2]}" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#sk${m})"/>
<circle cx="${sx}" cy="${sy}" r="90" fill="url(#sg${m})"/><circle cx="${sx}" cy="${sy}" r="${night ? 22 : 30}" fill="${p[2]}"/>
${birds}
<path d="${ridge(190, 70)}" fill="${p[5]}" opacity=".55"/><path d="${ridge(225, 55)}" fill="${p[4]}" opacity=".8"/>
<rect y="250" width="${W}" height="50" fill="${p[1]}" opacity=".35"/><path d="${ridge(262, 22)}" fill="${p[3]}"/>
${palm(60 + r() * 60, 120 + r() * 40)}${palm(W - 80 - r() * 60, 100 + r() * 40)}</svg>`;
}

// ── header texts and toolbar ──
function paintStatic() {
  document.documentElement.lang = L();
  $('#langTopName').textContent = (LANGS.find((x) => x.code === L()) || LANGS[0]).name;
  $('#todayBtn').textContent = T('today');
  const segNames = { month: T('month'), year: T('year'), fest: T('festivals') };
  document.querySelectorAll('#viewSeg button').forEach((b) => { b.querySelector('span').textContent = segNames[b.dataset.view]; b.setAttribute('aria-selected', String(b.dataset.view === view)); });
  $('#prevBtn').setAttribute('aria-label', T('prev')); $('#nextBtn').setAttribute('aria-label', T('next'));
  $('#langTop').setAttribute('aria-label', T('language')); $('#menuTop').setAttribute('aria-label', T('menu'));
  $('#installBannerText').textContent = T('installHint'); $('#installBannerShort').textContent = T('installApp'); $('#installBannerBtn').textContent = T('install');
  $('#yearLbl').textContent = T('year');
  $('#foot').innerHTML = `IBI Calendar v${VERSION} · India Business International · ${esc(place().name)} · ${esc(T('method'))}`;
  paintInstall();
}
function fillYearSel() {
  const s = $('#yearSel');
  if (!s.options.length) { const f = document.createDocumentFragment(); for (let y = MIN_Y; y <= MAX_Y; y++) { const o = document.createElement('option'); o.value = y; o.textContent = y; f.appendChild(o); } s.appendChild(f); }
  s.value = String(cur.y);
}
function tick() {
  const n = new Date();
  const wd = wkLong()[n.getDay()];
  const h = n.getHours(), h12 = ((h + 11) % 12) + 1;
  $('#clock').textContent = `${pad(n.getDate())} ${monthName(n.getMonth() + 1, 'short')} ${n.getFullYear()}, ${wd}, ${pad(h12)}:${pad(n.getMinutes())}:${pad(n.getSeconds())} ${h < 12 ? 'AM' : 'PM'}`;
}

// ── month view ──
function monthSpan(y, m) {
  const first = rec(y, m, 1).d, lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate(), last = rec(y, m, lastDay).d;
  const tm = (d) => `${tamilMonth(d.tm)} ${d.td}`;
  let s = `${T('tamilMonths')}: ${tm(first)} – ${tm(last)}`;
  // Tamil year name, and where Chithirai 1 falls inside this month
  const yd = Y(y); let start = null;
  for (let dd = 1; dd <= lastDay; dd++) { const r = yd.days[yd.first + Math.round((Date.UTC(y, m - 1, dd) - Date.UTC(y, 0, 1)) / DAY)]; if (r.tm === 0 && r.td === 1) start = { dd, r }; }
  s += ` · ${yearName(first.ty)} ${T('yearName')}`;
  if (start) s += ` · ${yearName(start.r.ty)} ${T('yearStarts')} (${start.dd} ${monthName(m, 'short')})`;
  return s;
}
function cellHtml(y, m, d, other) {
  const r = rec(y, m, d).d, t0 = todayLocal();
  const hol = r.fest.some(isHol), cls = ['cell'];
  if (r.wd === 0) cls.push('sun'); if (hol) cls.push('hol'); if (other) cls.push('other');
  if (r.marks.has('muhurtham')) cls.push('muh');
  if (y === t0.y && m === t0.m && d === t0.d) cls.push('today');
  if (y === sel.y && m === sel.m && d === sel.d && !other) cls.push('sel');
  const ic = [];
  if (r.marks.has('amavasai')) ic.push('<span class="am" title="' + esc(markName('amavasai', L())) + '"></span>');
  if (r.marks.has('pournami')) ic.push('<span class="pm" title="' + esc(markName('pournami', L())) + '"></span>');
  if (r.marks.has('muhurtham')) ic.push('<span class="st" title="' + esc(markName('muhurtham', L())) + '">★</span>');
  if (eventsOn(y, m, d).length) ic.push('<span class="ev"></span>');
  const sf = r.fest.filter(shown), fest = sf.slice().sort((a, b) => isHol(b) - isHol(a))[0];
  const rbar = sf.length ? `<span class="rbar" aria-hidden="true">${relsOf(sf).slice(0, 4).map((x) => `<i class="r-${x}"></i>`).join('')}</span>` : '';
  const minor = !fest && ['pradosham', 'ekadasi', 'sankatahara', 'kiruthigai', 'shashti', 'shivaratri', 'vasthu'].find((k) => r.marks.has(k));
  const fn = fest ? `<span class="fn r-${fest.rel}">${esc(festName(fest.id, L()))}${sf.length > 1 ? ' +' + (sf.length - 1) : ''}</span>` : minor ? `<span class="fn nf">${esc(markName(minor, L()))}</span>` : '';
  const td = r.td === 1 ? `<span class="td m1">${esc(tamilMonth(r.tm))} 1</span>` : `<span class="td">${r.td}</span>`;
  const label = `${d} ${monthName(m)} ${y}, ${wkLong()[r.wd]}${sf.length ? ', ' + sf.map((f) => festName(f.id, L())).join(', ') : ''}`;
  return `<button type="button" class="${cls.join(' ')}" data-date="${iso(y, m, d)}" aria-label="${esc(label)}"><span class="dn">${d}</span>${td}<span class="ic">${ic.join('')}</span>${fn}${rbar}</button>`;
}
function renderMonth() {
  const { y, m } = cur, el = $('#viewMonth');
  const firstWd = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), nd = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let cells = '';
  // leading days of the previous month, then this month, then the next month to complete the last week
  const prev = new Date(Date.UTC(y, m - 1, 0)); const py = prev.getUTCFullYear(), pm = prev.getUTCMonth() + 1, pd = prev.getUTCDate();
  for (let i = firstWd - 1; i >= 0; i--) if (py >= MIN_Y) cells += cellHtml(py, pm, pd - i, true); else cells += '<span class="cell other"></span>';
  for (let d = 1; d <= nd; d++) cells += cellHtml(y, m, d, false);
  const tail = (7 - ((firstWd + nd) % 7)) % 7; const nx = new Date(Date.UTC(y, m, 1)); const ny = nx.getUTCFullYear(), nm = nx.getUTCMonth() + 1;
  for (let d = 1; d <= tail; d++) if (ny <= MAX_Y) cells += cellHtml(ny, nm, d, true); else cells += '<span class="cell other"></span>';
  const wk = wkShort().map((w) => `<div class="wk">${esc(w)}</div>`).join('');
  // lists for the month
  const yd = Y(y), festRows = [], marks = {};
  for (let d = 1; d <= nd; d++) {
    const r = yd.days[yd.first + Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / DAY)];
    for (const f of r.fest) if (shown(f)) festRows.push({ d, r, f });
    for (const k of r.marks) (marks[k] = marks[k] || []).push(d);
  }
  const sm = monthName(m, 'short');
  const fl = festRows.length ? festRows.map(({ d, r, f }) => `<li><span class="d">${sm} ${d}</span><i class="rdot r-${f.rel}" title="${esc(relName(f.rel, L()))}"></i><button type="button" class="link" data-date="${iso(y, m, d)}">${esc(festName(f.id, L()))}${isHol(f) ? `<span class="tag">${esc(T('govHoliday'))}</span>` : ''}${f.tentative ? `<small class="tent-note">☾ ${esc(T('tentative'))}</small>` : ''}</button></li>`).join('') : `<li class="note">—</li>`;
  const order = ['amavasai', 'pournami', 'pradosham', 'ekadasi', 'sankatahara', 'shashti', 'kiruthigai', 'shivaratri', 'vasthu', 'muhurtham'];
  const pl = order.filter((k) => marks[k]).map((k) => `<li><span class="d" style="min-width:0;flex:0 0 auto">${esc(markName(k, L()))}:</span><span>${marks[k].map((d) => `<button type="button" class="link" data-date="${iso(y, m, d)}">${sm} ${d}</button>`).join(', ')}</span></li>`).join('');
  const k = KURAL[m - 1];
  const kural = `<p class="kural" lang="ta">${esc(k.ta)}</p><div class="kural-n">— ${L() === 'ta' ? 'திருக்குறள்' : 'Thirukkural'} ${k.n}</div>${L() !== 'ta' ? `<div class="kural-en">${esc(k.en)}</div>` : ''}`;
  const offY = OFFICIAL_TN[y] && S.hol === 'TN';
  el.innerHTML = `<article class="page" id="monthPage">
    <div class="hero"><div class="hero-art" aria-hidden="true">${scene(y, m)}</div>
    <div class="hero-txt"><div><h1 class="m-title">${esc(monthName(m))} ${y}</h1><div class="m-sub">${esc(monthSpan(y, m))}</div></div>
    <div class="legend"><span><i class="lg-hol"></i>${esc(T('govHoliday'))}</span><span><b class="lg-star">★</b>${esc(markName('muhurtham', L()))}</span><span><i class="lg-am"></i>${esc(markName('amavasai', L()).split(' (')[0])}</span><span><i class="lg-pm"></i>${esc(markName('pournami', L()).split(' (')[0])}</span><span><i class="lg-ev"></i>${esc(T('myEvents'))}</span></div>
    <div class="rlegend">${RELIGIONS.filter((x) => S.rel.includes(x)).map((x) => `<button type="button" data-relsheet><i class="rdot r-${x}"></i>${esc(relName(x, L()))}</button>`).join('')}<button type="button" data-relsheet>⚙ ${esc(T('religions'))}</button></div></div></div>
    <div class="grid" id="monthGrid">${wk}${cells}</div>
    <div class="cards">
      <section class="card"><h3>🏛 ${esc(T('festHol'))}</h3><ul>${fl}</ul><p class="note">${esc(S.hol === 'TN' ? T('holTN') : T('holIN'))} · ${esc(offY ? T('official') : T('projected'))}</p></section>
      <section class="card"><h3>★ ${esc(T('panchDays'))}</h3><ul>${pl || '<li class="note">—</li>'}</ul><p class="note">★ ${esc(T('muhurthamNote'))}</p></section>
      <section class="card"><h3>🌿 ${esc(T('thought'))}</h3>${kural}</section>
    </div></article>`;
}

// ── day details (side panel on wide screens, sheet on phones) ──
function detailHtml(y, m, d) {
  const { yd, i } = rec(y, m, d), x = dayDetail(yd, i), r = x.d, off = r.off;
  const wd = wkLong()[r.wd];
  const sf = r.fest.filter(shown);
  const fest = sf.map((f) => `<span class="chip rel r-${f.rel} ${isHol(f) ? 'hol' : ''}">${esc(festName(f.id, L()))}${isHol(f) ? ' · ' + esc(T('govHoliday')) : ''}${f.tentative ? ' ☾' : ''}</span>`);
  const srcs = sf.length ? `<ul class="srcs">${sf.map((f) => `<li><i class="rdot r-${f.rel}"></i><span><b>${esc(relName(f.rel, L()))}</b> · ${esc(festName(f.id, L()))}: ${esc(T('source'))}: ${esc(srcText(f))}${f.tentative ? ` · <b class="tent-note" style="display:inline">${esc(T('tentative'))}</b>` : ''}</span></li>`).join('')}</ul>` : '';
  const marks = [...r.marks].map((k) => `<span class="chip ${k === 'muhurtham' ? 'muh' : ''}">${k === 'muhurtham' ? '★ ' : ''}${esc(markName(k, L()))}</span>`);
  const evs = eventsOn(y, m, d);
  const evChips = evs.map((e) => `<span class="chip ev">${esc(e.title)}</span>`);
  const lunar = r.lm != null ? `${r.adhika ? T('adhika') + ' ' : ''}${names('lunarMonth', L())[r.lm]}` : '';
  const tl = (list, nameFn) => list.slice(0, 3).map((p, j) => `${j ? '<small>' + esc(T('then')) + ' ' : ''}${esc(nameFn(p.k))}${p.end ? ' — ' + esc(timeTill(p.end, r)) : ''}${j ? '</small>' : ''}`).join('');
  const paksha = names('paksha', L())[r.tithi && r.tithi.k < 15 ? 0 : 1];
  const range = (a) => `${fmtTime(a.start, off)} – ${fmtTime(a.end, off)}`;
  const nalla = x.nalla.map(range).join('<br>') || '—';
  const gName = (c) => names('gowri', L())[GOWRI_ORDER.indexOf(c)];
  const gList = (arr, title) => `<ol><li class="gh">${esc(title)}</li>${arr.map((g) => `<li class="${GOWRI_GOOD[g.c] ? 'g' : 'b'}"><span>${esc(gName(g.c))}</span><span>${fmtTime(g.start, off)}</span></li>`).join('')}</ol>`;
  const chA = x.chandrashtamam.slice(0, 2).map((c, j) => `${j ? '<small>' + esc(T('then')) + ' ' : ''}${esc(names('rasi', L())[c.rasi])}${c.end && j === 0 && x.chandrashtamam.length > 1 ? ' — ' + esc(timeTill(c.end, r)) : ''}${j ? '</small>' : ''}`).join('');
  const dirs = { E: 0, W: 1, N: 2, S: 3 };
  const evList = evs.length ? evs.map((e) => `<div class="evrow"><span>${esc(e.title)}${e.yearly ? ' · ↻' : ''}</span><button type="button" class="hbtn" data-evdel="${esc(e.id)}" aria-label="${esc(T('remove'))}"><svg class="i"><use href="#i-trash"/></svg></button></div>`).join('') : `<p class="note" style="margin:0">${esc(T('noEvents'))}</p>`;
  return `<div class="dd" data-day="${iso(y, m, d)}">
    <div class="dd-head"><div class="dd-big">${d}</div><div class="dd-h"><b>${esc(monthName(m))} ${y}, ${esc(wd)}</b><span>${esc(tamilMonth(r.tm))} ${r.td} · ${esc(yearName(r.ty))} ${esc(T('yearName'))}</span><span>${esc(T('lunarMonth'))}: ${esc(lunar)} · ${esc(paksha)}</span></div>
    <div class="dd-nav"><button type="button" class="hbtn" data-step="-1" aria-label="${esc(T('prev'))}"><svg class="i"><use href="#i-left"/></svg></button><button type="button" class="hbtn" data-step="1" aria-label="${esc(T('next'))}"><svg class="i"><use href="#i-right"/></svg></button></div></div>
    ${fest.length || marks.length || evChips.length ? `<div class="chips">${fest.join('')}${marks.join('')}${evChips.join('')}</div>` : ''}${srcs}
    ${r.marks.has('muhurtham') ? `<p class="note" style="margin:4px 0 0">★ ${esc(T('muhurthamNote'))}</p>` : ''}
    <div class="sec"><h4>${esc(T('nallaNeram'))}</h4><div class="rows">
      <div class="row good"><span class="k">${esc(T('nallaNeram'))}</span><span class="v">${nalla}</span></div>
      <div class="row good"><span class="k">${esc(T('abhijit'))}</span><span class="v">${range(x.abhijit)}</span></div>
      <div class="row bad"><span class="k">${esc(T('rahu'))}</span><span class="v">${range(x.rahu)}</span></div>
      <div class="row bad"><span class="k">${esc(T('yama'))}</span><span class="v">${range(x.yama)}</span></div>
      <div class="row bad"><span class="k">${esc(T('kuligai'))}</span><span class="v">${range(x.kuli)}</span></div>
      <div class="row"><span class="k">${esc(T('soolam'))}</span><span class="v">${esc(names('dir', L())[dirs[x.soolam]])}</span></div>
      <div class="row"><span class="k">${esc(T('chandrashtamam'))}</span><span class="v">${chA} <small>${esc(T('starFor'))}</small></span></div>
    </div></div>
    <div class="sec"><h4>${esc(T('dayDetails'))}</h4><div class="rows">
      <div class="row"><span class="k">${esc(T('tithi'))}</span><span class="v">${tl(x.tithis, tithiName)}</span></div>
      <div class="row"><span class="k">${esc(T('nakshatra'))}</span><span class="v">${tl(x.naks, (k) => names('nak', L())[k])}</span></div>
      <div class="row"><span class="k">${esc(T('yoga'))}</span><span class="v">${tl(x.yogas, (k) => names('yoga', L())[k])}</span></div>
      <div class="row"><span class="k">${esc(T('karana'))}</span><span class="v">${tl(x.karanas, karanaName)}</span></div>
      <div class="row"><span class="k">${esc(T('moonSign'))}</span><span class="v">${tl(x.moonSigns, (k) => names('rasi', L())[k])}</span></div>
      <div class="row"><span class="k">${esc(T('sunrise'))} / ${esc(T('sunset'))}</span><span class="v">${fmtTime(r.rise, off)} / ${fmtTime(r.set, off)}</span></div>
      <div class="row"><span class="k">${esc(T('moonrise'))} / ${esc(T('moonset'))}</span><span class="v">${fmtTime(x.moon.rise, off)} / ${fmtTime(x.moon.set, off)}</span></div>
    </div><p class="note">📍 ${esc(place().name)}</p></div>
    <div class="sec"><h4>${esc(T('gowri'))}</h4><div class="gowri">${gList(x.gDay, T('day'))}${gList(x.gNight, T('night'))}</div></div>
    <div class="sec"><h4>${esc(T('myEvents'))}</h4><div class="evlist">${evList}</div>
      <button type="button" class="btn ghost" data-evadd="${iso(y, m, d)}" style="margin-top:8px;width:100%"><svg class="i"><use href="#i-plus"/></svg>${esc(T('addEvent'))}</button></div>
  </div>`;
}
const wide = () => matchMedia('(min-width: 1000px)').matches;
function renderSide() { if (wide() && view === 'month') $('#sidePanel').innerHTML = detailHtml(sel.y, sel.m, sel.d); }
function selectDay(y, m, d, open) {
  sel = { y, m, d };
  if (y !== cur.y || m !== cur.m) { cur = { y, m }; render(); } else { document.querySelectorAll('#monthGrid .cell.sel').forEach((c) => c.classList.remove('sel')); const c = $(`#monthGrid .cell[data-date="${iso(y, m, d)}"]:not(.other)`); if (c) c.classList.add('sel'); }
  renderSide(); setHash();
  if (open && !wide()) openDay(y, m, d);
}
function stepDay(n) {
  const t1 = new Date(Date.UTC(sel.y, sel.m - 1, sel.d + n));
  const y = t1.getUTCFullYear(); if (y < MIN_Y || y > MAX_Y) return;
  return { y, m: t1.getUTCMonth() + 1, d: t1.getUTCDate() };
}

// ── year view ──
function renderYear() {
  const y = cur.y, yd = Y(y), t0 = todayLocal();
  let html = `<div class="year-grid">`;
  for (let m = 1; m <= 12; m++) {
    const firstWd = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), nd = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const f = yd.days[yd.first + Math.round((Date.UTC(y, m - 1, 1) - Date.UTC(y, 0, 1)) / DAY)], l = yd.days[yd.first + Math.round((Date.UTC(y, m - 1, nd) - Date.UTC(y, 0, 1)) / DAY)];
    let g = wkShort().map((w) => `<b>${esc(w.slice(0, 2))}</b>`).join('');
    for (let i = 0; i < firstWd; i++) g += '<span></span>';
    for (let d = 1; d <= nd; d++) {
      const r = yd.days[yd.first + Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / DAY)];
      const c = []; if (r.wd === 0) c.push('sun'); const sfy = r.fest.filter(shown); if (r.fest.some(isHol)) c.push('hol'); else if (sfy.length) c.push('fest', 'r-' + sfy[0].rel);
      if (y === t0.y && m === t0.m && d === t0.d) c.push('today');
      const tip = r.fest.filter(shown).map((x) => festName(x.id, L())).join(', ');
      g += `<button type="button" class="${c.join(' ')}" data-date="${iso(y, m, d)}" title="${esc(tip)}" aria-label="${d} ${esc(monthName(m))}${tip ? ', ' + esc(tip) : ''}">${d}</button>`;
    }
    html += `<section class="mini"><h3><button type="button" data-month="${m}">${esc(monthName(m))}</button><small>${esc(tamilMonth(f.tm))} ${f.td} – ${esc(tamilMonth(l.tm))} ${l.td}</small></h3><div class="mg">${g}</div></section>`;
  }
  $('#viewYear').innerHTML = html + '</div>';
}

// ── religions filter (shared by the festivals view, the month legend and the menu) ──
function relChips() {
  return `<div class="relchips" role="group" aria-label="${esc(T('religions'))}">${RELIGIONS.map((x) => `<button type="button" class="r-${x}" data-rel="${x}" aria-pressed="${S.rel.includes(x)}"><i class="rdot"></i>${esc(relName(x, L()))}</button>`).join('')}</div>`;
}
function toggleRel(x) {
  S.rel = S.rel.includes(x) ? S.rel.filter((r) => r !== x) : RELIGIONS.filter((r) => r === x || S.rel.includes(r));
  saveS(); render();
}
function relSheet() {
  const el = openLayer(T('religions'), `<p style="margin:0 0 10px">${esc(T('religionsHint'))}</p><div id="relBox">${relChips()}</div>`,
    `<button type="button" class="btn ghost" id="relAll">${esc(T('all'))}</button><button type="button" class="btn" data-close>OK</button>`);
  const box = el.querySelector('#relBox');
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-rel]'); if (!b) return; toggleRel(b.dataset.rel); box.innerHTML = relChips(); });
  el.querySelector('#relAll').addEventListener('click', () => { S.rel = RELIGIONS.slice(); saveS(); render(); box.innerHTML = relChips(); });
}

// ── festivals view ──
function renderFest() {
  const y = cur.y, yd = Y(y), q = festQuery.trim().toLowerCase();
  const rows = [];
  yd.days.forEach((r) => { if (r.y !== y) return; for (const f of r.fest) { if (!shown(f)) continue; if (festFilter === 'hol' && !isHol(f)) continue; const nm = festName(f.id, L()); if (q && !(nm.toLowerCase().includes(q) || festName(f.id, 'en').toLowerCase().includes(q))) continue; rows.push({ r, f, nm }); } });
  let html = `<div class="fest-tools"><label class="search"><svg class="i"><use href="#i-search"/></svg><input type="search" id="festQ" placeholder="${esc(T('search'))}" value="${esc(festQuery)}" aria-label="${esc(T('search'))}"></label>
    <div class="seg"><button type="button" data-ff="all" aria-selected="${festFilter === 'all'}">${esc(T('all'))}</button><button type="button" data-ff="hol" aria-selected="${festFilter === 'hol'}">${esc(T('holidaysOnly'))}</button></div>${relChips()}</div><div id="festList">`;
  if (!rows.length) html += `<div class="empty">${esc(T('noResults'))}</div>`;
  let lastM = 0;
  for (const { r, f, nm } of rows) {
    if (r.m !== lastM) { if (lastM) html += '</div>'; html += `<div class="fest-month"><h3>${esc(monthName(r.m))} ${y}</h3>`; lastM = r.m; }
    const tm = `${tamilMonth(r.tm)} ${r.td}`;
    html += `<button type="button" class="frow ${isHol(f) ? 'hol' : ''}" data-date="${iso(r.y, r.m, r.d)}"><span class="fd"><b>${r.d}</b><small>${esc(wkShort()[r.wd])}</small></span><span><b>${esc(nm)}</b>${isHol(f) ? `<span class="tag">${esc(T('govHoliday'))}</span>` : ''}${f.official && isHol(f) ? `<span class="tag off">${esc(T('official'))}</span>` : ''}${f.tentative ? `<small class="tent-note">☾ ${esc(T('tentative'))}</small>` : '<br>'}<small class="note"><i class="rdot fn-dot r-${f.rel}"></i>${esc(relName(f.rel, L()))} · ${esc(tm)} · ${esc(T('source'))}: ${esc(srcText(f))}</small></span></button>`;
  }
  if (lastM) html += '</div>';
  html += `</div><p class="note" style="padding:10px">${esc(S.hol === 'TN' ? T('holTN') : T('holIN'))}: ${esc(OFFICIAL_TN[y] && S.hol === 'TN' ? T('official') : T('projected'))}. ☾ ${esc(T('islamicNote'))} ${esc(T('method'))}</p>`;
  $('#viewFest').innerHTML = html;
}

// ── render + navigation ──
function titleText() {
  if (view === 'month') return `${monthName(cur.m)} ${cur.y}`;
  return String(cur.y);
}
function render() {
  paintStatic(); fillYearSel();
  $('#titleText').textContent = titleText();
  $('#layout').hidden = view !== 'month'; $('#viewYear').hidden = view !== 'year'; $('#viewFest').hidden = view !== 'fest';
  if (view === 'month') { renderMonth(); renderSide(); }
  else if (view === 'year') renderYear();
  else renderFest();
  setHash();
}
function go(dy, dm) {
  let y = cur.y + dy, m = cur.m + dm;
  while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; }
  if (y < MIN_Y || y > MAX_Y) { toast(`${MIN_Y} – ${MAX_Y}`); return; }
  cur = { y, m };
  if (view === 'month') { const nd = new Date(Date.UTC(y, m, 0)).getUTCDate(); sel = { y, m, d: Math.min(sel.d, nd) }; const t0 = todayLocal(); if (t0.y === y && t0.m === m) sel = t0; }
  render();
}
function goToday() { const t0 = todayLocal(); cur = { y: t0.y, m: t0.m }; sel = t0; view = 'month'; render(); }
function setHash() {
  const h = view === 'month' ? `#${iso(sel.y, sel.m, sel.d)}` : view === 'year' ? `#year-${cur.y}` : `#festivals-${cur.y}`;
  if (location.hash !== h) history.replaceState(history.state, '', h);
}
function readHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  let mm;
  if ((mm = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(h))) { const y = +mm[1], m = +mm[2], d = mm[3] ? +mm[3] : 1; if (y >= MIN_Y && y <= MAX_Y && m >= 1 && m <= 12) { cur = { y, m }; sel = { y, m, d: Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate()) }; view = 'month'; return !!mm[3]; } }
  else if ((mm = /^year-(\d{4})$/.exec(h))) { const y = +mm[1]; if (y >= MIN_Y && y <= MAX_Y) { cur.y = y; view = 'year'; } }
  else if ((mm = /^festivals-(\d{4})$/.exec(h))) { const y = +mm[1]; if (y >= MIN_Y && y <= MAX_Y) { cur.y = y; view = 'fest'; } }
  return false;
}

// ── overlays: one history entry per layer; ✕, Esc, tap outside and the phone Back button close it ──
const layers = [];
function openLayer(title, body, foot, opts = {}) {
  const el = document.createElement('div');
  el.className = 'layer';
  el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-h"><button type="button" class="hbtn" data-close aria-label="${esc(T('close'))}"><svg class="i"><use href="#i-x"/></svg></button><h2>${esc(title)}</h2>${opts.headExtra || ''}</div><div class="sheet-b ${opts.flush ? 'flush' : ''}">${body}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ''}</div>`;
  document.body.appendChild(el); document.body.classList.add('layer-open');
  const token = Math.random().toString(36).slice(2);
  layers.push({ el, token, onClose: opts.onClose });
  history.pushState({ ibical: token }, '', location.href);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-close]')) closeTop(); });
  setTimeout(() => { const f = el.querySelector('[autofocus]') || el.querySelector('.sheet-h [data-close]'); if (f) f.focus(); }, 30);
  return el;
}
function removeTop() {
  const l = layers.pop(); if (!l) return;
  l.el.remove(); if (!layers.length) document.body.classList.remove('layer-open');
  if (l.onClose) l.onClose();
}
function closeTop() { return new Promise((res) => { if (!layers.length) return res(); const st = history.state; if (st && st.ibical === layers[layers.length - 1].token) { const h = () => { window.removeEventListener('popstate', h); setTimeout(res, 0); }; window.addEventListener('popstate', h); history.back(); } else { removeTop(); res(); } }); }
window.addEventListener('popstate', () => {
  // close every layer whose history entry is gone (the CURRENT entry decides, see IBI Scientific Calculator v1.1)
  while (layers.length) { const st = history.state; const top = layers[layers.length - 1]; if (st && st.ibical === top.token) break; if (st && layers.some((l) => l.token === st.ibical)) { removeTop(); continue; } removeTop(); if (!st || !st.ibical) break; }
});

function openDay(y, m, d) {
  const el = openLayer(`${d} ${monthName(m)} ${y}`, detailHtml(y, m, d), '', { flush: true });
  el.querySelector('.sheet-b').addEventListener('click', (e) => onDetailClick(e, el));
}
function refreshOpenDay(el) {
  const b = el.querySelector('.sheet-b'); b.innerHTML = detailHtml(sel.y, sel.m, sel.d);
  el.querySelector('.sheet-h h2').textContent = `${sel.d} ${monthName(sel.m)} ${sel.y}`;
}
function onDetailClick(e, layerEl) {
  const st = e.target.closest('[data-step]');
  if (st) { const n = stepDay(+st.dataset.step); if (n) { selectDay(n.y, n.m, n.d, false); if (layerEl) refreshOpenDay(layerEl); } return; }
  const add = e.target.closest('[data-evadd]');
  if (add) { eventEditor(add.dataset.evadd, layerEl); return; }
  const del = e.target.closest('[data-evdel]');
  if (del) { deleteEvent(del.dataset.evdel, layerEl); }
}

// ── my events ──
function eventEditor(date, dayLayer) {
  const el = openLayer(T('addEvent'), `<form id="evForm" novalidate>
    <div class="field"><label for="evTitle">${esc(T('eventName'))}</label><input type="text" id="evTitle" maxlength="80" autocomplete="off" autofocus><span class="err" id="evErr" hidden></span></div>
    <div class="field"><label for="evDate">${esc(T('date'))}</label><input type="date" id="evDate" value="${date}" min="${MIN_Y}-01-01" max="${MAX_Y}-12-31" required></div>
    <label class="check"><input type="checkbox" id="evYearly">${esc(T('everyYear'))}</label></form>`,
  `<button type="button" class="btn ghost" data-close>${esc(T('cancel'))}</button><button type="submit" form="evForm" class="btn">${esc(T('save'))}</button>`);
  el.querySelector('#evForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = el.querySelector('#evTitle').value.trim(), dt = el.querySelector('#evDate').value;
    if (!title) { const er = el.querySelector('#evErr'); er.textContent = T('nameNeeded'); er.hidden = false; el.querySelector('#evTitle').focus(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) return;
    const list = events(); list.push({ id: Date.now().toString(36), title, date: dt, yearly: el.querySelector('#evYearly').checked }); LS.set('events', list);
    closeTop().then(() => { toast(T('eventSaved')); const [y, m, d] = dt.split('-').map(Number); selectDay(y, m, d, false); render(); if (dayLayer && document.body.contains(dayLayer)) refreshOpenDay(dayLayer); });
  });
}
function deleteEvent(id, dayLayer) {
  const list = events(), ev = list.find((e) => e.id === id); if (!ev) return;
  LS.set('events', list.filter((e) => e.id !== id)); render(); if (dayLayer) refreshOpenDay(dayLayer);
  toast(T('eventDeleted'), T('undo'), () => { const l2 = events(); l2.push(ev); LS.set('events', l2); render(); if (dayLayer && document.body.contains(dayLayer)) refreshOpenDay(dayLayer); });
}

// ── language ──
function langSheet() {
  const body = `<div class="langs">${LANGS.map((l) => `<button type="button" data-lang="${l.code}" aria-pressed="${l.code === L()}"><b>${esc(l.name)}</b><small>${esc(l.en)}</small></button>`).join('')}</div>`;
  const el = openLayer(T('language'), body, '');
  el.querySelector('.langs').addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (!b) return; S.lang = b.dataset.lang; saveS(); closeTop().then(render); });
}

// ── menu ──
function menuSheet() {
  const dark = isDark();
  const placeOpts = PLACES.map((p) => `<option value="${p[0]}" ${S.place === p[0] ? 'selected' : ''}>${esc(p[1])}</option>`).join('') + (S.custom ? `<option value="here" ${S.place === 'here' ? 'selected' : ''}>${esc(T('myLocation'))}</option>` : '');
  const body = `<div class="mlist">
    <div class="mhead">${esc(T('language'))}</div>
    <button type="button" class="mitem" data-act="lang"><svg class="i"><use href="#i-globe"/></svg><span>${esc((LANGS.find((x) => x.code === L()) || LANGS[0]).name)}</span></button>
    <div class="mhead">${esc(T('place'))}</div>
    <label class="mitem"><svg class="i"><use href="#i-pin"/></svg><span>${esc(T('place'))}</span><select id="mPlace">${placeOpts}</select></label>
    <button type="button" class="mitem" data-act="locate"><svg class="i"><use href="#i-pin"/></svg><span>${esc(T('myLocation'))}</span></button>
    <div class="mhead">${esc(T('holidays'))}</div>
    <label class="mitem"><svg class="i"><use href="#i-cal"/></svg><span>${esc(T('holidays'))}</span><select id="mHol"><option value="TN" ${S.hol === 'TN' ? 'selected' : ''}>${esc(T('holTN'))}</option><option value="IN" ${S.hol === 'IN' ? 'selected' : ''}>${esc(T('holIN'))}</option></select></label>
    <div class="mhead">IBI Calendar</div>
    <button type="button" class="mitem" data-act="religions"><svg class="i"><use href="#i-list"/></svg><span>${esc(T('religions'))}</span></button>
    <button type="button" class="mitem" data-act="theme"><svg class="i"><use href="#i-moon"/></svg><span>${esc(T('theme'))}</span><i class="switch ${dark ? 'on' : ''}" aria-hidden="true"></i></button>
    <button type="button" class="mitem" data-act="install"><svg class="i"><use href="#i-install"/></svg><span>${esc(T('installApp'))}</span></button>
    <button type="button" class="mitem" data-act="share"><svg class="i"><use href="#i-copy"/></svg><span>${esc(T('share'))}</span></button>
    <button type="button" class="mitem" data-act="goto"><svg class="i"><use href="#i-cal"/></svg><span>${esc(T('goToDate'))}</span></button>
    <button type="button" class="mitem" data-act="print"><svg class="i"><use href="#i-print"/></svg><span>${esc(T('print'))}</span></button>
    <button type="button" class="mitem" data-act="ics"><svg class="i"><use href="#i-dl"/></svg><span>${esc(T('ics'))} · ${cur.y}</span></button>
    <button type="button" class="mitem" data-act="backup"><svg class="i"><use href="#i-dl"/></svg><span>${esc(T('backup'))}</span></button>
    <button type="button" class="mitem" data-act="restore"><svg class="i"><use href="#i-ul"/></svg><span>${esc(T('restore'))}</span></button>
    <button type="button" class="mitem" data-act="about"><svg class="i"><use href="#i-info"/></svg><span>${esc(T('about'))}</span></button>
  </div>`;
  const el = openLayer(T('menu'), body, '', { flush: true });
  el.querySelector('#mPlace').addEventListener('change', (e) => { S.place = e.target.value; saveS(); render(); });
  el.querySelector('#mHol').addEventListener('change', (e) => { S.hol = e.target.value; saveS(); render(); });
  el.querySelector('.mlist').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'theme') { toggleTheme(); b.querySelector('.switch').classList.toggle('on', isDark()); return; }
    closeTop().then(() => {
      if (a === 'lang') langSheet(); else if (a === 'religions') relSheet(); else if (a === 'locate') locate(); else if (a === 'install') doInstall(); else if (a === 'share') { if (window.IBIShare) window.IBIShare.open(); }
      else if (a === 'goto') gotoSheet(); else if (a === 'print') { if (view !== 'month') { view = 'month'; render(); } setTimeout(() => window.print(), 150); }
      else if (a === 'ics') downloadIcs(); else if (a === 'backup') downloadBackup(); else if (a === 'restore') pickRestore(); else if (a === 'about') aboutSheet();
    });
  });
}
function locate() {
  if (!navigator.geolocation) { toast(T('locFail')); return; }
  toast(T('locating'));
  navigator.geolocation.getCurrentPosition((p) => {
    let tz = 'Asia/Kolkata'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (e) { /* keep IST */ }
    S.custom = { lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4), tz, name: `${T('myLocation')} (${p.coords.latitude.toFixed(2)}, ${p.coords.longitude.toFixed(2)})` };
    S.place = 'here'; saveS(); render(); toast('📍 ' + S.custom.name);
  }, () => toast(T('locFail')), { enableHighAccuracy: false, timeout: 12000, maximumAge: 3600e3 });
}
function gotoSheet() {
  const el = openLayer(T('goToDate'), `<form id="goForm"><div class="field"><label for="goDate">${esc(T('date'))}</label><input type="date" id="goDate" value="${iso(sel.y, sel.m, sel.d)}" min="${MIN_Y}-01-01" max="${MAX_Y}-12-31" autofocus></div></form>`,
    `<button type="button" class="btn ghost" data-close>${esc(T('cancel'))}</button><button type="submit" form="goForm" class="btn">OK</button>`);
  el.querySelector('#goForm').addEventListener('submit', (e) => { e.preventDefault(); const v = el.querySelector('#goDate').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return; const [y, m, d] = v.split('-').map(Number); if (y < MIN_Y || y > MAX_Y) return; closeTop().then(() => { view = 'month'; cur = { y, m }; sel = { y, m, d }; render(); if (!wide()) openDay(y, m, d); }); });
}
function aboutSheet() {
  openLayer(T('about'), `<p><b>IBI Calendar v${VERSION}</b> · India Business International</p>
    <p>${esc(T('method'))}</p><h3 style="margin:12px 0 4px;font-size:16px">${esc(T('source'))}</h3><ul class="srcs">${['fixed', 'computus', 'solar', 'lunar', 'hijri', 'parsi', 'official'].map((k) => `<li>• ${esc(T('src_' + k))}</li>`).join('')}</ul><p>${esc(T('muhurthamNote'))}</p><p>☾ ${esc(T('islamicNote'))}</p>
    <p class="note">${esc(T('shortcuts'))}</p>
    <p class="note">Gowri Panchangam table as published in the Pambu Panchangam. Planet positions: astronomy-engine (MIT licence). Thirukkural: classical text.</p>`, `<button type="button" class="btn" data-close>${esc(T('close'))}</button>`);
}

// ── .ics export (festivals + holidays + my events of the shown year) ──
function downloadIcs() {
  const y = cur.y, yd = Y(y), lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//India Business International//IBI Calendar ' + VERSION + '//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:IBI Calendar ${y}`];
  const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = (uid, y1, m1, d1, title, desc, yearly) => { const n = new Date(Date.UTC(y1, m1 - 1, d1 + 1)); lines.push('BEGIN:VEVENT', `UID:${uid}@calendar.indiabusinessinternational.online`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${y1}${pad(m1)}${pad(d1)}`, `DTEND;VALUE=DATE:${n.getUTCFullYear()}${pad(n.getUTCMonth() + 1)}${pad(n.getUTCDate())}`, `SUMMARY:${icsEsc(title)}`); if (desc) lines.push(`DESCRIPTION:${icsEsc(desc)}`); if (yearly) lines.push('RRULE:FREQ=YEARLY'); lines.push('TRANSP:TRANSPARENT', 'END:VEVENT'); };
  yd.days.forEach((r) => { if (r.y !== y) return; for (const f of r.fest) if (shown(f)) ev(`${f.id}-${y}`, r.y, r.m, r.d, festName(f.id, L()) + (isHol(f) ? ' (' + T('govHoliday') + ')' : ''), `${relName(f.rel, L())} · ${tamilMonth(r.tm)} ${r.td} · ${T('source')}: ${srcText(f)}${f.tentative ? ' · ' + T('tentative') : ''}`); });
  events().forEach((e) => { const [ey, em, ed] = e.date.split('-').map(Number); ev('my-' + e.id, ey, em, ed, e.title, '', e.yearly); });
  lines.push('END:VCALENDAR');
  saveFile(`IBI-Calendar-${y}.ics`, lines.join('\r\n'), 'text/calendar');
}
function saveFile(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

// ── backup & restore ──
function downloadBackup() {
  const n = new Date();
  saveFile(`IBI-Calendar-backup-${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}.json`, JSON.stringify({ app: 'ibi-calendar', version: VERSION, savedAt: n.toISOString(), data: { settings: S, events: events() } }, null, 1), 'application/json');
}
function pickRestore() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.addEventListener('change', () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    f.text().then((txt) => {
      let o = null; try { o = JSON.parse(txt); } catch (e) { /* not json */ }
      if (!o || o.app !== 'ibi-calendar' || !o.data || !Array.isArray(o.data.events)) { toast(T('badFile')); return; }
      const ok = o.data.events.every((e) => e && typeof e.title === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date));
      if (!ok) { toast(T('badFile')); return; }
      confirmSheet(T('restoreConfirm'), () => {
        LS.set('events', o.data.events.map((e) => ({ id: String(e.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 5)), title: e.title.slice(0, 80), date: e.date, yearly: !!e.yearly })));
        if (o.data.settings) { const s = o.data.settings; if (LANGS.some((l) => l.code === s.lang)) S.lang = s.lang; if (s.place) S.place = s.place; if (s.custom) S.custom = s.custom; if (s.hol === 'TN' || s.hol === 'IN') S.hol = s.hol; if (Array.isArray(s.rel)) S.rel = s.rel.filter((r) => RELIGIONS.includes(r)); saveS(); }
        render(); toast(T('restored'));
      });
    });
  });
  inp.click();
}
function confirmSheet(msg, yes) {
  const el = openLayer(T('restore'), `<p>${esc(msg)}</p>`, `<button type="button" class="btn ghost" data-close>${esc(T('cancel'))}</button><button type="button" class="btn" id="cfYes">OK</button>`);
  el.querySelector('#cfYes').addEventListener('click', () => closeTop().then(yes));
}

// ── toast ──
let toastT = 0;
function toast(msg, actLabel, act) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(msg)}</span>${actLabel ? `<button type="button">${esc(actLabel)}</button>` : ''}`; el.hidden = false;
  if (actLabel) el.querySelector('button').onclick = () => { el.hidden = true; act(); };
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, actLabel ? 6000 : 3000);
}

// ── theme ──
const isDark = () => { const a = document.documentElement.getAttribute('data-theme'); return a ? a === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
function paintTheme() { $('#themeTop').innerHTML = `<svg class="i"><use href="#i-${isDark() ? 'sun' : 'moon'}"/></svg>`; }
function toggleTheme() { const d = !isDark(); document.documentElement.setAttribute('data-theme', d ? 'dark' : 'light'); try { localStorage.setItem('ibical:theme', d ? 'dark' : 'light'); } catch (e) { /* blocked */ } paintTheme(); }

// ── install (always-visible button; "installed" only from a live check, never stored — Scientific Calculator v1.3 rule) ──
let deferredPrompt = null, installedThisVisit = false, relatedInstalled = false;
const installedKnownNow = () => installedThisVisit || relatedInstalled;
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: minimal-ui)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function checkRelated(trust) {
  if (!navigator.getInstalledRelatedApps) return;
  navigator.getInstalledRelatedApps().then((apps) => { relatedInstalled = !!(apps && apps.length); if (trust && !relatedInstalled) installedThisVisit = false; paintInstall(); }).catch(() => { /* unsupported */ });
}
function browserKind() {
  const ua = navigator.userAgent;
  if (/FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Snapchat|LinkedInApp|Twitter|GSA\//i.test(ua) || (/Android/i.test(ua) && /; wv\)/.test(ua))) return 'inapp';
  if (isIOS()) return /CriOS|FxiOS|EdgiOS/.test(ua) ? 'ios-other' : 'ios-safari';
  if (/SamsungBrowser/i.test(ua)) return 'samsung';
  if (/Android/i.test(ua)) return /Firefox/i.test(ua) ? 'android-firefox' : 'android-chrome';
  if (/Edg\//.test(ua)) return 'edge'; if (/Firefox/i.test(ua)) return 'firefox'; if (/Chrome\//.test(ua)) return 'chrome';
  if (/Safari/i.test(ua) && /Macintosh/i.test(ua)) return 'mac-safari';
  return 'other';
}
const GUIDES = {
  'android-chrome': ['Android phone: Chrome', ['Tap the menu <b>⋮</b> at the top right of Chrome.', 'Tap <b>Install app</b> (or <b>Add to Home screen</b> → <b>Install</b>).', 'Tap <b>Install</b>. The IBI Calendar icon appears on your home screen.']],
  'samsung': ['Android phone: Samsung Internet', ['Tap the menu <b>≡</b> at the bottom right.', 'Tap <b>Add page to</b> → <b>Home screen</b>.', 'Tap <b>Add</b>.']],
  'android-firefox': ['Android phone: Firefox', ['Tap the menu <b>⋮</b>.', 'Tap <b>Install</b> (or <b>Add to Home screen</b>).', 'Tap <b>Add</b>.']],
  'ios-safari': ['iPhone or iPad: Safari', ['Tap the <b>Share</b> button (the square with an arrow pointing up).', 'Scroll down and tap <b>Add to Home Screen</b>.', 'Tap <b>Add</b> at the top right.']],
  'ios-other': ['iPhone or iPad: Chrome or another browser', ['Tap the <b>Share</b> button.', 'Tap <b>Add to Home Screen</b>. If you do not see it, open this page in <b>Safari</b>.', 'Tap <b>Add</b>.']],
  'chrome': ['Laptop or desktop: Chrome', ['Click the <b>install icon</b> at the right end of the address bar.', 'Or open the menu <b>⋮</b> → <b>Cast, save and share</b> → <b>Install page as app</b>.', 'Click <b>Install</b>.']],
  'edge': ['Laptop or desktop: Microsoft Edge', ['Click the <b>App available</b> icon in the address bar.', 'Or menu <b>…</b> → <b>Apps</b> → <b>Install this site as an app</b>.', 'Click <b>Install</b>.']],
  'mac-safari': ['Mac: Safari', ['Open the <b>File</b> menu (or the Share button).', 'Choose <b>Add to Dock</b>.', 'Click <b>Add</b>.']],
  'firefox': ['Laptop or desktop: Firefox', ['Firefox on a computer cannot install web apps.', 'Open this page in <b>Chrome</b> or <b>Edge</b> and click Install there.']],
  'inapp': ['Inside WhatsApp, Instagram or another app', ['This page is open inside another app, which cannot install it.', 'Tap <b>⋮</b> or <b>…</b> and choose <b>Open in Chrome</b> (Android) or <b>Open in Safari</b> (iPhone), or copy the link below.', 'Then tap <b>Install</b> at the top of IBI Calendar.']],
  'other': ['Other browsers', ['Open the browser menu and look for <b>Install app</b> or <b>Add to Home screen</b>.', 'If there is none, open this page in Chrome, Edge or Safari.']]
};
function paintInstall() {
  const inApp = isInstalled(), b = $('#installTop');
  b.hidden = inApp; document.body.classList.toggle('show-install', !inApp);
  const done = installedKnownNow() && !deferredPrompt;
  b.querySelector('span').textContent = done ? T('installed') : T('install');
  b.title = T('installHint'); b.setAttribute('aria-label', T('installApp'));
  if (inApp) $('#installBanner').hidden = true;
}
function maybeShowBanner() {
  if (isInstalled() || installedKnownNow() || maybeShowBanner.done) return;
  if (Date.now() - LS.get('installDismissed', 0) < 24 * 3600 * 1000) return;
  maybeShowBanner.done = true; $('#installBanner').hidden = false;
  setTimeout(() => { $('#installBanner').hidden = true; }, 15000);
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; installedThisVisit = false; relatedInstalled = false; paintInstall(); });
window.addEventListener('appinstalled', () => { deferredPrompt = null; installedThisVisit = true; $('#installBanner').hidden = true; paintInstall(); toast(T('installed')); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkRelated(true); });
function installGuide() {
  const kind = browserKind(), order = [kind].concat(Object.keys(GUIDES).filter((k) => k !== kind && k !== 'other'));
  const block = (k, main) => `<div class="${main ? 'ig-main' : 'ig-other'}"><h3>${GUIDES[k][0]}</h3><ol class="help-list">${GUIDES[k][1].map((x) => `<li>${x}</li>`).join('')}</ol></div>`;
  const el = openLayer(T('installApp'), `<p style="margin:0 0 10px">${esc(T('installHint'))}</p>${block(order[0], true)}${kind === 'inapp' ? `<p><button type="button" class="btn" id="igCopy"><svg class="i"><use href="#i-copy"/></svg>Copy link</button></p>` : ''}<details class="ig-more"><summary>Other phones and browsers</summary>${order.slice(1).map((k) => block(k, false)).join('')}</details>`,
    `${deferredPrompt ? `<button type="button" class="btn" id="igNative">${esc(T('install'))}</button>` : ''}<button type="button" class="btn ghost" data-close>${esc(T('close'))}</button>`);
  const c = el.querySelector('#igCopy'); if (c) c.addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(location.origin + '/').then(() => toast(T('copied'))); });
  const n = el.querySelector('#igNative'); if (n) n.addEventListener('click', () => closeTop().then(doInstall));
}
async function doInstall() {
  $('#installBanner').hidden = true;
  if (isInstalled()) { toast(T('installed')); return; }
  if (deferredPrompt) { const p = deferredPrompt; deferredPrompt = null; p.prompt(); try { await p.userChoice; } catch (e) { /* dismissed */ } paintInstall(); return; }
  installGuide();
}

// ── events wiring ──
function bind() {
  $('#prevBtn').addEventListener('click', () => (view === 'month' ? go(0, -1) : go(-1, 0)));
  $('#nextBtn').addEventListener('click', () => (view === 'month' ? go(0, 1) : go(1, 0)));
  $('#todayBtn').addEventListener('click', goToday);
  $('#titleBtn').addEventListener('click', gotoSheet);
  $('#yearSel').addEventListener('change', (e) => { const y = +e.target.value; cur.y = y; if (view === 'month') { const nd = new Date(Date.UTC(y, cur.m, 0)).getUTCDate(); sel = { y, m: cur.m, d: Math.min(sel.d, nd) }; } render(); });
  $('#viewSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (!b) return; view = b.dataset.view; if (view === 'month' && sel.y !== cur.y) { sel = { y: cur.y, m: cur.m, d: 1 }; } render(); });
  $('#langTop').addEventListener('click', langSheet);
  $('#menuTop').addEventListener('click', menuSheet);
  $('#themeTop').addEventListener('click', toggleTheme);
  $('#installTop').addEventListener('click', doInstall);
  $('#installBannerBtn').addEventListener('click', doInstall);
  $('#installBannerX').addEventListener('click', () => { LS.set('installDismissed', Date.now()); $('#installBanner').hidden = true; });
  $('#viewMonth').addEventListener('click', (e) => { if (e.target.closest('[data-relsheet]')) { relSheet(); return; } const c = e.target.closest('[data-date]'); if (!c) return; const [y, m, d] = c.dataset.date.split('-').map(Number); selectDay(y, m, d, true); maybeShowBanner(); });
  $('#sidePanel').addEventListener('click', (e) => onDetailClick(e, null));
  $('#viewYear').addEventListener('click', (e) => {
    const mb = e.target.closest('[data-month]'); if (mb) { view = 'month'; cur.m = +mb.dataset.month; sel = { y: cur.y, m: cur.m, d: 1 }; render(); window.scrollTo(0, 0); return; }
    const c = e.target.closest('[data-date]'); if (!c) return; const [y, m, d] = c.dataset.date.split('-').map(Number); view = 'month'; cur = { y, m }; sel = { y, m, d }; render(); if (!wide()) openDay(y, m, d); window.scrollTo(0, 0);
  });
  $('#viewFest').addEventListener('click', (e) => {
    const ff = e.target.closest('[data-ff]'); if (ff) { festFilter = ff.dataset.ff; renderFest(); return; }
    const rb = e.target.closest('[data-rel]'); if (rb) { toggleRel(rb.dataset.rel); return; }
    const c = e.target.closest('[data-date]'); if (!c) return; const [y, m, d] = c.dataset.date.split('-').map(Number); view = 'month'; cur = { y, m }; sel = { y, m, d }; render(); if (!wide()) openDay(y, m, d); window.scrollTo(0, 0);
  });
  $('#viewFest').addEventListener('input', (e) => { if (e.target.id !== 'festQ') return; festQuery = e.target.value; const pos = e.target.selectionStart; renderFest(); const q = $('#festQ'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) { /* type=search */ } });
  // swipe between months on the grid
  let sx = 0, sy = 0, st = 0;
  $('#viewMonth').addEventListener('touchstart', (e) => { const p = e.touches[0]; sx = p.clientX; sy = p.clientY; st = Date.now(); }, { passive: true });
  $('#viewMonth').addEventListener('touchend', (e) => { if (!e.target.closest('#monthGrid')) return; const p = e.changedTouches[0], dx = p.clientX - sx, dy = p.clientY - sy; if (Math.abs(dx) > 60 && Math.abs(dy) < 50 && Date.now() - st < 600) go(0, dx < 0 ? 1 : -1); }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && layers.length) { e.preventDefault(); closeTop(); return; }
    if (layers.length || e.target.closest('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); view === 'month' ? go(0, -1) : go(-1, 0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); view === 'month' ? go(0, 1) : go(1, 0); }
    else if (e.key === 'PageUp') { e.preventDefault(); go(-1, 0); } else if (e.key === 'PageDown') { e.preventDefault(); go(1, 0); }
    else if (e.key === 't' || e.key === 'T') goToday();
  });
  matchMedia('(min-width: 1000px)').addEventListener('change', renderSide);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintTheme);
  window.addEventListener('online', () => {}); window.addEventListener('offline', () => toast(T('offline')));
  // refresh "today" after midnight
  let lastDay = todayLocal().d; setInterval(() => { tick(); const t0 = todayLocal(); if (t0.d !== lastDay) { lastDay = t0.d; render(); } }, 1000);
}

// ── start ──
LS.del('installedAt');
const openOnLoad = readHash();
paintTheme(); bind(); tick(); render(); checkRelated();
{ const t0 = todayLocal(); if (openOnLoad && !wide() && !(sel.y === t0.y && sel.m === t0.m && sel.d === t0.d)) openDay(sel.y, sel.m, sel.d); }
setTimeout(maybeShowBanner, 20000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.IBICal = { VERSION, buildYear: (y) => Y(y), render };
