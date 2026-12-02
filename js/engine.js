// IBI Calendar v1.0 — panchangam and festival engine. Every date is CALCULATED from the Sun and the Moon,
// so any year from 1900 to 2125 works offline with nothing typed by hand.
// Tradition: Tamil (Thiru-kanitha) style. Sidereal zodiac, Lahiri (Chitrapaksha) ayanamsa, same as IBI Horoscope.
// Positions: astronomy-engine (MIT, about one arc-minute). Sunrise/sunset: NOAA solar equations (about one minute).
// Times between samples come from 3-point interpolation of sunrise/sunset samples (a few minutes at most).
import * as A from '../lib/astronomy.js';

export const DAY = 864e5;
const norm = (x) => ((x % 360) + 360) % 360;
const w180 = (x) => { x = norm(x); return x > 180 ? x - 360 : x; };
const RAD = Math.PI / 180;
const NAK = 360 / 27;

// ── Lahiri ayanamsa (23°51′25.5″ at J2000 + IAU 2006 general precession), identical to IBI Horoscope ──
export function ayanamsa(ms) {
  const T = (ms - Date.UTC(2000, 0, 1, 12)) / (36525 * DAY);
  return 23.857092 + (5028.796195 * T + 1.1054348 * T * T) / 3600;
}
function bodies(ms) {
  const d = new Date(ms);
  const sun = A.SunPosition(d).elon, moon = A.EclipticGeoMoon(A.MakeTime(d)).lon, ay = ayanamsa(ms);
  return { elong: norm(moon - sun), sunSid: norm(sun - ay), moonSid: norm(moon - ay), yogaSum: norm(moon + sun - 2 * ay) };
}

// ── time zone offset (minutes east of UTC) for a zone at a moment; India is always +330 ──
export function tzOffsetMin(tz, utcMs) {
  if (!tz || tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return 330;
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const p = {}; f.formatToParts(new Date(utcMs)).forEach((x) => { p[x.type] = x.value; });
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
  } catch (e) { return 330; }
}

// ── sunrise / sunset (upper limb, refraction 34′) by the NOAA equations; returns UTC ms ──
function solar(jd) {
  const T = (jd - 2451545) / 36525;
  const L0 = norm(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M * RAD) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M * RAD) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * RAD) * 0.000289;
  const om = 125.04 - 1934.136 * T;
  const lam = L0 + C - 0.00569 - 0.00478 * Math.sin(om * RAD);
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(om * RAD);
  const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lam * RAD));
  const y = Math.tan(eps * RAD / 2) ** 2;
  const eot = 4 / RAD * (y * Math.sin(2 * L0 * RAD) - 2 * e * Math.sin(M * RAD) + 4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) - 0.5 * y * y * Math.sin(4 * L0 * RAD) - 1.25 * e * e * Math.sin(2 * M * RAD));
  return { decl, eot };
}
// y, m (1-12), d = the LOCAL calendar date; returns { rise, set } in UTC ms
export function sunTimes(y, m, d, lat, lon, offMin) {
  const base = Date.UTC(y, m - 1, d) - offMin * 60000;          // local midnight in UTC
  const calc = (guessMs, sign) => {
    let t = guessMs;
    for (let i = 0; i < 2; i++) {
      const jd = t / DAY + 2440587.5, s = solar(jd);
      const cosH = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(s.decl)) - Math.tan(lat * RAD) * Math.tan(s.decl);
      const H = Math.acos(Math.max(-1, Math.min(1, cosH))) / RAD;
      const noonUtcMin = 720 - 4 * lon - s.eot;                    // minutes after 0h UTC of the UTC date
      const utc0 = Date.UTC(y, m - 1, d);
      let tm = utc0 + (noonUtcMin + sign * 4 * H) * 60000;
      while (tm < base) tm += DAY; while (tm >= base + DAY) tm -= DAY; // keep it on the local date
      t = tm;
    }
    return t;
  };
  return { rise: calc(base + 6 * 3600e3, -1), set: calc(base + 18 * 3600e3, 1) };
}

// ── interpolation: 3-point Lagrange on an unwrapped series ──
function lagrange(ts, vs, i, t) {
  const j = Math.max(0, Math.min(ts.length - 3, i - 1));
  const [t0, t1, t2] = [ts[j], ts[j + 1], ts[j + 2]], [v0, v1, v2] = [vs[j], vs[j + 1], vs[j + 2]];
  return v0 * (t - t1) * (t - t2) / ((t0 - t1) * (t0 - t2)) + v1 * (t - t0) * (t - t2) / ((t1 - t0) * (t1 - t2)) + v2 * (t - t0) * (t - t1) / ((t2 - t0) * (t2 - t1));
}
function unwrap(arr) {
  const out = [arr[0]];
  for (let i = 1; i < arr.length; i++) { let v = arr[i]; const p = out[i - 1]; while (v < p - 180) v += 360; while (v > p + 180) v -= 360; out.push(v); }
  return out;
}
// every time the series passes a multiple of `step`; returns [{ t, k }] where k = index of the new part (0..n-1)
function crossings(ts, vs, step, parts) {
  const out = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const a = Math.floor(vs[i] / step), b = Math.floor(vs[i + 1] / step);
    for (let k = a + 1; k <= b; k++) {
      const target = k * step;
      let lo = ts[i], hi = ts[i + 1];
      for (let it = 0; it < 40 && hi - lo > 20e3; it++) { const mid = (lo + hi) / 2; if (lagrange(ts, vs, i, mid) < target) lo = mid; else hi = mid; }
      out.push({ t: (lo + hi) / 2, k: ((k % parts) + parts) % parts });
    }
  }
  return out;
}
// index of the part in force at time t (list sorted by t)
function partAt(list, t) {
  let lo = 0, hi = list.length - 1, ans = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (list[mid].t <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
  return ans;
}
function at(list, t) { const i = partAt(list, t); return i < 0 ? null : { k: list[i].k, start: list[i].t, end: list[i + 1] ? list[i + 1].t : null }; }

// ── Gowri panchangam (Pambu Panchangam table as published by Drik Panchang); index = weekday 0 Sunday ──
// names: A Amirdha, U Uthi, L Laabam, D Dhanam, S Sugam (good) · R Rogam, O Soram, V Visham (bad)
const GOWRI_DAY = ['UARLDSOV', 'AVRLDSOU', 'RLDSOUVA', 'LDSOVUAR', 'DSOUAVRL', 'SOUVARLD', 'OUVARLDS'];
const GOWRI_NIGHT = ['DSOVUARL', 'SOUAVRLD', 'OUVARLDS', 'UARLDSOV', 'AVRLDSOU', 'RLDSOUVA', 'LDSOUVAO'];
export const GOWRI_GOOD = { A: 1, U: 1, L: 1, D: 1, S: 1 };
// day split into 8 parts from sunrise; Rahu, Yamagandam, Kuligai part (1-8) by weekday
const RAHU = [8, 2, 7, 5, 6, 4, 3], YAMA = [5, 4, 3, 2, 1, 7, 6], KULI = [7, 6, 5, 4, 3, 2, 1];
export const SOOLAM = ['W', 'E', 'N', 'N', 'S', 'W', 'E'];
// Vasthu days (Tamil month index, day): Chithirai 10, Vaikasi 21, Aadi 11, Aavani 6, Aippasi 11, Karthigai 8, Thai 12, Maasi 22
const VASTHU = [[0, 10], [1, 21], [3, 11], [4, 6], [6, 11], [7, 8], [9, 12], [10, 22]];
// Subha muhurtham (general guide): marriage nakshatras, good tithis, no Tue/Sat, not in Aadi / Purattasi / Margazhi
const MUH_NAK = new Set([3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26]);
const MUH_TITHI = new Set([1, 2, 4, 6, 9, 10, 12, 16, 17, 19]);
const MUH_BAD_MONTH = new Set([3, 5, 8]);

// ── festival rules ──
// lunar months (amanta): 0 Chaitra … 11 Phalguna. Tamil (solar) months: 0 Chithirai … 11 Panguni. Tithi 0-29 (14 Pournami, 29 Amavasai).
// rel: hindu, muslim, christian, sikh, jain, buddhist, parsi, national. Each rule is calculated for any year:
// greg = fixed date · easter = Gregorian computus ± days · solar = Sun entering a sign (Tamil month/day) ·
// solarNak / solarTithi / lunar = Moon star or tithi from Sun and Moon positions · hijri = Islamic month from the
// new moon and crescent visibility in India (tentative) · parsi = Shahenshahi calendar day (365-day year, no leap day).
export const RELIGIONS = ['hindu', 'muslim', 'christian', 'sikh', 'jain', 'buddhist', 'parsi', 'national'];
export const FESTIVALS = [
  // national and civic
  { id: 'newYear', rel: 'national', r: { greg: [1, 1] }, gov: 'TN IN' },
  { id: 'republic', rel: 'national', r: { greg: [1, 26] }, gov: 'TN IN' },
  { id: 'thiruvalluvar', rel: 'national', r: { solar: [9, 2] }, gov: 'TN' },
  { id: 'ambedkar', rel: 'national', r: { greg: [4, 14] }, gov: 'TN' },
  { id: 'mayDay', rel: 'national', r: { greg: [5, 1] }, gov: 'TN' },
  { id: 'independence', rel: 'national', r: { greg: [8, 15] }, gov: 'TN IN' },
  { id: 'gandhi', rel: 'national', r: { greg: [10, 2] }, gov: 'TN IN' },
  // Hindu
  { id: 'bhogi', rel: 'hindu', r: { solar: [9, 1], add: -1 } },
  { id: 'pongal', rel: 'hindu', r: { solar: [9, 1] }, gov: 'TN' },
  { id: 'uzhavar', rel: 'hindu', r: { solar: [9, 3] }, gov: 'TN' },
  { id: 'thaipusam', rel: 'hindu', r: { solarNak: [9, 7] }, gov: 'TN' },
  { id: 'thaiAmavasai', rel: 'hindu', r: { solarTithi: [9, 29, 'noon'] } },
  { id: 'vasantPanchami', rel: 'hindu', r: { lunar: [10, 4, 'noon'] } },
  { id: 'rathaSaptami', rel: 'hindu', r: { lunar: [10, 6, 'sunrise'] } },
  { id: 'ravidas', rel: 'hindu', r: { lunar: [10, 14, 'sunrise'] } },
  { id: 'maasiMagam', rel: 'hindu', r: { solarNak: [10, 9] } },
  { id: 'shivaratri', rel: 'hindu', r: { lunar: [10, 28, 'midnight'] } },
  { id: 'holikaDahan', rel: 'hindu', r: { lunar: [11, 14, 'holika'] } },
  { id: 'holi', rel: 'hindu', r: { lunar: [11, 14, 'holika'], add: 1 } },
  { id: 'panguniUthiram', rel: 'hindu', r: { solarNak: [11, 11] } },
  { id: 'ugadi', rel: 'hindu', r: { lunar: [0, 0, 'sunrise'] }, gov: 'TN' },
  { id: 'ramaNavami', rel: 'hindu', r: { lunar: [0, 8, 'noon'] } },
  { id: 'hanumanNorth', rel: 'hindu', r: { lunar: [0, 14, 'sunrise'] } },
  { id: 'tamilNewYear', rel: 'hindu', r: { solar: [0, 1] }, gov: 'TN' },
  { id: 'vishu', rel: 'hindu', r: { solar: [0, 1] } },
  { id: 'chithraPournami', rel: 'hindu', r: { solarTithi: [0, 14, 'noon'] } },
  { id: 'akshayaTritiya', rel: 'hindu', r: { lunar: [1, 2, 'sunrise'] } },
  { id: 'vaikasiVisakam', rel: 'hindu', r: { solarNak: [1, 15] } },
  { id: 'rathYatra', rel: 'hindu', r: { lunar: [3, 1, 'sunrise'] } },
  { id: 'guruPurnima', rel: 'hindu', r: { lunar: [3, 14, 'noon'] } },
  { id: 'aadiPerukku', rel: 'hindu', r: { solar: [3, 18] } },
  { id: 'aadiPooram', rel: 'hindu', r: { solarNak: [3, 10, 'sunrise', 'last'] } },
  { id: 'aadiAmavasai', rel: 'hindu', r: { solarTithi: [3, 29, 'noon'] } },
  { id: 'nagPanchami', rel: 'hindu', r: { lunar: [4, 4, 'noon'] } },
  { id: 'rakshaBandhan', rel: 'hindu', r: { lunar: [4, 14, 'sunrise'] } },
  { id: 'krishnaJayanthi', rel: 'hindu', r: { lunar: [4, 22, 'sunrise'] }, gov: 'TN' },
  { id: 'onam', rel: 'hindu', r: { solarNak: [4, 21, 'sunrise', null] } },
  { id: 'vinayagar', rel: 'hindu', r: { lunar: [5, 3, 'noon'] }, gov: 'TN' },
  { id: 'mahalaya', rel: 'hindu', r: { solarTithi: [5, 29, 'noon'] } },
  { id: 'navaratri', rel: 'hindu', r: { lunar: [6, 0, 'sunrise'] } },
  { id: 'durgaAshtami', rel: 'hindu', r: { lunar: [6, 7, 'sunrise'] } },
  { id: 'ayudhaPooja', rel: 'hindu', r: { lunar: [6, 8, 'noon'] }, gov: 'TN' },
  { id: 'vijayadasami', rel: 'hindu', r: { lunar: [6, 9, 'aparahna'] }, gov: 'TN IN' },
  { id: 'valmiki', rel: 'hindu', r: { lunar: [6, 14, 'sunrise'] } },
  { id: 'karvaChauth', rel: 'hindu', r: { lunar: [6, 18, 'moonrise'] } },
  { id: 'dhanteras', rel: 'hindu', r: { lunar: [6, 27, 'sunset'] } },
  { id: 'deepavali', rel: 'hindu', r: { lunar: [6, 28, 'arunodaya'] }, gov: 'TN IN' },
  { id: 'lakshmiPuja', rel: 'hindu', r: { lunar: [6, 29, 'sunset'] } },
  { id: 'govardhan', rel: 'hindu', r: { lunar: [7, 0, 'sunrise'] } },
  { id: 'bhaiDooj', rel: 'hindu', r: { lunar: [7, 1, 'aparahna'] } },
  { id: 'skandaSashti', rel: 'hindu', r: { solarTithi: [6, 5, 'noon'] } },
  { id: 'chhath', rel: 'hindu', r: { lunar: [7, 5, 'sunset'] } },
  { id: 'karthigaiDeepam', rel: 'hindu', r: { solarNak: [7, 2, 'sunset'] } },
  { id: 'vaikuntaEkadasi', rel: 'hindu', r: { solarTithi: [8, 10, 'sunrise'] } },
  { id: 'arudra', rel: 'hindu', r: { solarNak: [8, 5] } },
  { id: 'hanumanJayanthi', rel: 'hindu', r: { solarTithi: [8, 29, 'noon'] } },
  // Christian
  { id: 'epiphany', rel: 'christian', r: { greg: [1, 6] } },
  { id: 'ashWednesday', rel: 'christian', r: { easter: -46 } },
  { id: 'palmSunday', rel: 'christian', r: { easter: -7 } },
  { id: 'maundyThursday', rel: 'christian', r: { easter: -3 } },
  { id: 'goodFriday', rel: 'christian', r: { easter: -2 }, gov: 'TN IN' },
  { id: 'easter', rel: 'christian', r: { easter: 0 } },
  { id: 'ascension', rel: 'christian', r: { easter: 39 } },
  { id: 'pentecost', rel: 'christian', r: { easter: 49 } },
  { id: 'assumption', rel: 'christian', r: { greg: [8, 15] } },
  { id: 'velankanni', rel: 'christian', r: { greg: [9, 8] } },
  { id: 'allSouls', rel: 'christian', r: { greg: [11, 2] } },
  { id: 'christmasEve', rel: 'christian', r: { greg: [12, 24] } },
  { id: 'christmas', rel: 'christian', r: { greg: [12, 25] }, gov: 'TN IN' },
  // Muslim (Hijri month, day). The nights (Shab) are shown on the evening they begin.
  { id: 'islamicNewYear', rel: 'muslim', r: { hijri: [1, 1] }, tentative: true },
  { id: 'muharram', rel: 'muslim', r: { hijri: [1, 10] }, gov: 'TN IN', tentative: true },
  { id: 'miladUnNabi', rel: 'muslim', r: { hijri: [3, 12] }, gov: 'TN IN', tentative: true },
  { id: 'shabEMiraj', rel: 'muslim', r: { hijri: [7, 27], add: -1 }, tentative: true },
  { id: 'shabEBarat', rel: 'muslim', r: { hijri: [8, 15], add: -1 }, tentative: true },
  { id: 'ramadanStart', rel: 'muslim', r: { hijri: [9, 1] }, tentative: true },
  { id: 'shabEQadr', rel: 'muslim', r: { hijri: [9, 27], add: -1 }, tentative: true },
  { id: 'ramzan', rel: 'muslim', r: { hijri: [10, 1] }, gov: 'TN IN', tentative: true },
  { id: 'arafat', rel: 'muslim', r: { hijri: [12, 9] }, tentative: true },
  { id: 'bakrid', rel: 'muslim', r: { hijri: [12, 10] }, gov: 'TN IN', tentative: true },
  // Sikh (SGPC lunar dates; Vaisakhi = Sun entering Aries)
  { id: 'lohri', rel: 'sikh', r: { solar: [9, 1], add: -1 } },
  { id: 'vaisakhi', rel: 'sikh', r: { solar: [0, 1] } },
  { id: 'guruArjan', rel: 'sikh', r: { lunar: [2, 3, 'sunrise'] } },
  { id: 'guruNanak', rel: 'sikh', r: { lunar: [7, 14, 'sunrise'] }, gov: 'IN' },
  { id: 'guruTeghBahadur', rel: 'sikh', r: { greg: [11, 24] } },
  { id: 'guruGobindSingh', rel: 'sikh', r: { lunar: [9, 6, 'sunrise'] } },
  // Jain
  { id: 'mahavir', rel: 'jain', r: { lunar: [0, 12, 'sunrise'] }, gov: 'TN IN' },
  { id: 'paryushan', rel: 'jain', r: { lunar: [5, 3, 'sunrise'], add: -7 } },
  { id: 'samvatsari', rel: 'jain', r: { lunar: [5, 3, 'sunrise'] } },
  { id: 'dasLakshana', rel: 'jain', r: { lunar: [5, 4, 'sunrise'] } },
  { id: 'mahavirNirvan', rel: 'jain', r: { lunar: [6, 29, 'sunset'] } },
  // Buddhist
  { id: 'buddhaPurnima', rel: 'buddhist', r: { lunar: [1, 14, 'noon'] }, gov: 'IN' },
  { id: 'asalha', rel: 'buddhist', r: { lunar: [3, 14, 'noon'] } },
  { id: 'dhammachakra', rel: 'buddhist', r: { greg: [10, 14] } },
  // Parsi (Shahenshahi calendar, used by most Parsis in India)
  { id: 'jamshediNavroz', rel: 'parsi', r: { greg: [3, 21] } },
  { id: 'navroz', rel: 'parsi', r: { parsi: 0 } },
  { id: 'khordadSal', rel: 'parsi', r: { parsi: 5 } }
];

// Official Tamil Nadu Government list where it has been issued (G.O. of 11 Nov 2025 for 2026). It wins over the
// calculation: TN fixes some dates by the Vakya panchangam (Pongal 2026 = 15 Jan) and by moon sighting (Bakrid).
export const OFFICIAL_TN = {
  2026: { bhogi: [1, 14], pongal: [1, 15], thiruvalluvar: [1, 16], uzhavar: [1, 17], bakrid: [5, 28] }
};
const srcOf = (f) => { const r = f.r; return r.greg ? 'fixed' : r.easter != null ? 'computus' : r.solar ? 'solar' : (r.solarNak || r.solarTithi || r.lunar) ? 'lunar' : r.hijri ? 'hijri' : r.parsi != null ? 'parsi' : 'fixed'; };
// Parsi Shahenshahi year: 365 days, no leap day, so Navroz moves one day earlier after every 29 February.
// Anchor: Navroz 1394 Y.Z. = 15 Aug 2024 (16 Aug in 2021-2023). Returns the day of the year (0 = 1 Jan).
function navrozDoy(y) {
  const t = Date.UTC(2024, 7, 15) + (y - 2024) * 365 * DAY;
  return Math.round((t - Date.UTC(y, 0, 1)) / DAY);
}
function easterDate(Y) {
  const a = Y % 19, b = Math.floor(Y / 100), c = Y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}
const hijriJd = (H, M, D) => D + Math.ceil(29.5 * (M - 1)) + (H - 1) * 354 + Math.floor((3 + 11 * H) / 30) + 1948439.5 - 1;

// ── build one Gregorian year for a place: { year, days[], fest Map(dayIndex → [{id,…}]) } ──
const cache = new Map();
export function buildYear(Y, place) {
  const key = Y + '|' + place.lat.toFixed(3) + '|' + place.lon.toFixed(3) + '|' + (place.tz || '');
  if (cache.has(key)) return cache.get(key);
  const t0 = performance.now();
  const PAD_BEFORE = 50, PAD_AFTER = 50;
  const startUtc = Date.UTC(Y, 0, 1) - PAD_BEFORE * DAY;
  const nDays = Math.round((Date.UTC(Y + 1, 0, 1) - Date.UTC(Y, 0, 1)) / DAY) + PAD_BEFORE + PAD_AFTER;
  // all days (local calendar dates) with sunrise/sunset
  const D = [];
  for (let i = 0; i < nDays; i++) {
    const dt = new Date(startUtc + i * DAY), y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    const off = tzOffsetMin(place.tz, Date.UTC(y, m - 1, d, 12));
    const st = sunTimes(y, m, d, place.lat, place.lon, off);
    D.push({ y, m, d, wd: dt.getUTCDay(), off, rise: st.rise, set: st.set, mid0: Date.UTC(y, m - 1, d) - off * 60000 });
  }
  for (let i = 0; i < D.length; i++) { D[i].mid1 = D[i].mid0 + DAY; D[i].nextRise = i + 1 < D.length ? D[i + 1].rise : D[i].rise + DAY; }
  // samples at every sunrise and sunset
  const ts = [], E = [], SS = [], MS = [], YS = [];
  for (const d of D) for (const t of [d.rise, d.set]) { const b = bodies(t); ts.push(t); E.push(b.elong); SS.push(b.sunSid); MS.push(b.moonSid); YS.push(b.yogaSum); }
  const e = unwrap(E), s = unwrap(SS), mo = unwrap(MS), yo = unwrap(YS);
  const karana = crossings(ts, e, 6, 60);          // karana index 0-59; tithi = floor(k/2)
  const tithi = karana.filter((x) => x.k % 2 === 0).map((x) => ({ t: x.t, k: x.k / 2 }));
  const nak = crossings(ts, mo, NAK, 27);
  const moonSign = crossings(ts, mo, 30, 12);
  const yoga = crossings(ts, yo, NAK, 27);
  const sank = crossings(ts, s, 30, 12);
  const dayOf = (t) => { // index of the day whose [rise, nextRise) holds t
    let lo = 0, hi = D.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (D[mid].rise <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  };
  // Tamil (solar) month and day: the month starts on the day of the sankranti if it falls before sunset, else the next day
  for (const c of sank) {
    // first day whose sunset is at or after the sankranti (one at 2 AM belongs to that civil day, after sunset to the next)
    const j = D.findIndex((d) => d.set >= c.t);
    if (j >= 0) c.dayIdx = j;
  }
  for (let i = 0; i < D.length; i++) {
    let last = null;
    for (const c of sank) if (c.dayIdx != null && c.dayIdx <= i) last = c;
    if (last) { D[i].tm = last.k; D[i].td = i - last.dayIdx + 1; }
  }
  // Tamil year (60-year cycle) starts on Chithirai 1
  for (let i = 0; i < D.length; i++) {
    const d = D[i]; if (d.tm == null) continue;
    // Thai, Maasi, Panguni (Jan-Apr) and Margazhi days in January belong to the year that began the previous April
    const startY = (d.tm >= 9 || (d.tm === 8 && d.m <= 2)) ? d.y - 1 : d.y;
    d.ty = (((startY - 1987) % 60) + 60) % 60;
  }
  // lunations (amanta lunar months): named from the Sun's sign at the new moon; a month without a sankranti is adhika
  const newMoons = tithi.filter((x) => x.k === 0).map((x) => x.t);
  const lun = newMoons.map((t) => ({ t, sign: Math.floor(norm(bodies(t).sunSid) / 30) }));
  for (let i = 0; i < lun.length; i++) { lun[i].month = (lun[i].sign + 1) % 12; lun[i].adhika = !!(lun[i + 1] && lun[i + 1].sign === lun[i].sign); }
  // kshaya month (two sankrantis in one lunation, e.g. 1983): that lunation also stands for the month that is dropped
  for (let i = 0; i + 1 < lun.length; i++) if (lun[i + 1].sign === (lun[i].sign + 2) % 12) lun[i].also = (lun[i].sign + 2) % 12;
  const lunOf = (t) => { let r = null; for (const l of lun) if (l.t <= t) r = l; return r; };
  // per-day panchangam at sunrise
  for (let i = 0; i < D.length; i++) {
    const d = D[i];
    d.tithi = at(tithi, d.rise); d.nak = at(nak, d.rise); d.yoga = at(yoga, d.rise); d.karana = at(karana, d.rise); d.moonSign = at(moonSign, d.rise);
    const l = lunOf(d.rise); d.lm = l ? l.month : null; d.adhika = l ? l.adhika : false;
    d.marks = new Set(); d.fest = [];
  }
  // spans of each tithi / nakshatra with the day chosen by a rule
  const spans = (list) => list.map((x, i) => ({ k: x.k, start: x.t, end: list[i + 1] ? list[i + 1].t : x.t + DAY }));
  const tSpans = spans(tithi), nSpans = spans(nak);
  const inSpan = (sp, t) => t >= sp.start && t < sp.end;
  function pickDay(sp, rule) {
    const first = dayOf(sp.start), last = dayOf(sp.end);
    const cand = []; for (let i = Math.max(0, first); i <= last && i < D.length; i++) cand.push(i);
    const point = (i) => {
      const d = D[i];
      switch (rule) {
        case 'sunrise': return d.rise; case 'sunset': return d.set; case 'midnight': return d.mid1;
        case 'arunodaya': return d.rise - 96 * 60000; case 'aparahna': return d.rise + 0.7 * (d.set - d.rise); case 'moonrise': return d.set + 3 * 3600e3; default: return null;
      }
    };
    if (rule === 'holika') {
      // Holika Dahan (Drik rules): Purnima at pradosh (sunset). Bhadra (Vishti) = first half of Purnima. If Bhadra lasts
      // past midnight and Purnima on the next day lasts beyond 3 prahars (3/4 of daytime), the next evening is chosen
      // (2026: 3 March). Otherwise the first evening, after Bhadra ends (2025: 13 March).
      const i1 = cand.find((i) => inSpan(sp, D[i].set));
      if (i1 == null) return dayOf((sp.start + sp.end) / 2);
      const d2 = D[i1 + 1]; if (!d2) return i1;
      if (sp.end > d2.set) return i1 + 1;
      const bhadraEnd = sp.start + (sp.end - sp.start) / 2;
      if (bhadraEnd > D[i1].mid1 && sp.end >= d2.rise + 0.75 * (d2.set - d2.rise)) return i1 + 1;
      return i1;
    }
    if (rule === 'noon') {
      let best = -1, bestOv = 0;
      for (const i of cand) { const ov = Math.min(D[i].set, sp.end) - Math.max(D[i].rise, sp.start); if (ov > bestOv) { bestOv = ov; best = i; } }
      return best >= 0 ? best : dayOf((sp.start + sp.end) / 2);
    }
    for (const i of cand) if (inSpan(sp, point(i))) return i;
    return dayOf((sp.start + sp.end) / 2);     // kshaya: the tithi never touches the rule moment
  }
  const tithiDays = (k, rule) => tSpans.filter((sp) => sp.k === k).map((sp) => ({ i: pickDay(sp, rule), sp })).filter((x) => x.i >= 0);
  const nakDays = (k, rule) => nSpans.filter((sp) => sp.k === k).map((sp) => ({ i: pickDay(sp, rule), sp })).filter((x) => x.i >= 0);

  // panchangam marks
  const mark = (arr, name) => arr.forEach((x) => D[x.i] && D[x.i].marks.add(name));
  mark(tithiDays(29, 'noon'), 'amavasai');
  mark(tithiDays(14, 'noon'), 'pournami');
  mark(tithiDays(12, 'sunset'), 'pradosham'); mark(tithiDays(27, 'sunset'), 'pradosham');
  mark(tithiDays(10, 'sunrise'), 'ekadasi'); mark(tithiDays(25, 'sunrise'), 'ekadasi');
  mark(tithiDays(18, 'moonrise'), 'sankatahara');
  mark(tithiDays(5, 'sunrise'), 'shashti');
  mark(tithiDays(28, 'midnight'), 'shivaratri');
  mark(nakDays(2, 'sunrise'), 'kiruthigai');
  for (const d of D) {
    if (d.tm != null && VASTHU.some(([m, dd]) => m === d.tm && dd === d.td)) d.marks.add('vasthu');
    if (d.tm != null && !MUH_BAD_MONTH.has(d.tm) && d.wd !== 2 && d.wd !== 6 && d.tithi && MUH_TITHI.has(d.tithi.k) && d.nak && MUH_NAK.has(d.nak.k) && !d.adhika) d.marks.add('muhurtham');
  }

  // festivals
  const inYear = (i) => D[i] && D[i].y === Y;
  const add = (i, f, extra) => { if (i >= 0 && inYear(i)) D[i].fest.push(Object.assign({ id: f.id, rel: f.rel, src: srcOf(f), gov: f.gov || '', tentative: !!f.tentative }, extra || {})); };
  const idxOf = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - startUtc) / DAY);
  const nearPhase = (i, rule, ph) => { const t = rule === 'sunset' ? D[i].set : D[i].rise; const tt = at(tithi, t); return tt ? Math.min(Math.abs(tt.k - ph), 30 - Math.abs(tt.k - ph)) : 99; };
  for (const f of FESTIVALS) {
    const r = f.r, plus = r.add || 0;
    if (r.greg) add(idxOf(Y, r.greg[0], r.greg[1]), f);
    else if (r.solar) { D.forEach((d, i) => { if (d.tm === r.solar[0] && d.td === r.solar[1]) add(i + plus, f); }); }
    else if (r.solarNak) {
      // [Tamil month, nakshatra, rule, phase]: phase 14 = the one that falls with that month's full moon (Thaipusam,
      // Maasi Magam, Panguni Uthiram, Vaikasi Visakam, Karthigai Deepam, Arudra); 'last' = the later one when the month
      // has two (Aadi Pooram: 2026 = 14 Aug, not 18 Jul); a number = nearest that tithi; null = the first one (Onam).
      const [tm, k, rule = 'sunrise', phase = 14] = r.solarNak;
      const cands = nakDays(k, rule).map((x) => x.i).filter((i) => D[i].tm === tm);
      const byMonth = new Map();
      for (const i of cands) { const gk = D[i].y + ':' + tm + ':' + (D[i].m >= 6 || tm < 9 ? 0 : 1); (byMonth.get(gk) || byMonth.set(gk, []).get(gk)).push(i); }
      for (const list of byMonth.values()) {
        let best = list[0];
        if (phase === 14) {
          const full = D.map((d, i) => i).filter((i) => D[i].marks.has('pournami') && D[i].tm === tm && list.some((c) => Math.abs(c - i) <= 3));
          if (full.length) best = list.reduce((a, b) => (Math.abs(b - full[0]) < Math.abs(a - full[0]) ? b : a));
          else best = list.slice().sort((a, b) => nearPhase(a, rule, 14) - nearPhase(b, rule, 14))[0];
        } else if (phase === 'last') best = list[list.length - 1];
        else if (phase != null) best = list.slice().sort((a, b) => nearPhase(a, rule, phase) - nearPhase(b, rule, phase))[0];
        add(best + plus, f);
      }
    } else if (r.solarTithi) {
      const [tm, k, rule] = r.solarTithi;
      for (const x of tithiDays(k, rule)) if (D[x.i].tm === tm) add(x.i + plus, f);
    } else if (r.lunar) {
      const [lm, k, rule] = r.lunar;
      for (const x of tithiDays(k, rule)) { const l = lunOf(x.sp.start); if (l && (l.month === lm || l.also === lm) && !l.adhika) add(x.i + plus, f); }
    } else if (r.easter != null) { const [m, d] = easterDate(Y); add(idxOf(Y, m, d) + r.easter, f); }
    else if (r.hijri) { for (const i of hijriDays(Y, r.hijri[0], r.hijri[1], D, startUtc, place)) add(i + plus, f); }
    else if (r.parsi != null) { for (const y of [Y - 1, Y]) add(idxOf(y, 1, 1) + navrozDoy(y) + r.parsi, f); }
  }
  // official dates: move the festival to the listed date and mark the year's TN holidays as official
  const off = OFFICIAL_TN[Y];
  if (off) {
    for (const [id, md] of Object.entries(off)) {
      D.forEach((d) => { d.fest = d.fest.filter((x) => x.id !== id); });
      const f = FESTIVALS.find((x) => x.id === id), i = idxOf(Y, md[0], md[1]);
      if (f && D[i]) D[i].fest.push({ id, rel: f.rel, src: 'official', gov: f.gov || '', tentative: false });
    }
    D.forEach((d) => d.fest.forEach((x) => { if (x.gov.includes('TN')) { x.official = true; x.tentative = false; x.src = 'official'; } }));
  }
  const out = { year: Y, place, days: D, startUtc, first: idxOf(Y, 1, 1), tithi, nak, yoga, karana, moonSign, ms: Math.round(performance.now() - t0) };
  cache.set(key, out);
  if (cache.size > 12) cache.delete(cache.keys().next().value);
  return out;
}

// Islamic dates (tentative: India follows local moon sighting). A month starts the day after the first evening on which
// the new crescent is visible by Yallop's test (NAO Technical Note 69): q > 0.1 at the "best time" (sunset + 4/9 of the
// Moon's lag). Checked against 29 Indian month starts 2019-2026 (Ramadan, Eid, Bakrid, Muharram, Milad): all match
// from Chennai and Mumbai.
function crescentQ(obs, set) {
  const ms = A.SearchRiseSet(A.Body.Moon, obs, -1, A.MakeTime(new Date(set - 3 * 3600e3)), 1);
  if (!ms) return -9;
  const lag = (ms.date.getTime() - set) / 60000;
  if (lag <= 0) return -9;
  const tb = A.MakeTime(new Date(set + lag * 4 / 9 * 60000));
  const se = A.Equator(A.Body.Sun, tb, obs, true, true), me = A.Equator(A.Body.Moon, tb, obs, true, true);
  const arcv = A.Horizon(tb, obs, me.ra, me.dec, null).altitude - A.Horizon(tb, obs, se.ra, se.dec, null).altitude;
  const arcl = A.AngleBetween(se.vec, me.vec) * Math.PI / 180;
  const sd = Math.asin(1737.4 / (me.dist * 149597870.7)) * 180 / Math.PI * 60;
  const W = sd * (1 - Math.cos(arcl));
  return (arcv - (11.8371 - 6.3226 * W + 0.7319 * W * W - 0.1018 * W * W * W)) / 10;
}
function hijriDays(Y, M, Dd, D, startUtc, place) {
  const out = [], H0 = Math.floor((Y - 622) * 33 / 32) + 1;
  const obs = new A.Observer(place.lat, place.lon, 0);
  for (let H = H0 - 2; H <= H0 + 2; H++) {
    const tab = (hijriJd(H, M, 1) - 2440587.5) * DAY;
    if (tab < Date.UTC(Y, 0, 1) - 40 * DAY || tab > Date.UTC(Y + 1, 0, 1) + 10 * DAY) continue;
    const ph = A.SearchMoonPhase(0, A.MakeTime(new Date(tab - 5 * DAY)), 10);
    if (!ph) continue;
    const conj = ph.date.getTime();
    const i = D.findIndex((d) => d.set > conj);
    if (i < 0) continue;
    let first = -1;
    for (let k = 0; k < 4 && i + k < D.length; k++) if (crescentQ(obs, D[i + k].set) > 0.1) { first = i + k + 1; break; }
    if (first < 0) first = i + 2;
    const idx = first + Dd - 1;
    if (D[idx] && D[idx].y === Y) out.push(idx);
  }
  return out;
}

// ── one day in full detail (times of the day, Gowri slots, transitions) ──
export function dayDetail(Yd, i) {
  const D = Yd.days, d = D[i], len = (d.set - d.rise) / 8, nlen = (d.nextRise - d.set) / 8;
  const part = (n) => ({ start: d.rise + (n - 1) * len, end: d.rise + n * len });
  const gDay = GOWRI_DAY[d.wd].split('').map((c, j) => ({ c, start: d.rise + j * len, end: d.rise + (j + 1) * len }));
  const gNight = GOWRI_NIGHT[d.wd].split('').map((c, j) => ({ c, start: d.set + j * nlen, end: d.set + (j + 1) * nlen }));
  const rahu = part(RAHU[d.wd]), yama = part(YAMA[d.wd]), kuli = part(KULI[d.wd]);
  const mu = (d.set - d.rise) / 15, abhijit = { start: d.rise + 7 * mu, end: d.rise + 8 * mu };
  // nalla neram: good Gowri slots of the day, minus Rahu Kalam and Yamagandam
  const nalla = [];
  for (const g of gDay) {
    if (!GOWRI_GOOD[g.c]) continue;
    let segs = [[g.start, g.end]];
    for (const bad of [rahu, yama]) segs = segs.flatMap(([a, b]) => (bad.end <= a || bad.start >= b) ? [[a, b]] : [[a, bad.start], [bad.end, b]].filter(([x, y]) => y - x > 10 * 60000));
    for (const [a, b] of segs) { const last = nalla[nalla.length - 1]; if (last && Math.abs(last.end - a) < 60000) last.end = b; else nalla.push({ start: a, end: b }); }
  }
  // all transitions during the day (sunrise to next sunrise)
  const within = (list) => { const out = []; const s = partAt(list, d.rise); for (let j = Math.max(0, s); j < list.length && list[j].t < d.nextRise; j++) { const x = list[j]; out.push({ k: x.k, start: Math.max(x.t, list[j].t), end: list[j + 1] ? list[j + 1].t : null }); } return out; };
  let moon = null;
  try {
    const obs = new A.Observer(Yd.place.lat, Yd.place.lon, 0);
    const r = A.SearchRiseSet(A.Body.Moon, obs, +1, A.MakeTime(new Date(d.mid0)), 1), s = A.SearchRiseSet(A.Body.Moon, obs, -1, A.MakeTime(new Date(d.mid0)), 1);
    moon = { rise: r && r.date.getTime() < d.mid1 ? r.date.getTime() : null, set: s && s.date.getTime() < d.mid1 ? s.date.getTime() : null };
  } catch (e) { moon = { rise: null, set: null }; }
  const chandrashtamam = within(Yd.moonSign).map((x) => ({ rasi: (x.k + 5) % 12, start: x.start, end: x.end }));
  return {
    d, rahu, yama, kuli, abhijit, gDay, gNight, nalla, moon,
    tithis: within(Yd.tithi), naks: within(Yd.nak), yogas: within(Yd.yoga), karanas: within(Yd.karana), moonSigns: within(Yd.moonSign), chandrashtamam,
    soolam: SOOLAM[d.wd]
  };
}

// local wall-clock parts for a UTC ms, using the day's offset
export function wall(ms, offMin) { const t = new Date(ms + offMin * 60000); return { h: t.getUTCHours(), m: t.getUTCMinutes(), y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate() }; }
