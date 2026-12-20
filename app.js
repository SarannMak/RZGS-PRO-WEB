/* RZGS-PRO Control, the web app (rzgspro.com/app).
   11 Dec 2026, the owner: "copy all the new app ui ux to our web app". The screens, parts and motion of the phone app
   (D:/rzgs-app): Balance, Chart, Bot, History and Settings, pages with a back arrow, pop-ups from the bottom, in the
   website's light or dark look, moving like the website. The server, the commands and every rule are those of the web
   app before it; that file is kept in "8 Old versions (do not use)/Web app before the phone-app look (11 Dec 2026)".
   The phone never talks to MT5. It talks to the server; the bot reports there every second and picks up the commands
   left for it. Inside Telegram it runs as the bot's app (its back button, its colours, no swipe-to-close on the chart). */
(() => {
'use strict';

/* ================================================================ the server */
const SERVER = 'https://zaziizzsbytkdlatoutv.supabase.co/rest/v1/rpc/';
const APIKEY = 'sb_publishable_ojfdWkyt22zlG0Uz_CUd4w_IufedKpK';
const OFFLINE_AFTER = 15;              // seconds without a report = bot offline
const MAX_BARS = 180;                  // the chart goes back 3 hours (one-minute bars kept by the server)
const APP_NAME = 'RZGS-PRO web app';
const LIME = '#84cc16';                // the website's live dots
const TELEGRAM_GROUP = 'https://t.me/+NvCIdtTmMIViMjg9';

class HttpError extends Error { constructor(status) { super('HTTP ' + status); this.status = status; } }
async function rpc(fn, args) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(SERVER + fn, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: APIKEY },
      body: JSON.stringify(args || {}),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new HttpError(r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

/* ================================================================ small helpers */
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} },
};
const tg = window.Telegram && Telegram.WebApp && Telegram.WebApp.initData ? Telegram.WebApp : null;
const tgAtLeast = (v) => { try { return !!(tg && tg.isVersionAtLeast && tg.isVersionAtLeast(v)); } catch (e) { return false; } };

// Logged in on the website on this device. Since 15 Dec 2026 the dashboard is in the app ("My account"), so the way
// back for them is that page, and the website's home page for anyone else.
const siteIn = !!store.get('sb-zaziizzsbytkdlatoutv-auth-token');
const siteBack = './';

/* ---------------------------------------------------------------- money, prices, times (as the phone app writes them) */
const MINUS = '\u2212';
function grouped(n, digits = 2) {
  const [i, f] = Math.abs(Number(n) || 0).toFixed(digits).split('.');
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f ? '.' + f : '');
}
const usd = (v, d = 2) => (v < -0.004 ? MINUS : '') + '$' + grouped(v, d);                  // "$1,842.56", a loss "−$39.50"
const signedUsd = (v, d = 2) => (v >= -0.004 ? '+' : MINUS) + '$' + grouped(v, d);         // "+$22.50" / "−$39.50"
const percent = (v, d = 2) => (v < 0 ? MINUS : '') + Math.abs(v).toFixed(d) + '%';
const price = (v, d = 3) => grouped(v, d);                                                  // "4,121.350"
const lots = (v) => (Number(v) || 0).toFixed(2);
function ago(sec) {
  if (sec == null) return 'never';
  if (sec < 60) return sec + 's ago';
  if (sec < 3600) return Math.floor(sec / 60) + 'm ago';
  return Math.floor(sec / 3600) + 'h ago';
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const two = (n) => (n < 10 ? '0' : '') + n;
/** a time today is "20:03:35", an older one "21 Oct 20:03" */
function when(t) {
  const d = new Date(t), now = new Date(), time = two(d.getHours()) + ':' + two(d.getMinutes());
  const same = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  return same ? time + ':' + two(d.getSeconds()) : d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + time;
}
/** "WAITING FOR BOT" -> "Waiting for bot" */
const sentence = (s) => { const t = String(s || '').trim().toLowerCase(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
const FMT = { usd: (v) => usd(v), signed: (v) => signedUsd(v) };

const ICONS = {
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  candles: '<path d="M9 5v4"/><rect width="4" height="6" x="7" y="9" rx="1"/><path d="M9 15v2"/><path d="M17 3v2"/><rect width="4" height="8" x="15" y="5" rx="1"/><path d="M17 13v3"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
  chevRight: '<path d="m9 18 6-6-6-6"/>',
  chevDown: '<path d="m6 9 6 6 6-6"/>',
  chevUp: '<path d="m18 15-6-6-6 6"/>',
  chevsRight: '<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11"/>',
  layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
  play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
  xCircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  line: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  timer: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  calc: '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  logout: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  palette: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  sliders: '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>',
  dollar: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
  grid: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/>',
  listOrdered: '<path d="M11 5h10"/><path d="M11 12h10"/><path d="M11 19h10"/><path d="M4 4h1v5"/><path d="M4 9h2"/><path d="M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  scale: '<path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  shieldAlert: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  waves: '<path d="M2 12q2.5 2 5 0t5 0 5 0 5 0"/><path d="M2 19q2.5 2 5 0t5 0 5 0 5 0"/><path d="M2 5q2.5 2 5 0t5 0 5 0 5 0"/>',
  coins: '<path d="M13.744 17.736a6 6 0 1 1-7.48-7.48"/><path d="M15 6h1v4"/><path d="m6.134 14.768.866-.5 2 3.464"/><circle cx="16" cy="8" r="6"/>',
  moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  minusCircle: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>',
  devices: '<path d="M10 14v4"/><path d="M18 5a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h7"/><path d="M7 18h4"/><rect x="15" y="9" width="7" height="12" rx="2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  message: '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>',
  send: '<path d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z"/><path d="M20.7 3.3 9.34 14.66"/>',
  fileText: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  badge: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76"/><path d="m16 9-5.5 5.5L8 12"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  cpu: '<path d="M12 20v2"/><path d="M12 2v2"/><path d="M17 20v2"/><path d="M17 2v2"/><path d="M2 12h2"/><path d="M2 17h2"/><path d="M2 7h2"/><path d="M20 12h2"/><path d="M20 17h2"/><path d="M20 7h2"/><path d="M7 20v2"/><path d="M7 2v2"/><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
  hash: '<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>',
  link: '<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" x2="16" y1="12" y2="12"/>',
  trending: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  notebook: '<path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9.5 8h5"/><path d="M9.5 12H16"/><path d="M9.5 16H14"/>',
  search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  zap: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
  hexagon: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16"/>',
  gridView: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  rowView: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  gift: '<path d="M12 7v14"/><path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"/><rect x="3" y="7" width="18" height="4" rx="1"/>',
  calendarCheck: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="m9 15 2 2 4-4"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  menu: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
  crosshair: '<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/>',
  arrowUpDown: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
  ellipsis: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  circleDollarSign: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
  sortDown: '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/>',
  sortUp: '<path d="m3 8 4-4 4 4"/><path d="M7 4v16"/><path d="M11 12h4"/><path d="M11 16h7"/><path d="M11 20h10"/>',
  calendarDays: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>',
  report: '<path d="M13 17V9"/><path d="M18 17V5"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M8 17v-3"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
};


/** a line icon (Lucide, as in the phone app) */
function ic(name, size = 22, sw = 1.75, cls = '') {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

/* ================================================================ this phone's own choices (kept here, never sent) */
// The keys of the web app before (rz_chart, rz_hist, rz_range, rz_logtab, rz_show, rzgs_app_theme) are kept, so nobody
// loses a choice. Neon dark unless Light or the phone's own setting was chosen (12 Dec 2026: neon dark is the first look;
// the phone's setting is kept as 'system' now, as no choice at all means neon dark).
const prefs = (() => {
  const p = {
    theme: ['light', 'dark', 'system'].includes(store.get('rzgs_app_theme')) ? store.get('rzgs_app_theme') : 'dark',
    chartType: store.get('rz_chart') === 'line' ? 'line' : 'candle',
    chartTf: ['M1', 'M5', 'M15'].includes(store.get('rz_tf')) ? store.get('rz_tf') : 'M1',
    chartHist: store.get('rz_hist') !== 'off',
    // what the chart shows (Chart settings, 11 Dec 2026); before, one switch said it for every line (rz_levels)
    chartPositions: store.get('rz_c_pos') ? store.get('rz_c_pos') !== 'off' : store.get('rz_levels') !== 'off',
    chartBasket: store.get('rz_c_basket') ? store.get('rz_c_basket') !== 'off' : store.get('rz_levels') !== 'off',
    chartGrid: store.get('rz_c_grid') ? store.get('rz_c_grid') !== 'off' : store.get('rz_levels') !== 'off',
    chartColors: { theme: 'app', up: null, down: null, hollow: true },
    logShow: { tp: true, basket: true, risk: true, cool: true },
    range: ['week', 'last', 'month', 'all'].includes(store.get('rz_range')) ? store.get('rz_range') : 'week',
    // History (12 Dec 2026): what it lists, which side, the order, the period (the Report shows the same period)
    histKind: ['pos', 'basket', 'all'].includes(store.get('rz_h_kind')) ? store.get('rz_h_kind') : 'all',
    histSide: ['all', 'buy', 'sell'].includes(store.get('rz_h_side')) ? store.get('rz_h_side') : 'all',
    histSort: ['time', 'profit', 'volume', 'trades'].includes(store.get('rz_h_sort')) ? store.get('rz_h_sort') : 'time',
    histDir: store.get('rz_h_dir') === 'asc' ? 'asc' : 'desc',
    histRange: ['today', 'week', 'month', 'all'].includes(store.get('rz_h_range')) ? store.get('rz_h_range') : 'today',
    logTab: ['all', 'tp', 'basket', 'risk'].includes(store.get('rz_logtab')) ? store.get('rz_logtab') : 'all',
    toolsView: store.get('rz_tools') === 'grid' ? 'grid' : 'row',
  };
  try { Object.assign(p.logShow, JSON.parse(store.get('rz_show') || '{}')); } catch (e) {}
  try { Object.assign(p.chartColors, JSON.parse(store.get('rz_chart_colors') || '{}')); } catch (e) {}
  return p;
})();
function setPref(k, v) {
  prefs[k] = v;
  if (k === 'theme') store.set('rzgs_app_theme', v);
  else if (k === 'chartType') store.set('rz_chart', v);
  else if (k === 'chartTf') store.set('rz_tf', v);
  else if (k === 'chartHist') store.set('rz_hist', v ? null : 'off');
  else if (k === 'chartPositions') store.set('rz_c_pos', v ? 'on' : 'off');
  else if (k === 'chartBasket') store.set('rz_c_basket', v ? 'on' : 'off');
  else if (k === 'chartGrid') store.set('rz_c_grid', v ? 'on' : 'off');
  else if (k === 'chartColors') store.set('rz_chart_colors', JSON.stringify(v));
  else if (k === 'logShow') store.set('rz_show', JSON.stringify(v));
  else if (k === 'range') store.set('rz_range', v);
  else if (/^hist/.test(k)) store.set({ histKind: 'rz_h_kind', histSide: 'rz_h_side', histSort: 'rz_h_sort', histDir: 'rz_h_dir', histRange: 'rz_h_range' }[k], v);
  else if (k === 'logTab') store.set('rz_logtab', v);
  else if (k === 'toolsView') store.set('rz_tools', v);
}

/* ================================================================ what the server sends about the bot */
const EMPTY = {
  status: 'WAITING FOR BOT', tone: 'off', paused: false, finish: false, cooldown: 0, cooldownSec: 20, risk: 0,
  balance: 0, equity: 0, dayProfit: 0, floating: 0, drawdown: 0, trades: 0, cycles: 0, tpHits: 0, baskets: 0, maxDD: 0,
  buy: { count: 0, lots: 0, profit: 0 }, sell: { count: 0, lots: 0, profit: 0 }, mode: 'basic', cMode: 'basic', smart: false,
  sSteps: 0, sMax: 3, level: 0, maxLevels: 15, nextLot: 0.01, nextUp: 0, nextDn: 0, bid: 0, basketTarget: 0.10,
  bars: [], barTf: 'M1', license: '-', licTone: 'good', positions: [], days: [0, 0, 0, 0, 0, 0, 0],
  cfg: { tpPts: 0, gridPts: 0, pt: 0.001, basket: 0, cooldown: 0, maxLevels: 15, lots: [0.01], highStart: 0.01, highMult: 1.5,
         asym: true, reset: true, maxLots: 0, eqStop: 0, target: 0, pv: 100, tpMode: 'points' },
};
function withDefaults(st) {
  const s = Object.assign({}, EMPTY, st);
  s.cfg = Object.assign({}, EMPTY.cfg, st.cfg || {});
  return s;
}

/* ================================================================ the app's state */
const app = {
  token: store.get('rz_token'), account: store.get('rz_account') || '', symbol: '',
  demo: false, S: null, age: null, online: false, netErr: false, devices: null,
  events: [], kindEvents: {}, oldBars: [], polled: false,
};
let savedAccount = app.account;              // the account of the real login on this phone (the demo never replaces it)
// The MT5 accounts logged in on this phone (the owner, 14 Dec 2026: "click on the profile on the home screen: add another
// account or switch account"), for VIP's up to 5 accounts or anyone with more than one bot. Each keeps its own login;
// the one in use is rz_token / rz_account, as before. The list keeps the order they were added in.
const ACCOUNTS_MAX = 10;
function savedAccounts() {
  let list = [];
  try { list = JSON.parse(store.get('rz_accounts') || '[]'); } catch (e) {}
  list = Array.isArray(list) ? list.filter((a) => a && /^[0-9]{1,18}$/.test(String(a.account)) && a.token) : [];
  if (app.token && app.account && !app.demo && !list.some((a) => String(a.account) === String(app.account))) {
    list.push({ account: String(app.account), token: app.token, symbol: app.symbol || '' });
  }
  return list;
}
function keepAccounts(list) { store.set('rz_accounts', list.length ? JSON.stringify(list.slice(0, ACCOUNTS_MAX)) : null); }
function rememberAccount() {
  if (app.demo || !app.token || !app.account) return;
  const list = savedAccounts();
  const i = list.findIndex((a) => String(a.account) === String(app.account));
  const mine = { account: String(app.account), token: app.token, symbol: app.symbol || (i >= 0 ? list[i].symbol : '') || '' };
  if (i >= 0) list[i] = mine; else list.push(mine);
  keepAccounts(list);
}
function forgetAccount(acc) { keepAccounts(savedAccounts().filter((a) => String(a.account) !== String(acc))); }
const otherAccounts = () => savedAccounts().filter((a) => app.demo || String(a.account) !== String(app.account));
let adding = false;                          // logging in one more account; Back goes to the one in use
// working values that change every second but no screen draws directly
let evTop = null, barKey = null, botBars = null, lite = true, polling = false;
const waiting = new Map();
const ownBars = [];                          // 15-second bars built here for an older bot that sends none
const kindAt = {};
let oldBarsAt = 0, oldBarsBusy = false, demoTick = 0;
function resetWorking() {
  evTop = null; barKey = null; botBars = null; lite = true; polling = false;
  waiting.clear(); ownBars.length = 0; oldBarsAt = 0; oldBarsBusy = false; demoTick = 0;
  for (const k of Object.keys(kindAt)) delete kindAt[k];
}
const view = () => app.S || EMPTY;

/* ================================================================ the rules of the bot (as the web app and the phone app say them) */
/** the lot of grid level l (0 = the first pair) in the mode the bot runs */
function lotAt(s, l) {
  const c = s.cfg;
  if (s.mode === 'high') return Math.max(0.01, Math.round(c.highStart * Math.pow(c.highMult, l) * 100 + 1e-9) / 100);
  if (s.mode === 'vip' && c.vipLots && c.vipLots.length) return c.vipLots[Math.min(l, c.vipLots.length - 1)] || 0.01;
  return c.lots[Math.min(l, c.lots.length - 1)] || 0.01;
}
/** the Vip cooldown after level n opens, in seconds (cfg.vipWait: L1 first) */
const vipWaitAt = (c, n) => Number(c.vipWait[Math.min(n, c.vipWait.length) - 1]) || 0;
/** 85 -> "1 min 25 s" */
function waitText(sec) {
  const m = Math.floor(sec / 60), r = Math.round(sec % 60);
  return sec > 0 ? [m ? m + ' min' : '', r ? r + ' s' : ''].filter(Boolean).join(' ') : 'No wait';
}
/** the deepest level that opens with this max total lots */
function lotsReach(s, max) {
  const c = s.cfg;
  let hold = 0, last = 0;
  for (let n = 1; n <= c.maxLevels; n++) {
    const lot = lotAt(s, n - 1);
    hold += lot;
    if (max > 0 && hold + (c.asym ? lotAt(s, 0) : lot) > max + 1e-9) break;
    last = n;
  }
  return last;
}
/** under each open trade: its take profit, or with the VIP bot its countdown */
function positionNote(p, c, digits) {
  if (typeof p.vip === 'number') {
    if (p.vip < 0) return { text: 'VIP TP: ' + signedUsd(c.vipProfit || 0.1) + ' for ' + (c.vipSec || 5) + ' s' };
    return { text: p.vip > 0 ? 'VIP TP in ' + p.vip + ' s' : 'VIP TP now', good: true };
  }
  return { text: p.tp ? 'TP ' + price(p.tp, digits) : 'Waits for the basket' };
}
const RISK = [{ text: 'Safe', tone: 'good' }, { text: 'Warning', tone: 'warn' }, { text: 'High risk', tone: 'bad' }];
/** the bot's state in words: status, link, level, next entry, the ring */
function statusView() {
  const S = app.S, s = S || EMPTY, d = s.dig != null ? s.dig : 3, online = app.online, age = app.age;
  const status = !S ? 'Waiting for bot' : online ? sentence(s.status) : 'Bot offline';
  const tone = !S ? 'off' : online ? s.tone : 'bad';
  const link = app.netErr ? 'No internet' : online ? 'Live' : S ? 'Offline ' + ago(age).replace(' ago', '') : 'No bot';
  const linkTone = app.netErr ? 'warn' : online ? 'good' : 'bad';
  const flat = !s.positions.length, risk = RISK[s.risk] || RISK[0];
  let frac, big, sub;
  if (flat && s.cooldown > 0) { frac = Math.min(1, s.cooldown / Math.max(1, s.cooldownSec)); big = s.cooldown > 99 ? Math.ceil(s.cooldown / 60) + 'm' : s.cooldown + 's'; sub = 'Cooldown'; }
  else if (flat) { frac = s.paused ? 1 : 0; big = s.paused ? 'II' : '--'; sub = s.paused ? 'Paused' : 'Ready'; }
  else if (s.smart) { frac = s.sSteps / Math.max(1, s.sMax); big = 'S' + (s.sSteps + 1); sub = 'Smart grid'; }
  else { frac = s.level / Math.max(1, s.maxLevels); big = 'L' + s.level; sub = 'of ' + s.maxLevels; }
  let next;
  if (!S) next = 'Turn on App link in MT5';
  else if (!online) next = 'Last report ' + ago(age);
  else if (flat) next = s.paused || s.finish ? '-' : s.cooldown > 0 ? 'New cycle in ' + s.cooldown + 's' : 'New cycle';
  else if (s.smart && s.nextUp) next = '▲ ' + price(s.nextUp, d) + '  ▼ ' + price(s.nextDn, d);
  else if (s.nextUp) next = '▲ ' + price(s.nextUp, d) + ' (' + Number(s.nextLot).toFixed(2) + ')';
  else if (s.nextDn) next = '▼ ' + price(s.nextDn, d) + ' (' + Number(s.nextLot).toFixed(2) + ')';
  else next = 'Waiting for TP or basket';
  const meta = !S ? '' : !online ? 'Last report ' + ago(age)
    : (flat ? (s.cooldown > 0 ? 'Cooldown' : 'No open trades') : s.smart ? 'Smart step ' + (s.sSteps + 1) : 'Level ' + s.level) +
      ' · Risk ' + risk.text.toLowerCase();
  return { status, tone, link, linkTone, meta, next, risk, ring: { frac: Math.min(1, frac), big, sub }, flat };
}
/** "Basic", "Smart", "VIP", "High risk"; while trades are open, the mode of the running cycle and the next one */
function modeText(s) {
  const flat = !s.positions.length, run = flat ? s.mode : s.cMode;
  const nm = (m) => (m === 'high' ? 'High risk' : m === 'vip' ? 'VIP' : sentence(m));
  return nm(run) + (!flat && s.mode !== s.cMode ? ' (next: ' + nm(s.mode) + ')' : '');
}
/** the third mode key: VIP on a VIP bot; a locked VIP on Free and Elite bots; "Risk" for an older bot still in High risk */
const modeSlot = (m) => (m === 'vip' ? 'high' : m);
function thirdModeLook() { const S = app.S; if (!S || (S.cfg && S.cfg.vip === true)) return 'vip'; return S.mode === 'high' ? 'risk' : 'lock'; }
/** gold trading sessions now (UTC hours) */
function sessionsNow() {
  const h = new Date().getUTCHours(), inS = (a, b) => (a < b ? h >= a && h < b : h >= a || h < b);
  return { asia: inS(23, 8), london: inS(7, 16), newYork: inS(12, 21) };
}

/* ---------------------------------------------------------------- closed profit by period */
const RANGES = [{ key: 'week', label: 'This week' }, { key: 'last', label: 'Last week' }, { key: 'month', label: 'Month' }, { key: 'all', label: 'All time' }];
const dateLabel = (sec) => { const d = new Date(sec * 1000); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; };
function reportSeries(s, range) {
  const r = s.rep;
  if (!r || !Array.isArray(r.d14) || !Array.isArray(r.wk) || !r.wk.length) {
    if (range !== 'week') {
      return { title: { last: 'Closed profit last week', month: 'Closed profit a week, last 5 weeks', all: 'Closed profit since the start' }[range],
               vals: [], labels: [], now: -1, unit: range === 'last' ? 'day' : 'week', old: true, empty: true };
    }
    const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], today = new Date().getDay(), vals = s.days.slice(0, 7);
    return { title: 'Closed profit, last 7 days', vals, labels: vals.map((v, i) => (i === 6 ? 'Today' : names[(today + i + 1) % 7])), now: 6, unit: 'day', old: true };
  }
  const wd = (new Date(r.day0 * 1000).getUTCDay() + 6) % 7;            // today, 0 = Monday
  if (range === 'week' || range === 'last') {
    const from = 13 - wd - (range === 'last' ? 7 : 0), vals = [], labels = [];
    for (let i = 0; i < 7; i++) {
      const k = from + i;
      vals.push(k <= 13 ? Number(r.d14[k]) : null);                     // null: a day still to come
      labels.push(range === 'week' && k === 13 ? 'Today' : WEEKDAYS[i]);
    }
    return { title: range === 'week' ? 'Closed profit this week' : 'Closed profit last week', vals, labels, now: range === 'week' ? wd : -1, unit: 'day' };
  }
  const WEEK = 7 * 86400, n = r.wk.length;
  if (range === 'month') {
    const k0 = Math.max(0, n - 5), vals = r.wk.slice(k0).map(Number);
    return { title: 'Closed profit a week, last 5 weeks', vals, labels: vals.map((v, i) => dateLabel(r.wk0 + (k0 + i) * WEEK)), now: vals.length - 1, unit: 'week' };
  }
  if (n <= 26) return { title: 'Closed profit a week, since the start', vals: r.wk.map(Number), labels: r.wk.map((v, i) => dateLabel(r.wk0 + i * WEEK)), now: n - 1, unit: 'week' };
  const months = [];                                                      // a week counts in the month of its Monday
  r.wk.forEach((v, i) => {
    const d = new Date((r.wk0 + i * WEEK) * 1000), key = d.getUTCFullYear() * 12 + d.getUTCMonth(), last = months[months.length - 1];
    if (last && last.key === key) last.v += Number(v);
    else months.push({ key, v: Number(v), label: MONTHS[d.getUTCMonth()] + ' ' + String(d.getUTCFullYear()).slice(2) });
  });
  return { title: 'Closed profit a month, since the start', vals: months.map((m) => m.v), labels: months.map((m) => m.label), now: months.length - 1, unit: 'month' };
}
/** the figures under the bars count only days (weeks, months) that had closed trades */
function seriesStats(ser) {
  const nums = ser.vals.filter((v) => v !== null && Math.abs(v) > 0.004), total = nums.reduce((a, v) => a + v, 0);
  return { total, average: nums.length ? total / nums.length : 0, best: nums.length ? Math.max(...nums) : 0, worst: nums.length ? Math.min(...nums) : 0 };
}

/* ---------------------------------------------------------------- the risk calculator: if gold keeps moving one way */
// Every level holds its open loss until the next level opens, so a level's risk is the loss just before the next one
// opens. The last level that can open has no next one: from there the loss grows by its hold lots for every 1.00$ the
// price moves on. Take profits collected on the way are not counted, so the real drop is a little smaller.
function riskCalc(s) {
  const c = s.cfg, smart = s.mode === 'smart' && !!s.sgrid;
  const grid = smart ? s.sgrid.now : s.mode === 'vip' && (c.vipGrid || 0) > 0 ? c.vipGrid : c.gridPts;
  const pv = c.pv || 100, bal = s.balance > 0 ? s.balance : 0;
  const vip = s.mode === 'vip' && (c.vipProfit || 0) > 0, tpMove = vip ? c.vipProfit / (lotAt(s, 0) * pv) : c.tpPts * c.pt;
  const step = tpMove + grid * c.pt, lv = [];
  let hold = 0;
  for (let n = 1; n <= c.maxLevels; n++) {
    const lot = lotAt(s, n - 1);
    hold += lot;
    const blocked = (lv.length > 0 && lv[lv.length - 1].blocked) || (c.maxLots > 0 && hold + (c.asym ? lotAt(s, 0) : lot) > c.maxLots + 1e-9);
    lv.push({ n, lot, hold, at: (n - 1) * step, blocked });
  }
  const open = lv.filter((l) => !l.blocked), last = open[open.length - 1];
  const lossAt = (k, d) => open.slice(0, k).reduce((sum, l) => sum + l.lot * (d - l.at) * pv, 0);
  const rows = lv.map((l) => {
    const k = open.indexOf(l) + 1, now = !s.smart && s.positions.length > 0 && l.n === s.level;
    if (l.blocked) return Object.assign({}, l, { now, loss: null, pct: null, noLimit: false });
    if (l === last) return Object.assign({}, l, { now, loss: null, pct: null, noLimit: true });
    const loss = lossAt(k, open[k].at);
    return Object.assign({}, l, { now, loss, pct: bal ? (loss / bal) * 100 : null, noLimit: false });
  });
  let usedUp = null;
  if (last && bal) {
    for (let k = 1; k <= open.length && !usedUp; k++) {
      const from = open[k - 1].at, to = k < open.length ? open[k].at : Infinity, start = lossAt(k, from), rate = open[k - 1].hold * pv;
      if (start + rate * (to - from) >= bal) usedUp = { level: k, move: from + (bal - start) / rate };
    }
  }
  const reason = !last ? '' : last.n < c.maxLevels ? 'the max total lots of ' + Number(c.maxLots).toFixed(2) + ' allows no more' : 'the max grid levels is ' + c.maxLevels;
  return { rows, lastLevel: last ? last.n : null, perDollar: last ? last.hold * pv : 0, usedUp, reason, grid, step, tpMove, smart, vip, balance: bal };
}

/* ---------------------------------------------------------------- settings from the app ("set key=value") */
const pctOff = (v) => (v > 0 ? v + '%' : 'Off');
const gridOk = (v, c) => Number.isInteger(v) && v * c.pt >= 0.05 - 1e-9 && v * c.pt <= 50 + 1e-9;
const gridErr = (c) => 'Use ' + Math.ceil(0.05 / c.pt) + ' to ' + Math.floor(50 / c.pt);
const SETTINGS = {
  grid: { key: 'grid', cfg: 'gridPts', label: 'Grid distance', hint: 'Points after a TP hit', ok: gridOk, err: gridErr },
  levels: { key: 'levels', cfg: 'maxLevels', label: 'Max grid levels', ok: (v) => Number.isInteger(v) && v >= 1 && v <= 50, err: () => 'Use 1 to 50', picks: [5, 7, 12, 15, 17, 22, 35] },
  cool: { key: 'cool', cfg: 'cooldown', label: 'Cooldown', hint: 'Wait after a cycle closes', ok: (v) => Number.isInteger(v) && v >= 0 && v <= 3600, err: () => 'Use 0 to 3600', picks: [1, 5, 10, 20, 30, 60, 120] },
  asym: { key: 'asym', cfg: 'asym', label: 'Only the holding side grows', check: true },
  reset: { key: 'reset', cfg: 'reset', label: 'Restart at L1 after a basket', check: true },
  maxlots: { key: 'maxlots', cfg: 'maxLots', label: 'Max total lots', ok: (v) => v >= 0 && v <= 1000, err: () => 'Use 0 to 1000 (0 = off)', picks: [0.5, 1.2, 2, 3, 5] },
  eqstop: { key: 'eqstop', cfg: 'eqStop', label: 'Equity stop', ok: (v) => v >= 0 && v <= 100, err: () => 'Use 0 to 100 (0 = off)' },
  target: { key: 'target', cfg: 'target', label: 'Daily profit target', ok: (v) => v >= 0, err: () => 'Use 0 or more (0 = off)' },
  vipsec: { key: 'vipsec', cfg: 'vipSec', label: 'VIP countdown', ok: (v) => Number.isInteger(v) && v >= 1 && v <= 60, err: () => 'Use 1 to 60', picks: [3, 5, 10, 15, 30, 60] },
  vipgrid: { key: 'vipgrid', cfg: 'vipGrid', label: 'VIP grid distance', ok: gridOk, err: gridErr, picks: [500, 1000, 1500, 2000, 2500, 3000] },
};
/** a riskier choice asks first */
function settingWarning(id, v) {
  if (id === 'levels' && typeof v === 'number' && v > 15) {
    return { title: 'Use ' + v + ' grid levels?', text: 'More than 15 levels: in a long move one way the bot keeps adding bigger lots, and the loss can grow very fast. Check the risk calculator first.' };
  }
  if (id === 'maxlots' && typeof v === 'number' && (v >= 2 || v === 0)) {
    return v === 0
      ? { title: 'Turn off the max total lots?', text: 'With no limit the bot keeps opening bigger pairs up to the max grid levels. One long move can take a large part of your balance.' }
      : { title: 'Allow ' + v.toFixed(2) + ' lots in total?', text: '2 lots or more lets the bot open much bigger trades. One long move can take a large part of your balance. Check the risk calculator first.' };
  }
  if (id === 'asym' && v === false) return { title: 'Turn off "Only the holding side grows"?', text: 'Both trades of each new pair will use the bigger lot, so your open lots and your risk grow about twice as fast.' };
  if (id === 'reset' && v === false) return { title: 'Turn off "Restart at L1 after a basket"?', text: 'After a basket closes, the trades still open keep their high level, so the next pairs open with bigger lots and the risk stays high for longer.' };
  return null;
}
const CLOSE_TITLES = { closebuy: 'Close all BUY trades?', closesell: 'Close all SELL trades?', closeall: 'Close ALL trades and pause?' };
function loginError(err, wait) {
  if (err === 'unknown') return 'No bot is connected for this account yet. Turn on App link in the bot inputs in MT5 first.';
  if (err === 'locked') return 'Too many wrong tries. Wait ' + Math.ceil((wait || 600) / 60) + ' minutes.';
  return 'Wrong password. Check the App Password in the bot inputs.';
}
/** the money in a message from the bot, "+1.20$" or "-4.80$" */
function messageMoney(text) {
  const m = String(text).match(/([+-])(\d[\d,]*(?:\.\d+)?)\$/);
  if (!m) return null;
  const v = Number(m[2].replace(/,/g, ''));
  return { value: signedUsd(m[1] === '-' ? -v : v), good: m[1] !== '-' };
}

/* ---------------------------------------------------------------- what the chart shows */
const CHART_PAL = {
  light: { bg: '#ffffff', grid: '#eef2f7', text: '#667085', ink: '#0b1426', up: '#077a44', down: '#c42633', cross: '#98a2b3', accent: '#0a6dd6', muted: '#475467',
           buy: '#0b6bd3', sell: '#ad4a0c', warn: '#b95e04', subtle: '#667085', good: '#077a44', bad: '#c42633' },
  // neon dark (12 Dec 2026): the website's teal-black, cyan, and its green and red
  dark: { bg: '#051620', grid: 'rgba(25,211,255,0.07)', text: '#7fa3b3', ink: '#f3fbff', up: '#2bf391', down: '#ff5a6a', cross: '#4b7d90', accent: '#19d3ff', muted: '#c9dde6',
          buy: '#19d3ff', sell: '#ff9d5c', warn: '#ffd23f', subtle: '#7fa3b3', good: '#2bf391', bad: '#ff5a6a' },
};
/** the chart's colours: light or dark as the app is (or as chosen in Custom color), with the candle colours chosen there */
function chartPalette(c) {
  c = c || prefs.chartColors;
  const base = Object.assign({}, CHART_PAL[c.theme === 'light' || c.theme === 'dark' ? c.theme : themeNow()]);
  if (c.up) base.up = c.up;
  if (c.down) base.down = c.down;
  base.hollow = c.hollow !== false;
  return base;
}
const TF_SECONDS = { M1: 60, M5: 300, M15: 900 };
/** where a side closes: the TP of a side with one trade, or the price where a basket (2+ trades) reaches its target */
function exitLevels(s) {
  const pv = (s.cfg && s.cfg.pv) || 100, out = [];
  if (!s.bid) return out;
  for (const side of ['buy', 'sell']) {
    const ps = s.positions.filter((p) => p.side === side), dir = side === 'buy' ? 1 : -1;
    if (!ps.length) continue;
    const lt = ps.reduce((a, p) => a + Number(p.lot), 0), profit = ps.reduce((a, p) => a + Number(p.profit), 0);
    if (!(lt > 0)) continue;
    if (ps.length === 1) {
      let tp = ps[0].tp || 0;
      if (!tp && s.cfg.tpMode === 'money' && (s.cfg.tpMoney || 0) > 0) tp = s.bid + (dir * ((s.cfg.tpMoney || 0) - profit)) / (lt * pv);
      if (tp) out.push({ side, price: tp, text: 'TP' });
    } else {
      out.push({ side, price: s.bid + (dir * (s.basketTarget - profit)) / (lt * pv), text: 'BASKET' });
    }
  }
  return out;
}
/** the bot's one-minute bars with their times, the server's older ones in front (up to 3 hours) */
function timedBars(s, oldBars) {
  const sent = s.bars || [], n = sent.length;
  if (s.barTf !== 'M1') {                       // an older bot: bars made in this app every 15 seconds while it is open
    const now = Math.floor(Date.now() / 15000) * 15;
    return { bars: sent.map((b, i) => [now - (n - 1 - i) * 15, b[0], b[1], b[2], b[3]]), botStart: now - (n - 1) * 15, step: 15 };
  }
  const newest = oldBars.length ? oldBars[oldBars.length - 1][0] : Math.floor(Date.now() / 60000) * 60;   // the minute now
  const botStart = newest - (n - 1) * 60;
  const mine = sent.map((b, i) => [botStart + i * 60, b[0], b[1], b[2], b[3]]);
  const older = oldBars.filter((b) => b[0] < botStart).slice(-(MAX_BARS - n));
  return { bars: older.concat(mine), botStart, step: 60 };
}
/** M5 / M15: the minutes put together */
function groupBars(bars, sec) {
  if (sec <= 60) return bars;
  const out = [];
  for (const b of bars) {
    const t = Math.floor(b[0] / sec) * sec, last = out[out.length - 1];
    if (last && last[0] === t) { last[2] = Math.max(last[2], b[2]); last[3] = Math.min(last[3], b[3]); last[4] = b[4]; }
    else out.push([t, b[1], b[2], b[3], b[4]]);
  }
  return out;
}
function buildChart(s, pal) {
  const base = timedBars(s, app.oldBars), sec = base.step < 60 ? base.step : TF_SECONDS[prefs.chartTf];
  const bars = groupBars(base.bars, sec), lines = [], markers = [], trails = [], first = bars.length ? bars[0][0] : 0;
  const timeOf = (bar) => Math.floor((base.botStart + bar * 60) / sec) * sec;   // a bar of the bot's, as a candle of the chart
  const timed = base.step === 60;                                               // only one-minute bars say when a trade opened
  // Trade positions: each open trade at its price, an arrow on the candle it opened on, and the TP of a side with one trade
  if (prefs.chartPositions) {
    for (const p of s.positions) {
      const c = p.side === 'buy' ? pal.buy : pal.sell;
      lines.push({ price: Number(p.open), color: c, title: String(p.tag) + ' ' + Number(p.lot).toFixed(2), style: 2 });
      if (timed && typeof p.bar === 'number' && p.bar >= 0 && timeOf(p.bar) >= first) {
        markers.push({ time: timeOf(p.bar), position: p.side === 'buy' ? 'belowBar' : 'aboveBar', color: c, shape: p.side === 'buy' ? 'arrowUp' : 'arrowDown', text: '' });
      }
    }
    for (const x of exitLevels(s)) if (x.text === 'TP') lines.push({ price: x.price, color: x.side === 'buy' ? pal.buy : pal.sell, title: 'TP', style: 3 });
  }
  // Show basket: where a side with 2 or more trades closes together
  if (prefs.chartBasket) for (const x of exitLevels(s)) if (x.text === 'BASKET') lines.push({ price: x.price, color: pal.warn, title: 'BASKET', style: 3 });
  // Show grid: where the next pair opens (the grid distance)
  if (prefs.chartGrid) {
    if (s.nextUp) lines.push({ price: s.nextUp, color: pal.subtle, title: 'NEXT', style: 1 });
    if (s.nextDn) lines.push({ price: s.nextDn, color: pal.subtle, title: 'NEXT', style: 1 });
  }
  // History: each trade closed in the last hour, a dotted line from where it opened to where it closed, and its profit
  if (prefs.chartHist && timed) {
    // [side 0 buy / 1 sell, open bar, open price, close bar, close price, profit]; one side closing in one candle is a basket
    const groups = new Map();
    for (const h of s.hist || []) {
      const at = h[3];
      if (typeof at !== 'number' || at < 0) continue;
      const time = timeOf(at), k = h[0] + ':' + time, profit = typeof h[5] === 'number' ? h[5] : null, g = groups.get(k);
      if (g) { g.count++; g.profit = g.profit === null || profit === null ? null : g.profit + profit; }
      else groups.set(k, { side: h[0], time, profit, count: 1 });
      if (typeof h[1] === 'number' && h[1] >= 0) {
        const from = timeOf(h[1]);
        if (from < time && from >= first) trails.push({ from: [from, Number(h[2])], to: [time, Number(h[4])], color: profit === null || profit >= -0.004 ? pal.good : pal.bad });
      }
    }
    for (const g of groups.values()) {
      if (g.time < first) continue;
      const win = g.profit === null || g.profit >= -0.004;
      markers.push({ time: g.time, position: g.side === 0 ? 'aboveBar' : 'belowBar', color: win ? pal.good : pal.bad, shape: 'circle',
        text: g.profit === null ? (g.count > 1 ? 'BASKET' : 'TP') : (win ? '+' : '-') + Math.abs(g.profit).toFixed(2) + '$ ' + (g.count > 1 ? 'BASKET' : win ? 'TP' : 'CLOSE') });
    }
  }
  markers.sort((a, b) => a.time - b.time);
  return { theme: { bg: pal.bg, grid: pal.grid, text: pal.text, up: pal.up, down: pal.down, hollow: pal.hollow, cross: pal.cross, accent: pal.accent, muted: pal.muted },
           dig: s.dig != null ? s.dig : 2, type: prefs.chartType, tf: sec, bars, lines, markers, trails, pointer: !!ui.pointer };
}

/* ================================================================ demo: made-up figures, so every screen can be seen without a bot */
// Nothing here talks to the server, and nothing of it is kept on this phone. The price moves a little every second.
const DAY = 86400;
const rnd = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
function demoBars(end, count = 60) {
  const bars = [];
  let p = end - 3.2;
  for (let i = 0; i < count; i++) {
    const drift = ((end - p) / (count - i)) * 0.9, o = p, c = rnd(p + drift + (Math.random() - 0.5) * 0.9);
    bars.push([rnd(o), rnd(Math.max(o, c) + Math.random() * 0.45), rnd(Math.min(o, c) - Math.random() * 0.45), c]);
    p = c;
  }
  const last = bars[bars.length - 1];
  last[3] = end; last[1] = Math.max(last[1], end); last[2] = Math.min(last[2], end);
  return bars;
}
function demoPrice(s) {
  const pv = s.cfg.pv || 100;
  s.positions = s.positions.map((p) => Object.assign({}, p, { profit: rnd((p.side === 'buy' ? s.bid - p.open : p.open - s.bid) * p.lot * pv, 2) }));
  const side = (k) => { const ps = s.positions.filter((p) => p.side === k); return { count: ps.length, lots: rnd(ps.reduce((a, p) => a + p.lot, 0), 2), profit: rnd(ps.reduce((a, p) => a + p.profit, 0), 2) }; };
  s.buy = side('buy'); s.sell = side('sell');
  s.floating = rnd(s.buy.profit + s.sell.profit, 2);
  s.equity = rnd(s.balance + s.floating, 2);
}
/** two trades closed at their take profit, on the demo's own candles: a buy and a sell, each 1.00$ of price */
function demoHist(bars) {
  const find = (dir) => {
    for (let i = dir > 0 ? 26 : 34; i < 52; i++) for (let j = i + 3; j < Math.min(i + 14, bars.length - 1); j++) {
      const o = bars[i][3];
      if (dir > 0 ? bars[j][1] >= o + 1 : bars[j][2] <= o - 1) return [dir > 0 ? 0 : 1, i, rnd(o, 2), j, rnd(o + dir, 2), 1.0];
    }
    const i = dir > 0 ? 28 : 40, o = bars[i][3];      // candles that never reached it: the trade is shown on them anyway
    return [dir > 0 ? 0 : 1, i, rnd(o, 2), i + 8, rnd(o + dir, 2), 1.0];
  };
  return [find(1), find(-1)];
}
function makeDemo() {
  const bars = demoBars(4121.35), bid = 4121.35;
  const state = withDefaults({
    status: 'RUNNING', tone: 'good', paused: false, finish: false, cooldown: 0, cooldownSec: 20, risk: 0,
    balance: 1842.56, equity: 1825.56, dayProfit: 0, floating: -17, drawdown: 0.92, trades: 14, cycles: 6, tpHits: 9, baskets: 2, maxDD: 2.41,
    mode: 'smart', cMode: 'smart', smart: false, sSteps: 0, sMax: 3, level: 2, maxLevels: 15, nextLot: 0.02, nextUp: 4125.4, nextDn: 4117.3,
    bid, ask: rnd(bid + 0.32), basketTarget: 0.1, bars, barTf: 'M1', license: '23 days left', licTone: 'good',
    positions: [
      { id: 74512301, side: 'buy', tag: 'L1', lot: 0.01, open: 4126.4, profit: 0, tp: 4127.4, bar: 34 },
      { id: 74512318, side: 'buy', tag: 'L2', lot: 0.02, open: 4123.9, profit: 0, tp: null, bar: 48 },
      { id: 74512342, side: 'sell', tag: 'L1', lot: 0.01, open: 4120.1, profit: 0, tp: 4119.1, bar: 55 },
    ],
    hist: demoHist(bars),
    sgrid: { ses: 1, asia: 1500, london: 2000, ny: 2500, now: 2000 }, dig: 2,
    cfg: { tpPts: 1000, gridPts: 2000, pt: 0.001, basket: 0.1, cooldown: 20, maxLevels: 15,
           lots: [0.01, 0.01, 0.02, 0.02, 0.03, 0.04, 0.05, 0.07, 0.09, 0.12, 0.16, 0.21, 0.28, 0.37, 0.49],
           highStart: 0.01, highMult: 1.5, asym: true, reset: true, maxLots: 1.2, eqStop: 30, target: 20, pv: 100, tpMode: 'points',
           setApp: true, basketApp: true, basketMax: 1, tpApp: true, tpUsd: 1, tpMax: 5,
           vip: true, vipSec: 5, vipGrid: 1500, vipProfit: 0.1, vipLots: [0.01, 0.02, 0.03, 0.05, 0.08, 0.13, 0.21],
           vipWait: [60, 120, 120, 180, 180, 240, 240, 300, 300, 300, 300, 300, 300, 300, 300] },
  });
  // nine weeks of closed trades (History, Report), and the bot's own figures made from them
  const H = demoDeals(state.cfg, bid), t = Date.now(), t0 = Math.floor(t / 864e5) * 864e5, today = H.deals.filter((x) => x.ct >= t0);
  Object.assign(state, { deals: H.deals, dayStats: H.dayStats, rep: H.rep, days: H.rep.d14.slice(7), dayProfit: H.rep.d14[13],
    tpHits: today.filter((x) => x.by === 'tp').length, baskets: today.filter((x) => x.by === 'basket').length, trades: today.reduce((a, x) => a + x.n, 0) + state.positions.length });
  demoPrice(state);
  // the journal: the last day's closes in the bot's own words, and two other lines
  const usd$ = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '$', word = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  const events = H.deals.filter((x) => x.ct > t - 30 * 36e5).map((x) => ({ t: x.ct, kind: x.by === 'tp' ? 'tp' : x.by === 'basket' ? 'basket' : 'cmd',
    text: x.by === 'tp' ? word(x.side) + ' ' + x.tag + ' Hits TP: ' + usd$(x.profit) : x.by === 'basket' ? word(x.side) + ' Basket Closed: ' + usd$(x.profit) + ' (' + x.n + ' trades)' : 'Close all (' + usd$(x.profit) + '). Bot paused.' }))
    .concat([{ t: t - 47 * 60e3, kind: 'cmd', text: 'Mode set to Smart (from the app)' }, { t: t - 2.2 * 3600e3, kind: 'risk', text: 'Spread 48 points is over the max. No new pairs until it drops.' }])
    .sort((a, b) => b.t - a.t);
  return { state, events };
}
/** a seeded random (mulberry32): the demo's history stays the same all day */
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** nine weeks of closed trades for the demo, in full (as a bot will send them after its next update), with each day's
 *  most drawdown and cycles. Gold is closed at the weekend; the demo's today always trades. */
function demoDeals(cfg, bid) {
  const D = 864e5, now = Date.now(), t0 = Math.floor(now / D) * D, deals = [], dayStats = [], pv = cfg.pv || 100;
  const G = (cfg.gridPts || 2000) * (cfg.pt || 0.001), move = (cfg.tpPts || 1000) * (cfg.pt || 0.001), lotOf = (k) => cfg.lots[k] || 0.01;
  let id = 74500000;
  for (let back = 62; back >= 0; back--) {
    const day = t0 - back * D, wd = (new Date(day).getUTCDay() + 6) % 7;
    if (back && wd >= 5) continue;
    const r = seeded(Math.floor(day / D) * 7919 + 17), list = [], base = bid - back * 0.85 + (r() - 0.5) * 24;
    const when = () => { const u = r(), h = u < 0.22 ? r() * 7 : u < 0.55 ? 7 + r() * 5 : 12 + r() * 10.8; return day + Math.floor(h * 36e5); };
    const tp = (ct) => {
      const lv = r() < 0.6 ? 1 : r() < 0.65 ? 2 : r() < 0.6 ? 3 : 4, lot = lotOf(lv - 1), side = r() < 0.5 ? 'buy' : 'sell';
      const open = rnd(base + (r() - 0.5) * 16, 2), close = rnd(open + (side === 'buy' ? move : -move), 2);
      id++;
      return { key: 'd' + id, kind: 'pos', side, tag: 'L' + lv, lot, lots: null, n: 1, open, close, ot: ct - Math.floor((6 + r() * 170) * 6e4), ct,
               profit: rnd(move * lot * pv, 2), by: 'tp', id, legs: null };
    };
    const nTp = 5 + Math.floor(r() * 7), nBk = 1 + Math.floor(r() * 2.4), loss = back > 0 && r() < 0.13;
    for (let i = 0; i < nTp; i++) list.push(tp(when()));
    for (let i = 0; i < nBk; i++) {                       // a side closed together at its target: its trades, top level first
      const side = r() < 0.5 ? 'buy' : 'sell', dir = side === 'buy' ? 1 : -1, n = 2 + Math.floor(r() * 3), ct = when(), net = rnd(0.1 + r() * 0.45, 2);
      const top = rnd(base + (r() - 0.5) * 16, 2), legs = [];
      let L = 0, W = 0;
      for (let k = 0; k < n; k++) { const lot = lotOf(k), open = rnd(top - dir * k * G, 2); legs.push({ tag: 'L' + (k + 1), lot, open, close: 0, profit: 0 }); L += lot; W += lot * open; }
      const close = rnd((W + dir * net / pv) / L, 2);
      let acc = 0;
      legs.forEach((g, k) => { g.close = close; g.profit = k < n - 1 ? rnd(dir * (close - g.open) * g.lot * pv, 2) : rnd(net - acc, 2); acc = rnd(acc + g.profit, 2); });
      id++;
      list.push({ key: 'd' + id, kind: 'basket', side, tag: '', lot: null, lots: rnd(L, 2), n, open: null, close, ot: null, ct, profit: net, by: 'basket', id: null, legs });
    }
    if (loss) {                                           // now and then a Close all at a loss, as a real account has
      const n = 3 + Math.floor(r() * 3);
      id++;
      list.push({ key: 'd' + id, kind: 'basket', side: 'both', tag: '', lot: null, lots: rnd(cfg.lots.slice(0, n).reduce((a, v) => a + v, 0), 2), n, open: null, close: null,
                  ot: null, ct: day + Math.floor((13 + r() * 8) * 36e5), profit: -rnd(6 + r() * 12, 2), by: 'all', id: null, legs: null });
    }
    const keep = list.filter((x) => x.ct <= now);
    while (!back && keep.length < 5) keep.push(tp(Math.max(day + 6e4, now - Math.floor((2 + r() * 150) * 6e4))));
    deals.push(...keep);
    if (back) dayStats.push({ t: day, dd: rnd(0.4 + r() * 2.8 + (loss ? 3.6 : 0), 2), cycles: nBk + 1 + Math.floor(r() * 4) });
  }
  deals.sort((a, b) => b.ct - a.ct);
  // the bot's report made from them: the last 14 days, and every week since the first one (seconds, as the bot sends it)
  const day0 = t0 / 1000, first = t0 - 62 * D, wk0 = (first - ((new Date(first).getUTCDay() + 6) % 7) * D) / 1000;
  const nW = Math.floor((day0 - wk0) / 604800) + 1, d14 = new Array(14).fill(0), wk = new Array(nW).fill(0);
  for (const x of deals) {
    const ds = Math.floor(x.ct / D) * 86400, k = 13 - Math.round((day0 - ds) / 86400), w = Math.floor((ds - wk0) / 604800);
    if (k >= 0 && k <= 13) d14[k] += x.profit;
    if (w >= 0 && w < nW) wk[w] += x.profit;
  }
  return { deals, dayStats, rep: { day0, d14: d14.map((v) => rnd(v, 2)), wk0, wk: wk.map((v) => rnd(v, 2)) } };
}
/** demo trades closed from the app go into its history, its balance and today's profit */
function demoClosed(s, gone, by) {
  if (!gone.length) return s;
  const t = Date.now(), sum = rnd(gone.reduce((a, p) => a + p.profit, 0), 2);
  const add = gone.map((p, i) => ({ key: 'c' + p.id + '-' + t, kind: 'pos', side: p.side, tag: p.tag, lot: p.lot, lots: null, n: 1, open: p.open, close: rnd(s.bid, 2),
    ot: t - (35 + i * 17) * 6e4, ct: t - i, profit: p.profit, by, id: p.id, legs: null }));
  s.positions = s.positions.filter((p) => !gone.includes(p));
  s.deals = add.concat(s.deals || []);
  s.balance = rnd(s.balance + sum, 2);
  s.dayProfit = rnd(s.dayProfit + sum, 2);
  if (s.rep && Array.isArray(s.rep.d14) && Array.isArray(s.rep.wk)) {
    const d14 = s.rep.d14.slice(), wk = s.rep.wk.slice();
    d14[13] = rnd(d14[13] + sum, 2);
    wk[wk.length - 1] = rnd(wk[wk.length - 1] + sum, 2);
    s.rep = Object.assign({}, s.rep, { d14, wk });
  }
  demoPrice(s);
  return s;
}
/** one second later: the price moves, the trades and the newest candle follow; a new candle every 20 seconds */
function tickDemo(prev, tick) {
  const s = Object.assign({}, prev, { bars: prev.bars.slice() });
  s.bid = rnd(s.bid + (Math.random() - 0.5) * 0.36 + (4121.35 - s.bid) * 0.02, 2);
  s.ask = rnd(s.bid + 0.32, 2);
  if (tick % 20 === 0) { s.bars.push([s.bid, s.bid, s.bid, s.bid]); if (s.bars.length > 60) s.bars.shift(); }
  else { const b = s.bars[s.bars.length - 1].slice(); b[1] = Math.max(b[1], s.bid); b[2] = Math.min(b[2], s.bid); b[3] = s.bid; s.bars[s.bars.length - 1] = b; }
  demoPrice(s);
  return s;
}
/** what a bot would do with a command, for the demo only */
function demoAnswer(S, cmd, arg) {
  const s = Object.assign({}, S, { cfg: Object.assign({}, S.cfg) });
  switch (cmd) {
    case 'activate': return Object.assign(s, { paused: false, status: 'RUNNING', tone: 'good' });
    case 'pause': return Object.assign(s, { paused: true, status: 'PAUSED', tone: 'hold' });
    case 'finish': return Object.assign(s, { finish: !s.finish });
    case 'mode': { const m = arg === 'high' && s.cfg.vip ? 'vip' : arg; return Object.assign(s, { mode: m, cMode: s.positions.length ? s.cMode : m }); }
    case 'cd': return Object.assign(s, { cooldown: s.cooldown + Number(arg) * 60, cooldownSec: Math.max(s.cooldownSec, s.cooldown + Number(arg) * 60) });
    case 'cdcancel': return Object.assign(s, { cooldown: 0 });
    case 'closeid': return demoClosed(s, s.positions.filter((p) => String(p.id) === String(arg)), 'hand');
    case 'closebuy': case 'closesell': case 'closeall': {
      if (cmd === 'closeall') Object.assign(s, { paused: true, status: 'PAUSED', tone: 'hold' });
      return demoClosed(s, s.positions.filter((p) => (cmd === 'closebuy' ? p.side === 'buy' : cmd === 'closesell' ? p.side === 'sell' : true)), cmd === 'closeall' ? 'all' : 'hand');
    }
    case 'tp': s.cfg.tpUsd = Number(arg); return s;
    case 'basket': s.cfg.basket = Number(arg); return Object.assign(s, { basketTarget: Number(arg) });
    case 'sgrid': {
      const [ses, pts] = String(arg).split('.').map(Number);
      if (!s.sgrid) return s;
      const key = ['asia', 'london', 'ny'][ses], sg = Object.assign({}, s.sgrid, { [key]: pts });
      if (ses === s.sgrid.ses) sg.now = pts;
      return Object.assign(s, { sgrid: sg });
    }
    case 'set': {
      const [k, v] = String(arg).split('='), w = /^vipw(\d+)$/.exec(k);
      if (w) {
        const list = [];
        for (let n = 1; n <= Math.max(s.cfg.vipWait.length, Number(w[1])); n++) list.push(n === Number(w[1]) ? Number(v) : vipWaitAt(s.cfg, n));
        s.cfg.vipWait = list;
        return s;
      }
      const field = { grid: 'gridPts', levels: 'maxLevels', cool: 'cooldown', asym: 'asym', reset: 'reset', maxlots: 'maxLots', eqstop: 'eqStop', target: 'target', vipsec: 'vipSec', vipgrid: 'vipGrid' }[k];
      if (!field) return s;
      s.cfg[field] = field === 'asym' || field === 'reset' ? v === '1' : Number(v);
      return field === 'maxLevels' ? Object.assign(s, { maxLevels: Number(v) }) : s;
    }
  }
  return s;
}


/* ================================================================ talking to the server */
let timer = 0;
// An older bot does not send price bars. Then the app builds its own 15-second bars from the live price while it is open.
function addOwnBar(p) {
  const slot = Math.floor(Date.now() / 15000), b = ownBars[ownBars.length - 1];
  if (!b || b[4] !== slot) { ownBars.push([p, p, p, p, slot]); if (ownBars.length > 60) ownBars.shift(); }
  else { b[1] = Math.max(b[1], p); b[2] = Math.min(b[2], p); b[3] = p; }
}
// The light answer (app_state_lite, 8 Nov 2026): the app says what it already has, the server sends only what is new.
// While the server has no app_state_lite (404), the app asks app_state as before.
async function askState() {
  if (lite) {
    try { return await rpc('app_state_lite', { p_token: app.token, p_ev: evTop, p_bk: barKey }); }
    catch (e) { if (!(e instanceof HttpError && e.status === 404)) throw e; lite = false; }
  }
  return rpc('app_state', { p_token: app.token });
}
async function poll() {
  if (app.demo) {
    if (!app.S) return;
    demoTick++;
    app.S = tickDemo(app.S, demoTick); app.age = 1; app.online = true;
    renderAll();
    return;
  }
  if (!app.token || document.hidden || polling) return;       // asked every second; never two requests at once
  polling = true;
  const token = app.token;
  try {
    const r = await askState();
    if (token !== app.token) { polling = false; return; }    // signed out meanwhile
    if (!r.ok) {
      polling = false;
      if (r.err === 'session') leave('Your login has expired. Log in again.');
      else { app.polled = true; renderAll(); }
      return;
    }
    app.netErr = false;
    app.account = String(r.account != null ? r.account : app.account);
    app.symbol = r.symbol || '';
    app.age = r.age == null ? null : r.age;
    app.devices = r.sessions == null ? null : r.sessions;
    if (Array.isArray(r.events)) app.events = r.events;           // left out when there is nothing new
    evTop = r.ev == null ? null : r.ev;
    let S = app.S;
    if (r.state) {
      let st = r.state;
      if (Array.isArray(r.bar_last) && botBars && r.bk === barKey) st = Object.assign({}, st, { bars: botBars.slice(0, -1).concat([r.bar_last]) });
      if (Array.isArray(st.bars) && st.bars.length >= 2) { botBars = st.bars; barKey = r.bk || null; }
      else { botBars = null; barKey = null; }
      S = withDefaults(st);
    }
    const online = !!r.state && r.age != null && r.age <= OFFLINE_AFTER;
    // chart bars, best source first: the bot's MT5 bars, then the server's one-minute bars, then bars built here
    if (S && !(r.state && botBars)) {
      if (r.bars && r.bars.length >= 2) S = Object.assign({}, S, { bars: r.bars, barTf: 'M1' });
      else {
        if (online && S.bid) addOwnBar(S.bid);
        S = Object.assign({}, S, { bars: ownBars.map((b) => [b[0], b[1], b[2], b[3]]), barTf: '15s live' });
      }
    }
    app.S = S; app.online = online;
    for (const c of r.cmds || []) {
      if (!waiting.has(c.id)) continue;
      if (c.done) { waiting.delete(c.id); toast(c.result || 'Done.'); }
      else if (c.age > 20) { waiting.delete(c.id); toast('The bot did not answer. Is MT5 running?'); }
    }
    app.polled = true;
  } catch (e) {
    app.netErr = true; app.polled = true;
  }
  polling = false;
  renderAll();
}
/** a command for the bot */
async function send(cmd, arg) {
  if (app.demo) {
    if (app.S) app.S = demoAnswer(app.S, cmd, arg == null ? '' : String(arg));       // the demo answers itself
    toast('Demo: done here only, nothing was sent to a bot.');
    renderAll();
    return;
  }
  if (!app.online) { toast('The bot is offline. Open MT5 and check the App Link row on the chart.'); return; }
  try {
    const r = await rpc('app_command', { p_token: app.token, p_cmd: cmd, p_arg: arg == null ? '' : String(arg) });
    if (r.ok) { waiting.set(r.id, true); toast('Sent. Waiting for the bot...'); setTimeout(poll, 1200); }
    else if (r.err === 'session') leave('Your login has expired. Log in again.');
    else toast(r.err === 'busy' ? 'Too many commands. Wait one minute.' : 'The server refused this command.');
  } catch (e) {
    toast('No connection to the server.');
  }
}
/** the journal's own lists (TP, Basket, Risk), asked again every 5 seconds while they are open */
async function loadKind(kind) {
  if (app.demo || !app.token || Date.now() - (kindAt[kind] || 0) < 5000) return;
  kindAt[kind] = Date.now();
  try {
    const r = await rpc('app_events', { p_token: app.token, p_kind: kind, p_limit: 100 });
    if (r.ok && Array.isArray(r.events)) { app.kindEvents = Object.assign({}, app.kindEvents, { [kind]: r.events }); renderAll(); }
  } catch (e) { /* asked again in 5 seconds */ }
}
/** the candles before the bot's last hour, once a minute while the chart is open */
async function loadOldBars() {
  if (app.demo || oldBarsBusy || !app.token || Date.now() - oldBarsAt < 60000) return;
  oldBarsBusy = true; oldBarsAt = Date.now();
  try {
    const r = await rpc('app_bars', { p_token: app.token, p_minutes: MAX_BARS });
    if (r.ok && Array.isArray(r.bars)) { app.oldBars = r.bars; renderAll(); }
  } catch (e) { /* the chart keeps what it has */ }
  oldBarsBusy = false;
}
async function logoutOthers() {
  if (app.demo) { toast('Demo: no other devices.'); return; }
  try {
    const r = await rpc('app_logout_others', { p_token: app.token });
    if (r.ok) { toast(r.removed ? r.removed + (r.removed === 1 ? ' other device' : ' other devices') + ' logged out.' : 'No other device was logged in.'); poll(); }
    else if (r.err === 'session') leave('Your login has expired. Log in again.');
    else toast('Could not log out the other devices.');
  } catch (e) {
    toast('No connection to the server.');
  }
}
async function changePassword(oldP, newP) {
  if (app.demo) return { ok: false, text: 'Demo: the password cannot be changed here.' };
  try {
    const r = await rpc('app_change_password', { p_token: app.token, p_old: oldP, p_new: newP });
    if (r.ok) return { ok: true, text: 'Password changed. All other devices are logged out.' };
    return { ok: false, text: r.err === 'password' ? 'The current password is wrong.' : r.err === 'short' ? 'The new password needs 8 or more characters.'
                             : r.err === 'session' ? 'Log in again.' : 'Could not change the password.' };
  } catch (e) {
    return { ok: false, text: 'No connection to the server.' };
  }
}
/** the VIP price of the moment (web_prices(), set on the admin page) */
async function vipPrice() {
  try {
    const r = await fetch(SERVER + 'web_prices', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: APIKEY }, body: '{}' });
    if (!r.ok) return null;
    const d = await r.json(), v = d && d.vip;
    if (!v || !(Number(v.month) > 0)) return null;
    const cash = (n) => '$' + (Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(2));
    return 'From ' + cash(v.month) + ' a month, or ' + cash(v.year) + ' for a year' + (Number(v.year_off) > 0 && Number(v.year_save) > 0 ? ' (save ' + Number(v.year_off) + '%)' : '') + '.';
  } catch (e) {
    return null;
  }
}

/* ================================================================ drawing: an HTML string, laid over what is on screen */
// Each screen is written as HTML and laid over the one on screen: only what changed is touched, so a figure that counts,
// a card that rises, a field being typed in or the chart are never thrown away and drawn again.
//   data-key   the same element across draws (lists)
//   data-own   its inside belongs to the code (the chart, a title's letters)
//   data-js    attributes the code sets itself (a pill's place)
//   data-count a figure that counts to its value
function morph(el, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  morphKids(el, tpl.content);
}
function morphKids(parent, from) {
  const want = Array.from(from.childNodes), keyed = new Map();
  for (let c = parent.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.hasAttribute('data-key')) keyed.set(c.getAttribute('data-key'), c);
  let at = parent.firstChild;
  for (const n of want) {
    let m = null;
    if (n.nodeType === 1 && n.hasAttribute('data-key')) {
      const k = n.getAttribute('data-key'), c = keyed.get(k);
      if (c && c.tagName === n.tagName) { m = c; keyed.delete(k); }
    } else if (at && at.nodeType === n.nodeType && !(at.nodeType === 1 && at.hasAttribute('data-key')) && (n.nodeType !== 1 || at.tagName === n.tagName)) {
      m = at;
    }
    if (m) {
      if (m === at) at = at.nextSibling; else parent.insertBefore(m, at);
      patch(m, n);
    } else {
      parent.insertBefore(n, at);
    }
  }
  while (at) { const next = at.nextSibling; parent.removeChild(at); at = next; }
}
function patch(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  const js = (b.getAttribute('data-js') || '').split(' ');
  for (const at of Array.from(a.attributes)) if (!b.hasAttribute(at.name) && !js.includes(at.name)) a.removeAttribute(at.name);
  for (const at of Array.from(b.attributes)) if (!js.includes(at.name) && a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  if (a.hasAttribute('data-own') || a.hasAttribute('data-count') || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') return;
  morphKids(a, b);
}

/* ================================================================ motion (the website's: motion.js, style.css) */
/** tween a number over ms with power3.out; a new tween takes over from where the last one is */
function tween(el, from, to, ms, draw) {
  cancelAnimationFrame(el._raf);
  if (reduced() || from === to || document.hidden) { draw(to); return; }
  const t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
    draw(t >= 1 ? to : from + (to - from) * e);
    if (t < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}
/** title letters grow from their baseline one after another; then the plain word again, with its kerning */
function lettersSync(root, playing) {
  root.querySelectorAll('[data-letters]').forEach((el) => {
    const text = el.getAttribute('data-letters') || '';
    if (el._t === text && !playing) return;
    el._t = text;
    clearTimeout(el._timer);
    if (!playing || reduced() || !text) { el.textContent = text; return; }
    const chars = Array.from(text), n = Math.max(1, chars.filter((c) => c.trim()).length);
    const step = Math.min(18, 520 / n), total = (n - 1) * step + 400;
    let k = 0;
    el.innerHTML = '<span class="sr">' + esc(text) + '</span>' + chars.map((c) => (c.trim()
      ? '<span class="lt" aria-hidden="true" style="--d:' + Math.round(k++ * step) + 'ms">' + esc(c) + '</span>'
      : '<span aria-hidden="true"> </span>')).join('');
    el._timer = setTimeout(() => { el.textContent = text; }, total + 60);
  });
}
/** a figure counts to its value (600 ms); a new figure, or a screen played again, counts up from 0 */
function countSync(root, playing) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const to = Number(el.getAttribute('data-count')), fmt = FMT[el.getAttribute('data-fmt')] || String;
    if (!playing && el._v != null && el._to === to) return;
    const from = playing || el._v == null ? 0 : el._v;
    el._to = to;
    tween(el, from, to, 600, (v) => { el._v = v; el.textContent = fmt(v); });
  });
}
/** the level ring fills when its screen comes in, and slides to each new level */
function ringSync(root, playing) {
  root.querySelectorAll('[data-ring]').forEach((el) => {
    const to = Number(el.getAttribute('data-ring')), c = Number(el.getAttribute('data-c'));
    if (!playing && el._v != null && el._to === to) return;
    const from = playing || el._v == null ? 0 : el._v;
    el._to = to;
    tween(el, from, to, 600, (v) => { el._v = v; el.setAttribute('stroke-dasharray', (Math.max(0.001, v) * c).toFixed(2) + ' ' + c.toFixed(2)); });
  });
}
/** the price: each new tick flashes soft green or red behind it (MT5) */
function tickSync(root) {
  root.querySelectorAll('[data-tick]').forEach((el) => {
    const v = Number(el.getAttribute('data-tick')), bg = el.querySelector('.tick-bg');
    if (el._v != null && v !== el._v && bg && bg.animate && !reduced()) bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.22,1,.36,1)' });
    el._v = v;
  });
}
/** The lit pill behind the chosen item. When the choice moves, the edge in front leads (360 ms) and the edge behind
    follows (550 ms): the pill stretches toward the new item, then catches up (the website's .rz-pill). */
function placePills(root) {
  root.querySelectorAll('[data-pill]').forEach((track) => {
    const pill = track.querySelector(':scope > .pill'), on = track.querySelector(':scope > [aria-selected="true"]');
    if (!pill) return;
    const W = track.clientWidth;
    if (!on || !W) { pill.style.opacity = '0'; pill._lr = null; return; }
    let L, R;
    if (track.getAttribute('data-pill') === 'center') {
      const box = on.querySelector('.ni-box') || on;
      L = on.offsetLeft + (on.offsetWidth - 58) / 2; R = L + 58;
      pill.style.top = (on.offsetTop + box.offsetTop) + 'px';
    } else {
      L = on.offsetLeft; R = L + on.offsetWidth;
    }
    const prev = pill._lr;
    if (!prev || pill._w !== W) {
      pill.style.transition = 'opacity .25s cubic-bezier(.22,1,.36,1)';
      pill.style.left = L + 'px'; pill.style.right = (W - R) + 'px'; pill.style.opacity = '1';
    } else if (Math.abs(prev[0] - L) > 0.5 || Math.abs(prev[1] - R) > 0.5) {
      const front = '360ms cubic-bezier(.33,1,.68,1)', back = '550ms cubic-bezier(.65,0,.35,1)';
      const toRight = L > prev[0] + 0.5, toLeft = L < prev[0] - 0.5;
      pill.style.transition = 'left ' + (toRight ? back : front) + ', right ' + (toLeft ? back : front) + ', opacity .25s';
      pill.style.left = L + 'px'; pill.style.right = (W - R) + 'px'; pill.style.opacity = '1';
    }
    pill._lr = [L, R]; pill._w = W;
  });
}
/** after a draw: the parts that move by themselves */
function settle(root, playing) {
  lettersSync(root, playing);
  countSync(root, playing);
  ringSync(root, playing);
  tickSync(root);
  placePills(root);
}
/** the cards of a screen rise one after another (again) */
function rise(content) {
  content.classList.remove('play');
  void content.offsetWidth;
  content.classList.add('play');
}

/* ================================================================ the parts every screen is made of */
const TONE_VAR = { good: 'var(--good)', bad: 'var(--bad)', warn: 'var(--warn)', hold: 'var(--warn)', accent: 'var(--accent)', vip: 'var(--vip)' };
const toneVar = (t) => TONE_VAR[t] || 'var(--muted)';
const attr = (name, v) => (v == null || v === false ? '' : ' ' + name + '="' + esc(v === true ? '' : v) + '"');
function chip(text, tone, o) {
  o = o || {};
  return '<span class="chip ' + (tone || 'neutral') + (o.size ? ' ' + o.size : '') + '">' +
    (o.dot ? '<i class="dot' + (o.pulse ? ' pulse' : '') + '"' + (o.dotColor ? ' style="background:' + o.dotColor + '"' : '') + '></i>' : '') +
    '<span>' + esc(text) + '</span></span>';
}
/** "Live" with the website's lime dot and its soft ring, "Offline 2m", "No internet", "Demo" */
function linkChip() {
  if (app.demo) return chip('Demo', 'accent', { dot: true });
  const st = statusView(), live = st.linkTone === 'good';
  return chip(st.link, st.linkTone, { dot: true, pulse: live, dotColor: live ? LIME : '' });
}
function stat(label, value, o) {
  o = o || {};
  return '<div class="stat' + (o.align === 'right' ? ' right' : o.align === 'center' ? ' middle' : '') + (o.big ? ' big' : '') + '">' +
    '<span class="stat-l">' + esc(label) + '</span><span class="stat-v' + (o.tone && o.tone !== 'neutral' ? ' tone-' + o.tone : '') + '">' + esc(value) + '</span></div>';
}
function tile(icon, tone, size) {
  return '<span class="tile-ic ' + (tone || 'accent') + '" style="width:' + size + 'px;height:' + size + 'px">' + ic(icon, Math.round(size * 0.48), 1.75) + '</span>';
}
function empty(icon, title, text) {
  return '<div class="empty">' + tile(icon, 'accent', 52) + '<p class="empty-t">' + esc(title) + '</p>' + (text ? '<p class="empty-x">' + esc(text) + '</p>' : '') + '</div>';
}
/** a row of a grouped card: a line icon, its words, a value and an arrow; a button when it does something */
function row(o) {
  const live = !!o.act && !o.disabled && !o.right, tag = live ? 'button' : 'div';
  return '<' + tag + ' class="row' + (o.danger ? ' danger' : '') + (o.disabled ? ' off' : '') + '"' +
    (live ? ' type="button" data-act="' + o.act + '"' + attr('data-arg', o.arg) + attr('aria-label', o.label + (o.value ? ', ' + o.value : '')) : '') + attr('data-key', o.key) + '>' +
    (o.icon ? ic(o.icon, 22, 1.75, 'row-ic') : '') +
    '<span class="row-main"><span class="row-label">' + esc(o.label) + '</span>' + (o.sub ? '<span class="row-sub">' + esc(o.sub) + '</span>' : '') + '</span>' +
    (o.value != null ? '<span class="row-val' + (o.tone ? ' tone-' + o.tone : '') + '">' + esc(o.value) + '</span>' : '') +
    (o.right || '') +
    (live && o.chevron !== false ? ic('chevRight', 20, 2, 'row-chev') : '') +
    '</' + tag + '>';
}
function group(rows, title, key) {
  return '<section class="grp"' + attr('data-key', key) + '>' + (title ? '<h2 class="grp-title">' + esc(title) + '</h2>' : '') +
    '<div class="card group">' + rows.filter(Boolean).join('') + '</div></section>';
}
function secHead(title, action, act) {
  return '<div class="sec-head"><h2 class="sec-title">' + esc(title) + '</h2>' +
    (action ? '<button type="button" class="link" data-act="' + act + '">' + esc(action) + '</button>' : '') + '</div>';
}
/** one choice of a few: the lit pill stretches from choice to choice */
function seg(name, opts, value, small) {
  return '<div class="seg' + (small ? ' sm' : '') + '" role="tablist" data-pill>' + '<i class="pill" data-js="style"></i>' +
    opts.map((o) => '<button type="button" role="tab" aria-selected="' + (o.key === value) + '" data-act="seg" data-seg="' + name + '" data-arg="' + esc(o.key) + '"' +
      attr('aria-label', o.aria || null) + '>' + (o.icon ? ic(o.icon, 14, 2) : '') + '<span>' + esc(o.label) + '</span></button>').join('') + '</div>';
}
function switchBtn(on, act, arg, label, disabled) {
  return '<button type="button" class="switch" role="switch" aria-checked="' + !!on + '"' + attr('aria-label', label) + ' data-act="' + act + '"' + attr('data-arg', arg) + (disabled ? ' disabled' : '') + '><i></i></button>';
}
const radio = (on) => '<span class="radio' + (on ? ' on' : '') + '" aria-hidden="true"><i></i></span>';
function btn(label, o) {
  o = o || {};
  return '<button type="button" class="btn ' + (o.kind || 'primary') + (o.size ? ' ' + o.size : '') + (o.cls ? ' ' + o.cls : '') + '"' +
    attr('data-act', o.act) + attr('data-arg', o.arg) + attr('aria-label', o.aria) + attr('data-key', o.key) + (o.disabled || o.busy ? ' disabled' : '') + '>' +
    (o.busy ? '<i class="spin" aria-hidden="true"></i>' : o.icon ? ic(o.icon, o.size === 'sm' ? 16 : 18, 2) : '') + '<span>' + esc(label) + '</span></button>';
}
function skeleton(lines, tall, key) {
  let h = '<div class="sk" role="status" aria-label="Loading" data-key="' + key + '"><i class="h10" style="width:34%"></i>' + (tall ? '<i class="h30" style="width:62%"></i>' : '');
  for (let i = 0; i < lines; i++) h += '<i style="width:' + (i % 2 ? 72 : 88) + '%"></i>';
  return h + '</div>';
}
/** a menu screen's head: the big title (its letters grow in), a line under it, the link on the right */
function titleBar(title, sub) {
  return '<div class="bar-main"><h1 data-letters="' + esc(title) + '" data-own></h1>' + (sub ? '<p class="bar-sub">' + esc(sub) + '</p>' : '') + '</div>' + linkChip();
}

/** a menu screen's bar with the menu button on its left (the owner, 12 Dec 2026: History, and Trade too, as the Chart has it) */
function tabBar(title, sub, right) {
  return '<button type="button" class="bar-menu" data-act="menu" aria-label="Menu">' + ic('menu', 22, 2) + '</button>' +
    '<div class="bar-main"><h1 data-letters="' + esc(title) + '" data-own></h1>' + (sub ? '<p class="bar-sub">' + esc(sub) + '</p>' : '') + '</div>' + (right != null ? right : linkChip());
}

/* ================================================================ the short message at the bottom */
let toastT = 0;
function toast(text) {
  if (!text) return;
  const t = $('toast');
  t.textContent = text;
  t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 3200);
}

/* ================================================================ pop-ups from the bottom */
// A white sheet with round top corners, a handle and a centred title. It comes up as the website's panels do while the
// page behind dims, and leaves quicker than it came. Drag it down by its handle, tap the dim part, press Esc or Back.
let sheet = null;
function openSheet(kind, draw, o) {
  o = o || {};
  if (sheet) closeSheet('replace');
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap' + (o.side === 'left' ? ' left' : '');   // left: the menu, coming in from the side
  wrap.innerHTML = '<div class="scrim" data-act="sheet-dismiss"></div><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">' +
    '<div class="grip"><div class="handle"></div><h2 class="sheet-title"></h2></div><div class="sheet-body"></div></div>';
  document.body.appendChild(wrap);
  sheet = { el: wrap, kind, draw, onDismiss: o.onDismiss, opener: document.activeElement, timer: o.every ? setInterval(o.every, 500) : 0 };
  renderSheet();
  void wrap.offsetWidth;
  wrap.classList.add('open');
  const first = o.focus && wrap.querySelector(o.focus);
  (first || wrap.querySelector('.sheet')).focus({ preventScroll: true });
  syncTrap();
}
function renderSheet() {
  if (!sheet) return;
  const r = sheet.draw();
  if (!r) return;
  const title = sheet.el.querySelector('.sheet-title');
  if (title.textContent !== r.title) title.textContent = r.title;
  sheet.el.querySelector('.sheet').setAttribute('aria-label', r.title);
  const body = sheet.el.querySelector('.sheet-body');
  morph(body, r.html);
  settle(body, false);
}
/** why: "dismiss" (Cancel, the dim part, Esc, Back, a drag), "done" (its own button), "replace", "silent" */
function closeSheet(why) {
  if (!sheet) return;
  const s = sheet;
  sheet = null;
  clearInterval(s.timer);
  const sh = s.el.querySelector('.sheet'), scrim = s.el.querySelector('.scrim');
  sh.style.transition = ''; sh.style.transform = ''; scrim.style.transition = ''; scrim.style.opacity = '';
  s.el.classList.add('leaving');
  s.el.classList.remove('open');
  setTimeout(() => s.el.remove(), reduced() || why === 'replace' ? 0 : 220);
  if (why === 'dismiss' && s.onDismiss) s.onDismiss();
  if (why !== 'replace' && s.opener && s.opener.isConnected && !document.documentElement.classList.contains('by-pointer')) s.opener.focus({ preventScroll: true });
  if (why !== 'replace' && why !== 'silent') syncTrap();
}
// drag the handle down: the sheet follows the finger; far or fast enough and it closes, otherwise it goes back up
document.addEventListener('pointerdown', (e) => {
  const grip = e.target.closest('.grip');
  if (!grip || !sheet || !sheet.el.contains(grip) || sheet.el.classList.contains('left')) return;
  const sh = sheet.el.querySelector('.sheet'), scrim = sheet.el.querySelector('.scrim'), h = sh.offsetHeight, y0 = e.clientY;
  let dy = 0, active = false, lastY = y0, lastT = performance.now(), v = 0;
  try { grip.setPointerCapture(e.pointerId); } catch (x) {}
  const move = (ev) => {
    const d = ev.clientY - y0;
    if (!active && Math.abs(d) < 8) return;
    active = true;
    dy = Math.max(0, d);
    const now = performance.now();
    v = (ev.clientY - lastY) / Math.max(1, now - lastT); lastY = ev.clientY; lastT = now;
    sh.style.transition = 'none'; sh.style.transform = 'translateY(' + dy + 'px)';
    scrim.style.transition = 'none'; scrim.style.opacity = String(1 - Math.min(1, dy / Math.max(1, h)) * 0.7);
  };
  const up = () => {
    grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
    if (!active) return;
    if (dy > Math.min(160, h * 0.3) || v > 0.9) { closeSheet('dismiss'); return; }
    sh.style.transition = 'transform .25s cubic-bezier(.22,1,.36,1)'; sh.style.transform = '';
    scrim.style.transition = 'opacity .25s cubic-bezier(.22,1,.36,1)'; scrim.style.opacity = '';
  };
  grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
});

/* ================================================================ Back: Android's back button, the browser's, Telegram's */
// While anything is open on top (a pop-up, a page, a menu screen other than Balance) the app keeps one extra step in
// the browser's history; Back takes one step out inside the app. From Balance with nothing open, Back leaves the app.
let trapped = false, ignorePop = false;
const isRoot = () => !sheet && !page && tab === 'home';
function syncTrap() {
  const inApp = !$('main').hidden || !!page || !!sheet, root = !inApp || isRoot();
  if (!root && !trapped) { history.pushState({ rz: 1 }, ''); trapped = true; }
  else if (root && trapped) { trapped = false; ignorePop = true; history.back(); }
  if (tg && tg.BackButton && tgAtLeast('6.1')) { try { if (root) tg.BackButton.hide(); else tg.BackButton.show(); } catch (e) {} }
}
function stepBack() {
  if (sheet) closeSheet('dismiss');
  else if (page) closePage();
  else if (tab !== 'home' && !$('main').hidden) showTab('home');
  syncTrap();
}
addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; return; }
  if (!trapped) return;
  trapped = false;
  stepBack();
});
const goBack = () => { if (trapped) history.back(); else stepBack(); };
if (tg && tg.BackButton) { try { tg.BackButton.onClick(goBack); } catch (e) {} }

/** a link out of the app: inside Telegram its browser (or Telegram itself), elsewhere a new tab, so the app stays */
function openUrl(url) {
  const abs = new URL(url, location.href).href;
  if (tg) {
    try {
      if (/^https:\/\/t\.me\//.test(abs) && tg.openTelegramLink) { tg.openTelegramLink(abs); return; }
      if (tg.openLink) { tg.openLink(abs); return; }
    } catch (e) {}
  }
  // (with 'noopener' the browser always answers null, so the app also left itself for the page: the opener is cut here)
  const w = window.open(abs, '_blank');
  if (w) { try { w.opener = null; } catch (e) {} } else location.href = abs;   // no new tab could open: the page here
}


/* ================================================================ the five menu screens */
const TABS = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'chart', label: 'Chart', icon: 'candles' },
  { key: 'trade', label: 'Trade', icon: 'arrowUpDown' },
  { key: 'history', label: 'History', icon: 'history' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
];
const SESSIONS = ['Asia', 'London', 'New York'];
let tab = 'home', page = null;
const ui = { slide: 0, planOpen: false, planPick: 'all', filter: 'all', openPos: null, barPick: null, journalQ: '', faq: null, modePick: null, lastBid: 0, bidDir: 0, playN: {}, eyes: {}, pwMsg: null, signingOut: false, hMenu: null, hOpen: null, hShow: 40, linePick: null, repBusy: false };
const licTone = (s) => (s.licTone === 'bad' ? 'bad' : s.licTone === 'warn' ? 'warn' : 'good');

const posKey = (p, i) => String(p.id != null ? p.id : p.side + p.tag + i);
/* ---------------------------------------------------------------- Trade: the equity and every open trade (the owner's sketch, 12 Dec 2026) */
// The Balance page became this menu screen, named Trade: the equity live in a box that opens for more figures, the
// open trades (All, Buy, Sell) with the three dots for closing a whole side or everything, and each trade opening for
// its details with a button that closes only that trade (a bot that says it can: cfg.closeOne).
const canCloseOne = () => app.demo || (view().cfg.closeOne === true && app.online);
function tradeRow(p, key, d, s) {
  const open = ui.openPos === key, note = positionNote(p, s.cfg, d), now = s.bid ? (p.side === 'sell' && s.ask ? s.ask : s.bid) : 0;
  const pl = p.profit >= -0.004 ? 'tone-good' : 'tone-bad', one = canCloseOne() && p.id != null;
  const det = (l, v, cls) => '<div class="detail"><span>' + esc(l) + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(v) + '</b></div>';
  return '<div class="pos-wrap' + (open ? ' open' : '') + '" data-key="' + esc(key) + '">' +
    '<button type="button" class="pos" data-act="pos" data-arg="' + esc(key) + '" aria-expanded="' + open + '" aria-label="' + esc((app.symbol || 'XAUUSD') + ' ' + p.side + ' ' + p.tag + ' ' + lots(p.lot) + ' lot, ' + signedUsd(p.profit)) + '">' +
      '<span class="pos-main"><span class="pos-top"><span class="pos-sym">' + esc(app.symbol || 'XAUUSD') + '</span><b class="pos-side ' + esc(p.side) + '">' + (p.side === 'buy' ? 'Buy' : 'Sell') + ' ' + lots(p.lot) + '</b>' +
        chip(String(p.tag), 'neutral', { size: 'xs' }) + '</span>' +
      '<span class="t-mono pos-px">' + price(p.open, d) + ' → ' + (now ? price(now, d) : '—') + '</span></span>' +
      '<span class="pos-end"><b class="pos-pl ' + pl + '">' + signedUsd(p.profit) + '</b></span></button>' +
    '<div class="pos-more" aria-hidden="' + !open + '"><div><div class="details">' +
      det('Ticket', p.id != null ? '#' + p.id : '—') + det('Type', (p.side === 'buy' ? 'Buy' : 'Sell') + ' · ' + p.tag) + det('Volume', lots(p.lot) + ' lot') +
      det('Open price', price(p.open, d)) + det('Price now', now ? price(now, d) : '—') +
      det('Take profit', p.tp ? price(p.tp, d) : typeof p.vip === 'number' ? 'VIP countdown' : 'With the basket') + det('Profit', signedUsd(p.profit), pl) +
      btn('Close this position', { kind: 'danger', size: 'md', act: 'close-one', arg: p.id, disabled: !one || !open, cls: 'wide pos-close' }) +
      (!app.demo && view().cfg.closeOne !== true ? '<p class="t-small center">Closing one trade needs the next bot update.</p>' : '') +
    '</div></div></div></div>';
}
function scrTrade() {
  const S = app.S, s = view(), d = s.dig != null ? s.dig : 2;
  if (S && ui.tEq && s.equity !== ui.tEq) ui.tEqDir = s.equity > ui.tEq ? 1 : -1;   // which way the equity went last
  if (S) ui.tEq = s.equity;
  const head = tabBar('Trade', '#' + (app.account || '—') + (app.symbol ? ' · ' + app.symbol : ''));
  if (!S && !app.polled && !app.demo) return { head, body: skeleton(2, true, 'sk-eq') + skeleton(4, false, 'sk-pos') };
  const out = [], open = !!ui.eqOpen, n = s.positions.length;
  const tone = (v) => (v >= -0.004 ? 'good' : 'bad');
  // the equity box: the equity live, then balance, floating and today; the arrow opens the rest
  const more = [
    ['Drawdown now', s.drawdown > 0.004 ? percent(-s.drawdown) : '0.00%', s.drawdown > 0.004 ? 'bad' : ''],
    ['Max drawdown today', s.maxDD > 0.004 ? percent(-s.maxDD) : '0.00%', s.maxDD > 0.004 ? 'bad' : ''],
    ['Trades opened today', String(s.trades)], ['TP hits today', String(s.tpHits)],
    ['Baskets closed today', String(s.baskets)], ['Cycles closed today', String(s.cycles)],
    ['Open trades', n + ' · ' + lots(s.buy.lots + s.sell.lots) + ' lots'], ['Basket closes at', signedUsd(s.basketTarget)],
    ['Buy side', signedUsd(s.buy.profit), tone(s.buy.profit)], ['Sell side', signedUsd(s.sell.profit), tone(s.sell.profit)],
    ['Lot mode', modeText(s)], ['License', S ? s.license : '—', S ? licTone(s) : ''],
  ];
  out.push('<div class="card pad eqbox' + (open ? ' open' : '') + '" data-key="eq">' +
    '<button type="button" class="eq-head" data-act="eq-toggle" aria-expanded="' + open + '" aria-label="' + (open ? 'Fewer figures' : 'More figures') + '">' +
      '<span class="hero-l">' + ic('wallet', 18, 1.8) + 'Equity</span><span class="eq-chev">' + ic('chevDown', 20, 2) + '</span></button>' +
    (S ? '<span class="tick-n eq-big' + (ui.tEqDir < 0 ? ' down' : '') + '" data-tick="' + s.equity + '"><i class="tick-bg"></i>' +
         '<span class="t-display" data-count="' + s.equity + '" data-fmt="usd" aria-label="' + esc(usd(s.equity)) + '">' + esc(usd(s.equity)) + '</span></span>'
       : '<span class="t-display eq-big">—</span>') +
    '<div class="stats mt">' + stat('Balance', usd(s.balance)) + stat('Floating P/L', signedUsd(s.floating), { tone: tone(s.floating) }) +
      stat('Today', signedUsd(s.dayProfit), { tone: tone(s.dayProfit), align: 'right' }) + '</div>' +
    '<div class="eq-more" aria-hidden="' + !open + '"><div><div class="eq-grid">' +
      more.map((x) => '<div class="eq-it"><span>' + esc(x[0]) + '</span><b' + (x[2] ? ' class="tone-' + x[2] + '"' : '') + '>' + esc(x[1]) + '</b></div>').join('') +
    '</div></div></div></div>');
  // the open trades, with the three dots for closing a whole side or everything
  const list = s.positions.filter((p) => ui.filter === 'all' || p.side === ui.filter);
  const item = (cmd, label, count) => '<button type="button" role="menuitem" data-act="close" data-arg="' + cmd + '"' + (!count || !canSend() ? ' disabled' : '') + '>' +
    ic('xCircle', 20, 1.8) + '<span>' + label + '</span><small>' + count + '</small></button>';
  out.push('<div class="stack" data-key="positions"><div class="sec-head"><h2 class="sec-title">Positions' + (n ? ' (' + n + ')' : '') + '</h2>' +
      '<div class="pos-menu-w"><button type="button" class="ct-btn" data-act="pos-menu" aria-haspopup="menu" aria-expanded="' + !!ui.posMenu + '" aria-label="Close trades">' + ic('ellipsis', 22, 2) + '</button>' +
      (ui.posMenu ? '<div class="ct-menu pos-menu" role="menu">' + item('closeall', 'Close all and pause', n) + item('closebuy', 'Close all buy', s.buy.count) + item('closesell', 'Close all sell', s.sell.count) + '</div>' : '') +
      '</div></div>' +
    seg('posFilter', [{ key: 'all', label: 'All' }, { key: 'buy', label: 'Buy ' + s.buy.count }, { key: 'sell', label: 'Sell ' + s.sell.count }], ui.filter, true) +
    '<div class="card">' + (list.length ? list.map((p, i) => tradeRow(p, posKey(p, i), d, s)).join('')
      : empty('inbox', n ? 'No ' + ui.filter + ' trades' : 'No open positions', n ? '' : 'The bot opens a pair when a cycle starts.')) + '</div></div>');
  if (app.demo) out.push('<p class="t-small center" data-key="demo">Demo figures. Nothing here is a real account.</p>');
  return { head, body: out.join('') };
}
// one trade, asked first like the others (the question runs out after 30 seconds)
function askCloseOne(id) {
  if (!canSend()) { toast('The bot is offline. Nothing can be closed from here now.'); return; }
  const find = () => view().positions.find((p) => String(p.id) === String(id));
  if (!find()) return;
  closeAsk = { cmd: 'one', id: String(id), until: Date.now() + 30000 };
  openSheet('closeone', () => {
    const c = closeAsk, p = find(), d = view().dig != null ? view().dig : 2;
    if (!c) return null;
    if (!p) return { title: 'This trade has closed', html: '<p class="sheet-text">It is not open any more.</p>' + btn('OK', { kind: 'ghost', act: 'sheet-cancel', cls: 'wide' }) };
    const left = Math.max(0, Math.ceil((c.until - Date.now()) / 1000));
    return { title: 'Close this trade?', html:
      '<p class="sheet-text">' + esc((app.symbol || 'XAUUSD') + ' ' + (p.side === 'buy' ? 'Buy' : 'Sell') + ' ' + lots(p.lot) + ' lot (' + p.tag + ')') + ', opened at ' + price(p.open, d) + '. It closes at the market price. The other trades stay open.</p>' +
      '<div class="side-box" style="align-items:center"><span class="t-small">Profit now</span><span class="t-figure ' + (p.profit >= -0.004 ? 'tone-good' : 'tone-bad') + '">' + signedUsd(p.profit) + '</span></div>' +
      '<p class="t-caption center">This question closes in ' + left + ' s.</p>' +
      '<div class="btns">' + btn('Cancel', { kind: 'ghost', act: 'sheet-cancel' }) + btn('Close trade', { kind: 'danger', act: 'close-one-yes', disabled: !canSend() }) + '</div>' };
  }, {
    focus: '[data-act="sheet-cancel"]',
    onDismiss: () => { closeAsk = null; toast('Canceled.'); },
    every: () => {
      if (closeAsk && Date.now() >= closeAsk.until) { closeAsk = null; closeSheet('done'); toast('Confirmation expired. Nothing was closed.'); }
      else renderSheet();
    },
  });
}

/* ---------------------------------------------------------------- Chart: the trading screen (the owner's sketch, 11 Dec 2026) */
// Like MT5's chart: a bar at the top with the menu, the pointer, candles or a line, the timeframe and the closed trades
// (on or off); the chart over the whole screen with the open trades, where a side closes, the next entries and each
// closed trade with its profit; at the bottom the two baskets, as on the old trade screen, and the chart's own settings
// (the gear). Every switch is kept at once; the colours only with Apply.
const TF_NAMES = { M1: '1 minute', M5: '5 minutes', M15: '15 minutes' };
function basketMini(name, side, b, target) {
  const frac = b.count >= 2 && target > 0 ? Math.max(0, Math.min(1, b.profit / target)) : 0;
  return '<div class="bkm ' + side + '"><span class="bkm-top"><b class="bkm-name">' + name + '</b><b class="' + (b.profit >= -0.004 ? 'tone-good' : 'tone-bad') + '">' + signedUsd(b.profit) + '</b></span>' +
    '<span class="bkm-meta">' + b.count + (b.count === 1 ? ' trade' : ' trades') + ' · ' + lots(b.lots) + ' lots</span>' +
    '<span class="track" role="img" aria-label="' + (b.count >= 2 ? Math.round(frac * 100) + '% of the basket target' : 'No basket') + '"><i class="fill" style="background:var(--' + side + ');--f:' + Math.max(0.001, frac).toFixed(3) + '"></i></span></div>';
}
function scrChart() {
  const S = app.S, s = view(), d = s.dig != null ? s.dig : 2, st = statusView(), pal = chartPalette();
  if (s.bid && ui.lastBid && s.bid !== ui.lastBid) ui.bidDir = s.bid > ui.lastBid ? 1 : -1;
  if (s.bid) ui.lastBid = s.bid;
  const dir = ui.bidDir;
  const dot = app.demo ? 'var(--accent)' : st.linkTone === 'good' ? LIME : st.linkTone === 'warn' ? 'var(--warn)' : 'var(--bad)';
  const tool = (act, arg, icon, label, on) => '<button type="button" class="ct-btn" data-act="' + act + '"' + attr('data-arg', arg) + ' aria-label="' + esc(label) + '"' +
    (on == null ? '' : ' aria-pressed="' + !!on + '"') + '>' + icon + '</button>';
  const head = '<div class="ct-bar">' + tool('menu', null, ic('menu', 22, 2), 'Menu') +
    '<div class="ct-sym"><span class="ct-name"><i class="ct-dot" style="background:' + dot + '"></i>' + esc(app.symbol || 'XAUUSD') + '</span>' +
      (S && s.bid
        ? '<span class="tick ct-tick"><span class="tick-n ct-px' + (dir < 0 ? ' down' : '') + '" data-tick="' + s.bid + '"><i class="tick-bg"></i><span>' + price(s.bid, d) + '</span></span>' +
          (dir ? '<span class="tick-arrow ' + (dir > 0 ? 'up' : 'dn') + '">' + ic(dir > 0 ? 'arrowUp' : 'arrowDown', 16, 2.6) + '<span class="sr">' + (dir > 0 ? 'up' : 'down') + '</span></span>' : '') + '</span>'
        : '<span class="ct-px">—</span>') + '</div>' +
    tool('pointer', null, ic('crosshair', 21, 1.9), 'Pointer: read a candle', !!ui.pointer) +
    tool('chart-type', prefs.chartType === 'candle' ? 'line' : 'candle', ic(prefs.chartType === 'candle' ? 'candles' : 'line', 21, 1.9),
      prefs.chartType === 'candle' ? 'Candles: change to a line' : 'Line: change to candles') +
    '<div class="ct-tfw"><button type="button" class="ct-tf" data-act="tf-menu" aria-haspopup="menu" aria-expanded="' + !!ui.tfOpen + '" aria-label="Timeframe: ' + TF_NAMES[prefs.chartTf] + '">' +
      prefs.chartTf + ic('chevDown', 14, 2.4) + '</button>' +
      (ui.tfOpen ? '<div class="ct-menu" role="menu">' + ['M1', 'M5', 'M15'].map((t) => '<button type="button" role="menuitemradio" aria-checked="' + (t === prefs.chartTf) + '" data-act="tf-pick" data-arg="' + t + '">' +
        '<b>' + t + '</b><small>' + TF_NAMES[t] + '</small></button>').join('') + '</div>' : '') + '</div>' +
    '<button type="button" class="ct-btn ct-set" data-act="chart-settings" aria-label="Chart settings">' + ic('settings', 21, 1.9) + '</button></div>';
  const ready = !!S && Array.isArray(s.bars) && s.bars.length >= 2 && !ch.failed;
  const area = '<div class="ct-area' + (ui.pointer ? ' pointing' : '') + '" data-key="area" style="--cbg:' + pal.bg + ';--ctext:' + pal.ink + ';--cmuted:' + pal.muted + '">' +
    '<div class="chart-host" id="chartHost" data-key="host" data-own role="img" aria-label="Gold price chart with your trades"></div>' +
    '<div class="chart-legend" id="chartLegend" data-key="legend" data-own aria-hidden="true"></div>' +
    (ready && ch.api && ch.api.priceScale('right').options().autoScale === false ? '<button type="button" class="chart-auto" data-key="auto" data-act="chart-auto" aria-label="Fit the prices to the chart again">Auto</button>' : '') +
    (ready ? '<button type="button" class="chart-now" data-key="now" data-act="chart-now" aria-label="Go to the price now">' + ic('chevsRight', 18, 2) + '</button>'
           : '<div class="chart-empty" data-key="empty">' + ic('candles', 28, 1.6) + '<p>' + (ch.failed ? 'The chart could not load. Check your internet and open this screen again.'
             : S ? 'The chart appears when your bot sends its price.' : 'Waiting for your bot.') + '</p></div>') + '</div>';
  const n = s.positions.length;
  const strip = '<div class="ct-strip" data-key="strip">' +
    (prefs.chartBasket ? basketMini('Buy basket', 'buy', s.buy, s.basketTarget) + basketMini('Sell basket', 'sell', s.sell, s.basketTarget)
      : '<p class="t-small ct-hint">' + (n ? n + ' open ' + (n === 1 ? 'trade' : 'trades') + ' · ' + signedUsd(s.floating) : 'No open trades') + '</p>') + '</div>';
  return { head, body: area + strip };
}
// The chart itself: TradingView Lightweight Charts (assets/, loaded the first time the Chart screen opens), in the app's
// colours or the ones chosen in Custom color. Drag to go back in time, pinch or turn the mouse wheel to zoom; with the
// pointer on, a finger or the mouse reads the candle under it. The small TradingView mark stays, as its licence asks.
const ch = { barMap: new Map(), api: null, host: null, candles: null, line: null, mkC: null, mkL: null, priceLines: [], trails: [], lastKey: '', lastLines: '', lastMarkers: '', lastTrails: '',
             lastTheme: '', lastType: '', first: true, tf: 60, dig: 2, theme: null, lastBar: null, picking: false, extra: [], pointer: null, loading: false, failed: false };
function chartLib() {
  if (window.LightweightCharts) return true;
  if (!ch.loading && !ch.failed) {
    ch.loading = true;
    const sc = document.createElement('script');
    sc.src = 'assets/lightweight-charts-5.4.0.js';
    sc.async = true;
    sc.onload = () => { ch.loading = false; renderAll(); };
    sc.onerror = () => { ch.loading = false; ch.failed = true; sc.remove(); renderAll(); };
    document.head.appendChild(sc);
  }
  return false;
}
const chTime = (sec) => { const d = new Date(sec * 1000); return two(d.getHours()) + ':' + two(d.getMinutes()) + (ch.tf < 60 ? ':' + two(d.getSeconds()) : ''); };
const chFmt = (v) => Number(v).toFixed(ch.dig);
// the price range also takes in the trade lines, so an open trade is never off the screen
function chAutoscale(orig) {
  const r = orig();
  if (!r || !ch.extra.length) return r;
  let lo = r.priceRange.minValue, hi = r.priceRange.maxValue;
  for (const p of ch.extra) { if (p < lo) lo = p; if (p > hi) hi = p; }
  return { priceRange: { minValue: lo, maxValue: hi }, margins: r.margins };
}
function chLegend(b, picked) {
  const el = $('chartLegend');
  if (!el) return;
  if (!b) { el.textContent = ''; return; }
  const up = b[4] >= b[1], c = ch.theme ? (up ? ch.theme.up : ch.theme.down) : '';
  el.innerHTML = (picked ? '<span>' + chTime(b[0]) + '</span>' : '') + '<span>O <b>' + chFmt(b[1]) + '</b></span><span>H <b>' + chFmt(b[2]) + '</b></span>' +
    '<span>L <b>' + chFmt(b[3]) + '</b></span><span>C <b style="color:' + c + '">' + chFmt(b[4]) + '</b></span>';
}
const SCROLL_ON = { vertTouchDrag: true, mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true };
const SCALE_ON = { pinch: true, mouseWheel: true, axisPressedMouseMove: true };
function chInit(host, t) {
  const LC = window.LightweightCharts;
  ch.host = host;
  ch.api = LC.createChart(host, {
    autoSize: true,
    layout: { background: { type: 'solid', color: t.bg }, textColor: t.text, fontSize: 11, fontFamily: 'system-ui, -apple-system, Roboto, "Segoe UI", sans-serif', attributionLogo: true },
    grid: { vertLines: { color: t.grid }, horzLines: { color: t.grid } },
    rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.08 } },
    timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 6, barSpacing: 8, minBarSpacing: 2, tickMarkFormatter: (time) => chTime(time) },
    localization: { timeFormatter: (time) => chTime(time), priceFormatter: (p) => chFmt(p) },
    crosshair: { mode: LC.CrosshairMode.Hidden },
    handleScroll: SCROLL_ON,
    handleScale: SCALE_ON,
    kineticScroll: { touch: true, mouse: false },
  });
  ch.candles = ch.api.addSeries(LC.CandlestickSeries, { priceLineVisible: true, lastValueVisible: true, autoscaleInfoProvider: chAutoscale });
  ch.line = ch.api.addSeries(LC.LineSeries, { lineWidth: 2, priceLineVisible: true, lastValueVisible: true, visible: false, crosshairMarkerRadius: 4, autoscaleInfoProvider: chAutoscale });
  ch.mkC = LC.createSeriesMarkers(ch.candles, []);
  ch.mkL = LC.createSeriesMarkers(ch.line, []);
  ch.api.subscribeCrosshairMove((p) => {
    if (ui.pointer) return;                          // with the pointer on, the line above follows the finger (aim below)
    const dd = p && p.time && p.seriesData ? (p.seriesData.get(ch.candles) || p.seriesData.get(ch.line)) : null;
    ch.picking = !!dd;
    if (!dd) { chLegend(ch.lastBar, false); return; }
    chLegend(dd.open != null ? [p.time, dd.open, dd.high, dd.low, dd.close] : [p.time, dd.value, dd.value, dd.value, dd.value], true);
  });
  // The pointer, as TradingView's crosshair (the owner, 11 Dec 2026): on with its button, or by holding a finger still on
  // the chart; then a finger (or the mouse) moving over the chart reads the price and the time under it, and it stays
  // where it was left. One tap (or click) on the chart turns it off again.
  // The prices, as TradingView too (12 Dec 2026): a finger dragged up or down on the price scale stretches or squeezes
  // them (the mouse does that by itself); once stretched, a drag up or down moves them; a double tap on the price scale,
  // or Auto, fits them to the chart again. Two fingers are a pinch, for the chart itself.
  let down = null, hold = 0, lastAim = null, squeeze = null, scaleTap = 0;
  const fingers = new Set();
  const onScale = (x) => { const w = ch.api ? ch.api.priceScale('right').width() : 0, r = host.getBoundingClientRect(); return w > 0 && x >= r.right - w; };
  const aim = (x, y) => {
    if (!ch.api) return;
    const r = host.getBoundingClientRect(), ser = ch.lastType === 'line' ? ch.line : ch.candles;
    const t = ch.api.timeScale().coordinateToTime(x - r.left), p = ser.coordinateToPrice(y - r.top);
    if (t == null || p == null) return;
    ch.api.setCrosshairPosition(p, t, ser);
    lastAim = [p, t, ser];
    const b = ch.barMap.get(t);                       // the candle under the finger, in the line at the top
    if (b) { ch.picking = true; chLegend(b, true); }
  };
  // the Auto button shows when the prices are not automatic any more (the mouse can change that by itself too)
  const syncAuto = () => setTimeout(() => {
    if (ch.api && (ch.api.priceScale('right').options().autoScale === false) !== !!host.parentNode.querySelector('.chart-auto')) renderAll();
  }, 0);
  host.addEventListener('dblclick', syncAuto);
  host.addEventListener('pointerdown', (e) => {
    if (!ch.api) return;
    if (e.isPrimary) fingers.clear();                    // a new touch: nothing left over from the last one
    fingers.add(e.pointerId);
    clearTimeout(hold);
    if (fingers.size > 1) { if (down) down.moved = true; squeeze = null; return; }
    if (e.pointerType !== 'mouse' && onScale(e.clientX)) {
      const ps = ch.api.priceScale('right'), now = performance.now();
      down = null;
      if (now - scaleTap < 320) { scaleTap = 0; squeeze = null; ps.setAutoScale(true); renderAll(); return; }   // double tap: fitted again
      scaleTap = now;
      const r = ps.getVisibleRange();
      squeeze = r ? { id: e.pointerId, y: e.clientY, from: r.from, to: r.to, moved: false } : null;
      return;
    }
    const d = down = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), moved: false, held: false };
    if (ui.pointer) { if (e.pointerType !== 'mouse') aim(e.clientX, e.clientY); return; }
    if (e.pointerType === 'mouse') return;
    hold = setTimeout(() => {                            // a finger held still: the pointer comes on, right there
      if (down !== d || d.moved || ui.pointer || fingers.size > 1) return;
      d.held = true; ui.pointer = true; renderAll(); aim(d.x, d.y);
    }, 450);
  });
  host.addEventListener('pointermove', (e) => {
    if (squeeze && squeeze.id === e.pointerId) {
      const dy = e.clientY - squeeze.y;
      if (!squeeze.moved && Math.abs(dy) < 4) return;
      if (!squeeze.moved) { squeeze.moved = true; scaleTap = 0; ch.api.priceScale('right').setAutoScale(false); }
      // down squeezes the prices together, up stretches them out, around the middle of the screen
      const f = Math.exp(dy / 160), mid = (squeeze.from + squeeze.to) / 2, half = ((squeeze.to - squeeze.from) / 2) * f;
      ch.api.priceScale('right').setVisibleRange({ from: mid - half, to: mid + half });
      return;
    }
    const mine = !!down && down.id === e.pointerId;
    if (mine && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down.moved = true; if (!ui.pointer) clearTimeout(hold); }
    if (ui.pointer && (e.pointerType === 'mouse' || mine)) aim(e.clientX, e.clientY);
    // a drag that goes more up or down than sideways takes the prices along, as TradingView: they stop being automatic
    // (the chart moves them from where the drag began, so they follow the finger the whole way)
    if (mine && !ui.pointer && !down.free && fingers.size === 1 && (e.pointerType !== 'mouse' || e.buttons & 1)) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.abs(dy) > 18 && Math.abs(dy) > Math.abs(dx)) {
        down.free = true;
        const ps = ch.api.priceScale('right');
        if (ps.options().autoScale) ps.setAutoScale(false);
      }
    }
  });
  const release = (e) => {
    fingers.delete(e.pointerId);
    if (e.type === 'pointerup') syncAuto();
    if (squeeze && squeeze.id === e.pointerId) { const moved = squeeze.moved; squeeze = null; if (moved) renderAll(); return; }   // Auto shows
    clearTimeout(hold);
    const d = down;
    if (!d || d.id !== e.pointerId) return;
    down = null;
    if (!ui.pointer) return;
    if (e.type === 'pointerup' && !d.moved && !d.held && performance.now() - d.at < 350) { ui.pointer = false; renderAll(); return; }   // one tap: off
    if (lastAim) { const a = lastAim; setTimeout(() => { if (ui.pointer && ch.api) ch.api.setCrosshairPosition(a[0], a[1], a[2]); }, 0); }   // it stays where it was left
  };
  host.addEventListener('pointerup', release);
  host.addEventListener('pointercancel', release);
  // inside Telegram a swipe down closes or shrinks the app: not while a finger is on the chart
  const swipes = (on) => { if (!tgAtLeast('7.7')) return; try { if (on) tg.enableVerticalSwipes(); else tg.disableVerticalSwipes(); } catch (e) {} };
  host.addEventListener('touchstart', () => swipes(false), { passive: true });
  const lift = (e) => { if (!e.touches.length) swipes(true); };
  host.addEventListener('touchend', lift);
  host.addEventListener('touchcancel', lift);
}
function chReset() {
  if (ch.api) { try { ch.api.remove(); } catch (e) {} }
  Object.assign(ch, { barMap: new Map(), api: null, host: null, candles: null, line: null, mkC: null, mkL: null, priceLines: [], trails: [], lastKey: '', lastLines: '', lastMarkers: '', lastTrails: '',
                      lastTheme: '', lastType: '', first: true, lastBar: null, picking: false, extra: [], pointer: null });
}
function chApply(d) {
  const LC = window.LightweightCharts, t = d.theme, tk = JSON.stringify(t);
  if (tk !== ch.lastTheme) {
    ch.theme = t;
    ch.api.applyOptions({
      layout: { background: { type: 'solid', color: t.bg }, textColor: t.text },
      grid: { vertLines: { color: t.grid }, horzLines: { color: t.grid } },
      crosshair: { vertLine: { color: t.cross, labelBackgroundColor: t.accent }, horzLine: { color: t.cross, labelBackgroundColor: t.accent } },
    });
    // a rising candle is hollow (unless chosen otherwise), a falling one filled: the two never depend on colour alone
    ch.candles.applyOptions({ upColor: t.hollow ? t.bg : t.up, downColor: t.down, borderUpColor: t.up, borderDownColor: t.down, wickUpColor: t.up, wickDownColor: t.down });
    ch.line.applyOptions({ color: t.accent });
    ch.lastTheme = tk;
  }
  if (d.pointer !== ch.pointer) {
    ch.api.applyOptions(d.pointer
      ? { crosshair: { mode: LC.CrosshairMode.Normal }, handleScroll: false, handleScale: { pinch: true, mouseWheel: true, axisPressedMouseMove: false } }
      : { crosshair: { mode: LC.CrosshairMode.Hidden }, handleScroll: SCROLL_ON, handleScale: SCALE_ON });
    if (!d.pointer) { try { ch.api.clearCrosshairPosition(); } catch (e) {} ch.picking = false; chLegend(ch.lastBar, false); }
    ch.pointer = d.pointer;
  }
  ch.tf = d.tf || 60; ch.dig = d.dig == null ? 2 : d.dig;
  const pf = { type: 'price', precision: ch.dig, minMove: Math.pow(10, -ch.dig) }, isLine = d.type === 'line';
  if (d.type !== ch.lastType) {
    ch.candles.applyOptions({ visible: !isLine, priceFormat: pf });
    ch.line.applyOptions({ visible: isLine, priceFormat: pf });
    ch.lastLines = ''; ch.lastMarkers = ''; ch.lastType = d.type;
  }
  ch.api.applyOptions({ timeScale: { secondsVisible: ch.tf < 60 } });
  const bars = d.bars || [], key = ch.tf + ':' + bars.length + ':' + (bars.length ? bars[0][0] : 0);
  if (key !== ch.lastKey) {
    ch.candles.setData(bars.map((b) => ({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] })));
    ch.barMap = new Map(bars.map((b) => [b[0], b]));
    ch.line.setData(bars.map((b) => ({ time: b[0], value: b[4] })));
    if (ch.first && bars.length) { ch.api.timeScale().scrollToRealTime(); ch.first = false; }
    ch.lastKey = key;
    ch.lastTrails = '';                             // the closed-trade lines are drawn again on the new candles
  } else if (bars.length) {
    const b = bars[bars.length - 1];
    ch.candles.update({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] });
    ch.barMap.set(b[0], b);
    ch.line.update({ time: b[0], value: b[4] });
  }
  ch.lastBar = bars.length ? bars[bars.length - 1] : null;
  if (!ch.picking) chLegend(ch.lastBar, false);
  ch.extra = (d.lines || []).map((l) => l.price).filter((p) => isFinite(p) && p > 0);
  const lk = JSON.stringify(d.lines || []);
  if (lk !== ch.lastLines) {
    const ser = isLine ? ch.line : ch.candles;
    ch.priceLines.forEach((p) => { try { p.s.removePriceLine(p.l); } catch (e) {} });
    ch.priceLines = (d.lines || []).map((l) => ({ s: ser, l: ser.createPriceLine({ price: l.price, color: l.color, lineWidth: 1, lineStyle: l.style, axisLabelVisible: true, title: l.title }) }));
    ch.lastLines = lk;
  }
  const mk = JSON.stringify(d.markers || []);
  if (mk !== ch.lastMarkers) {
    (isLine ? ch.mkL : ch.mkC).setMarkers(d.markers || []);
    (isLine ? ch.mkC : ch.mkL).setMarkers([]);
    ch.lastMarkers = mk;
  }
  // a dotted line from where each closed trade opened to where it closed (as MT5 draws its history)
  const tr = JSON.stringify(d.trails || []);
  if (tr !== ch.lastTrails) {
    ch.trails.forEach((x) => { try { ch.api.removeSeries(x); } catch (e) {} });
    ch.trails = (d.trails || []).map((x) => {
      const ser = ch.api.addSeries(LC.LineSeries, { color: x.color, lineWidth: 1, lineStyle: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
        pointMarkersVisible: true, pointMarkersRadius: 2.5, autoscaleInfoProvider: () => null });
      ser.setData([{ time: x.from[0], value: x.from[1] }, { time: x.to[0], value: x.to[1] }]);
      return ser;
    });
    ch.lastTrails = tr;
  }
}
function chartUpdate() {
  const host = $('chartHost'), s = view();
  if (!host || !app.S || !Array.isArray(s.bars) || s.bars.length < 2 || !chartLib()) return;
  try {
    const pal = chartPalette();
    if (ch.host !== host) { chReset(); chInit(host, pal); }
    chApply(buildChart(s, pal));
  } catch (e) {
    ch.failed = true;
    chReset();
  }
}

/* the chart's own settings (the gear): every switch is kept at once */
function openChartSettings() {
  openSheet('chartset', () => ({ title: 'Chart settings', html: '<div class="card group">' +
    row({ icon: 'candles', label: 'Chart style', right: '<div class="row-seg">' + seg('chartStyle', [{ key: 'candle', label: 'Candles' }, { key: 'line', label: 'Line' }], prefs.chartType, true) + '</div>' }) +
    row({ icon: 'layers', label: 'Show basket', sub: 'The basket boxes, and where a side closes together', right: switchBtn(prefs.chartBasket, 'pref', 'chartBasket', 'Show basket') }) +
    row({ icon: 'grid', label: 'Show grid', sub: 'Where the next pair opens (the grid distance)', right: switchBtn(prefs.chartGrid, 'pref', 'chartGrid', 'Show grid') }) +
    row({ icon: 'history', label: 'History', sub: 'Closed trades with their profit', right: switchBtn(prefs.chartHist, 'pref', 'chartHist', 'History') }) +
    row({ icon: 'trending', label: 'Trade positions', sub: 'Your open buy and sell trades', right: switchBtn(prefs.chartPositions, 'pref', 'chartPositions', 'Trade positions') }) +
    row({ icon: 'palette', label: 'Custom color', sub: 'A light or dark chart, the candle colors', act: 'chart-colors' }) +
    '</div><p class="t-small center">Every change is kept at once.</p>' }));
}

/* Custom color: a light or dark chart and the candle colours, tried on a small chart first; kept only with Apply */
const COLOR_DEFAULT = { theme: 'app', up: null, down: null, hollow: true };
const UP_SWATCHES = [['#077a44', 'Green'], ['#3ccb8f', 'Light green'], ['#0a6dd6', 'Blue'], ['#e6b25c', 'Gold'], ['#0b1426', 'Black'], ['#ffffff', 'White']];
const DOWN_SWATCHES = [['#c42633', 'Red'], ['#ff6b78', 'Light red'], ['#ad4a0c', 'Orange'], ['#8b5cf6', 'Purple'], ['#0b1426', 'Black'], ['#ffffff', 'White']];
function colorPreview(pal) {
  // 16 candles of a made-up move, drawn as the chart will draw them
  const C = [[50, 56, 47, 54], [54, 58, 51, 52], [52, 53, 44, 46], [46, 50, 43, 49], [49, 57, 48, 56], [56, 62, 55, 60], [60, 61, 53, 55], [55, 59, 52, 58],
    [58, 66, 57, 64], [64, 65, 58, 59], [59, 60, 51, 53], [53, 57, 50, 56], [56, 63, 55, 62], [62, 70, 61, 68], [68, 69, 62, 64], [64, 67, 60, 66]];
  const W = 320, H = 150, lo = 40, hi = 72, y = (v) => 12 + ((hi - v) / (hi - lo)) * (H - 24), step = W / (C.length + 1), bw = 10;
  let g = '<rect width="' + W + '" height="' + H + '" rx="14" fill="' + pal.bg + '"/>';
  for (let i = 1; i < 4; i++) g += '<line x1="0" x2="' + W + '" y1="' + (H / 4) * i + '" y2="' + (H / 4) * i + '" stroke="' + pal.grid + '"/>';
  C.forEach((c, i) => {
    const x = step * (i + 0.75), up = c[3] >= c[0], col = up ? pal.up : pal.down, top = y(Math.max(c[0], c[3])), bot = y(Math.min(c[0], c[3]));
    g += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + y(c[1]).toFixed(1) + '" y2="' + y(c[2]).toFixed(1) + '" stroke="' + col + '" stroke-width="1.4"/>';
    g += '<rect x="' + (x - bw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw + '" height="' + Math.max(1.5, bot - top).toFixed(1) + '" rx="1.5" fill="' + (up && pal.hollow ? pal.bg : col) +
      '" stroke="' + col + '" stroke-width="1.4"/>';
  });
  g += '<line x1="0" x2="' + W + '" y1="' + y(66).toFixed(1) + '" y2="' + y(66).toFixed(1) + '" stroke="' + pal.accent + '" stroke-dasharray="3 4"/>';
  return '<svg class="cc-preview" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="How the candles will look">' + g + '</svg>';
}
function pgChartColors() {
  const dft = ui.colorDraft || (ui.colorDraft = Object.assign({}, COLOR_DEFAULT, prefs.chartColors));
  const pal = chartPalette(dft);
  const sw = (side, list, now) => '<div class="swatches" role="radiogroup" aria-label="' + (side === 'up' ? 'Rising candle color' : 'Falling candle color') + '">' +
    list.map((x) => '<button type="button" class="swatch" role="radio" aria-checked="' + (String(now).toLowerCase() === x[0]) + '" aria-label="' + x[1] + '" data-act="color-pick" data-arg="' + side + ':' + x[0] + '" style="--c:' + x[0] + '">' +
      ic('check', 16, 3) + '</button>').join('') +
    '<label class="swatch custom" aria-label="Your own color" style="--c:' + now + '"><input type="color" data-color="' + side + '" value="' + now + '" aria-label="Your own color"></label></div>';
  return { title: 'Custom color', body:
    '<div class="card pad" data-key="preview">' + colorPreview(pal) + '</div>' +
    '<div class="stack" data-key="theme"><h2 class="grp-title" style="margin:0">Chart</h2>' +
      seg('chartTheme', [{ key: 'app', label: 'As the app' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }], dft.theme, true) + '</div>' +
    '<div class="stack" data-key="up"><h2 class="grp-title" style="margin:0">Rising candles</h2>' + sw('up', UP_SWATCHES, pal.up) + '</div>' +
    '<div class="stack" data-key="down"><h2 class="grp-title" style="margin:0">Falling candles</h2>' + sw('down', DOWN_SWATCHES, pal.down) + '</div>' +
    group([row({ icon: 'candles', label: 'Hollow rising candles', sub: 'Rising candles are drawn as an outline', right: switchBtn(dft.hollow !== false, 'color-hollow', null, 'Hollow rising candles') })], '', 'hollow') +
    '<div class="btns" data-key="btns">' + btn('Reset', { kind: 'ghost', act: 'color-reset' }) + btn('Apply', { act: 'color-apply' }) + '</div>' +
    '<p class="t-small center" data-key="note">Nothing changes on the chart until you press Apply.</p>' };
}

/* the menu (the three lines at the top of the chart, as in MT5): the account and every place of the app */
const MENU_ITEMS = [['tab:home', 'home', 'Home'], ['tab:chart', 'candles', 'Chart'], ['tab:trade', 'arrowUpDown', 'Trade'], ['page:bot', 'bot', 'Bot'], ['tab:history', 'history', 'History'], ['page:report', 'report', 'Report'],
  ['page:journal', 'notebook', 'Journal'], ['page:strategy', 'sliders', 'Strategy'], ['page:risk', 'calc', 'Risk calculator'], ['tab:settings', 'settings', 'Settings'], ['page:help', 'help', 'Help']];
function openMenu() {
  openSheet('menu', () => {
    const st = statusView();
    return { title: 'Menu', html: '<div class="menu-acc"><img src="assets/logo-192.png" alt="" width="44" height="44"><div><p class="t-headline">MT5 #' + esc(app.account || '—') + '</p>' +
      '<p class="t-caption">' + esc((app.symbol || 'XAUUSD') + ' · ' + (app.demo ? 'Demo' : st.link)) + '</p></div></div>' +
      '<nav class="menu-list" aria-label="Places">' + MENU_ITEMS.map((x) => {
        const on = x[0] === 'tab:' + tab;
        return '<button type="button" class="menu-it' + (on ? ' on' : '') + '" data-act="menu-go" data-arg="' + x[0] + '"' + (on ? ' aria-current="page"' : '') + '>' + ic(x[1], 22, 1.8) + '<span>' + x[2] + '</span></button>';
      }).join('') + '</nav>' };
  }, { side: 'left', focus: '.menu-it' });
}

/* ---------------------------------------------------------------- Bot: its state, Activate / Pause / Finish, the lot mode, the cooldown */
function scrBot() {
  const S = app.S, s = view(), st = statusView(), third = thirdModeLook(), slotNow = modeSlot(s.mode);
  // a tapped mode lights at once; the bot's answer confirms it, or it goes back after 6 s
  if (ui.modePick && (ui.modePick.slot === slotNow || Date.now() - ui.modePick.at > 6000)) ui.modePick = null;
  const shown = ui.modePick ? ui.modePick.slot : slotNow, ses = sessionsNow();
  const cool = s.cooldown > 0 ? (s.cooldown > 99 ? Math.floor(s.cooldown / 60) + 'm ' + (s.cooldown % 60) + 's left' : s.cooldown + 's left') : 'No cooldown';
  const on = app.online, r = 44, c = 2 * Math.PI * r;
  const head = titleBar('Bot', 'RZGS-PRO · MT5 #' + (app.account || '—'));
  const ring = '<div class="ring" role="img" aria-label="' + esc(st.ring.big + ' ' + st.ring.sub) + '"><svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">' +
    '<circle cx="48" cy="48" r="' + r + '" fill="none" stroke-width="8" style="stroke:var(--surface2)"/>' +
    '<circle cx="48" cy="48" r="' + r + '" fill="none" stroke-width="8" stroke-linecap="round" style="stroke:' + toneVar(st.tone) + '" data-ring="' + st.ring.frac.toFixed(4) + '" data-c="' + c.toFixed(2) + '" data-js="stroke-dasharray"/></svg>' +
    '<div class="ring-in"><span class="ring-big">' + esc(st.ring.big) + '</span><span class="ring-sub">' + esc(st.ring.sub) + '</span></div></div>';
  const out = [];
  out.push('<div class="card pad" data-key="state"><div class="ringrow">' + ring + '<div class="ringrow-main"><p class="status-big">' + esc(st.status) + '</p>' +
      '<p class="t-caption">' + esc(st.meta || st.next) + '</p>' + (S ? chip('Risk ' + st.risk.text.toLowerCase(), st.risk.tone, { dot: true }) : '') + '</div></div>' +
    '<div class="btns mt16">' + btn(!s.paused && S ? 'Active' : 'Activate', { kind: s.paused || !S ? 'primary' : 'secondary', act: 'cmd', arg: 'activate', disabled: !S }) +
      btn(s.paused ? 'Paused' : 'Pause', { kind: s.paused ? 'secondary' : 'ghost', act: 'cmd', arg: 'pause', disabled: !S }) + '</div>' +
    '<div class="divider" style="margin:16px 0"></div>' +
    '<div class="finrow"><div><p class="t-row">' + (s.finish ? 'Finishing this cycle' : 'Finish after this cycle') + '</p><p class="t-caption">The running cycle ends, then the bot stays idle.</p></div>' +
      switchBtn(s.finish, 'finish', null, 'Finish after this cycle', !on) + '</div>' +
    '<p class="t-small mt10">Pause stops new trades; open baskets are still managed.</p></div>');
  const modeOpts = [{ key: 'basic', label: 'Basic' }, { key: 'smart', label: 'Smart' },
    third === 'risk' ? { key: 'high', label: 'Risk' } : { key: 'high', label: 'VIP', icon: third === 'lock' ? 'lock' : 'crown', aria: third === 'lock' ? 'VIP, in the VIP plan' : 'VIP' }];
  out.push('<div class="stack" data-key="mode">' + secHead('Lot mode') + '<div class="card pad">' + seg('mode', modeOpts, S ? shown : null) +
    '<p class="t-caption mt10">Now: ' + esc(modeText(s)) + '. A new mode starts with the next cycle.' +
      (shown === 'smart' ? ' Smart: the grid distance follows the gold session that is open.' : shown === 'high' && third === 'vip' ? ' VIP: a base-lot trade closes when its countdown ends in profit.' : '') +
    '</p></div></div>');
  out.push('<div class="stack" data-key="cool">' + secHead('Cooldown') + '<div class="card pad"><div class="cdrow">' +
      '<span style="color:' + (s.cooldown > 0 ? 'var(--warn)' : 'var(--accent)') + '">' + ic('timer', 22, 1.75) + '</span>' +
      '<p class="t-row' + (s.cooldown > 0 ? ' tone-warn' : '') + '">' + esc(cool) + '</p>' +
      (s.cooldown > 0 ? btn('Cancel', { kind: 'plain', size: 'sm', act: 'cdcancel', disabled: !on }) : '') + '</div>' +
    '<div class="btns mt12">' + [1, 5, 30].map((m) => btn('+' + m + ' min', { kind: 'secondary', size: 'md', act: 'cd', arg: m, disabled: !on })).join('') + '</div>' +
    '<p class="t-small mt10">No new cycle starts until the cooldown ends.</p></div></div>');
  out.push('<div class="stack" data-key="today">' + secHead('Today') + '<div class="card pad"><div class="stats">' +
    stat('TP hits', String(s.tpHits), { big: true }) + stat('Baskets', String(s.baskets), { big: true }) + stat('Cycles', String(s.cycles), { big: true }) +
    stat('Trades', String(s.trades), { big: true, align: 'right' }) + '</div></div></div>');
  out.push(group([
    row({ label: 'Asia', value: ses.asia ? 'Open' : 'Closed', tone: ses.asia ? 'good' : 'neutral' }),
    row({ label: 'London', value: ses.london ? 'Open' : 'Closed', tone: ses.london ? 'good' : 'neutral' }),
    row({ label: 'New York', value: ses.newYork ? 'Open' : 'Closed', tone: ses.newYork ? 'good' : 'neutral' }),
    s.sgrid && (s.mode === 'smart' || s.cMode === 'smart') ? row({ label: 'Smart grid now', value: s.sgrid.now + ' points' }) : '',
  ], 'Gold sessions now', 'sessions'));
  return { head, body: out.join('') };
}

/* ---------------------------------------------------------------- History: closed profit by period, today, each closed result */
function barsHtml(ser) {
  const n = ser.vals.length;
  if (!n) return '<div class="bars-none"><p class="t-row">Not sent by this bot yet</p><p class="t-small">Update the bot to see this period.</p></div>';
  const H = 180, nums = ser.vals.filter((v) => v !== null);
  let hi = Math.max(0, ...nums), lo = Math.min(0, ...nums);
  if (hi - lo < 1) hi = lo + 1;
  const amounts = n <= 12, lossRoom = amounts && nums.some((v) => v < -0.004) ? 16 : 0;   // a loss writes its amount under its bar
  const top = 20, bot = H - 26 - lossRoom, y = (v) => top + ((hi - v) / (hi - lo)) * (bot - top);
  const gap = Math.min(22, 420 / n), every = Math.ceil(n / 7), cw = 100 / n, bwPx = Math.min(26, (0.6 * 350) / n);
  const key = 'bars:' + (ui.playN.history || 0) + ':' + ser.title + ':' + n;
  let h = '<div class="bars" data-key="' + esc(key) + '"><div class="bars-zero" style="top:' + y(0).toFixed(1) + 'px"></div>';
  ser.vals.forEach((v, i) => {
    if (v === null) return;
    const y0 = y(Math.max(v, 0)), y1 = y(Math.min(v, 0)), hh = Math.max(1, y1 - y0), down = v < 0, r = Math.max(0, Math.min(5, bwPx * 0.3, hh)).toFixed(1);
    const color = down ? 'var(--bad)' : i === ser.now || i === ui.barPick ? 'var(--accent)' : 'var(--bar-rest)';
    h += '<i class="bars-b' + (down ? ' down' : '') + '" style="left:calc(' + (cw * (i + 0.5)).toFixed(3) + '% - min(13px, ' + (cw * 0.3).toFixed(3) + '%));width:min(26px, ' + (cw * 0.6).toFixed(3) + '%);top:' +
      y0.toFixed(1) + 'px;height:' + hh.toFixed(1) + 'px;background:' + color + ';border-radius:' + (down ? '0 0 ' + r + 'px ' + r + 'px' : r + 'px ' + r + 'px 0 0') + ';--d:' + Math.round(i * gap) + 'ms"></i>';
    if (amounts) h += '<span class="bars-a" style="left:' + (cw * i).toFixed(3) + '%;width:' + cw.toFixed(3) + '%;top:' + (down ? y1 + 2 : y0 - 17).toFixed(1) + 'px;--d:' + Math.round(i * gap) + 'ms">' +
      Number(v).toFixed(Math.abs(v) >= 100 ? 0 : 1) + '</span>';
  });
  ser.labels.forEach((l, i) => {
    if ((n - 1 - i) % every !== 0) return;                                 // the newest always has its name
    h += '<span class="bars-l' + (i === ser.now ? ' now' : '') + '" style="left:' + (cw * i).toFixed(3) + '%;width:' + cw.toFixed(3) + '%;top:' + (H - 18) + 'px' +
      (ser.vals[i] === null ? ';opacity:.45' : '') + '">' + esc(l) + '</span>';
  });
  h += '<div class="bars-hit">' + ser.vals.map((v, i) => '<button type="button" data-act="bar" data-arg="' + i + '" aria-label="' + esc(ser.labels[i] + ': ' + (v === null ? 'still to come' : signedUsd(v))) + '"></button>').join('') + '</div></div>';
  const sel = ui.barPick !== null && ser.vals[ui.barPick] != null ? ui.barPick : null;
  if (sel !== null) h += '<p class="bars-pick">' + esc(ser.labels[sel]) + ': <b class="' + (ser.vals[sel] < -0.004 ? 'tone-bad' : 'tone-good') + '">' + signedUsd(ser.vals[sel]) + '</b></p>';
  return h;
}
const evKey = (e) => e.t + ':' + e.kind + ':' + String(e.text).length;
/* ---------------------------------------------------------------- History and Report (the owner's sketch, 12 Dec 2026) */
// History: the bar has the menu, then Show (all, buy or sell trades), Sort (close time, profit, volume, trades; the
// chosen one again turns the order round), Period (today, this week, this month, all time) and Report. Under it
// Positions / Baskets / All, the figures of that choice, and the closed trades, by day when they are in time order.
// Report: the period's closed profit by session, day, week or month, its running total and its figures, to refresh and
// to download (a CSV file). Every closed result has one shape, whatever sent it:
//   { key, kind: 'pos' | 'basket', side: 'buy' | 'sell' | 'both', tag, lot (a position), lots (a basket), n (trades),
//     open, close, ot, ct (ms), profit, by: 'tp' | 'basket' | 'all' | 'stop' | 'hand', id (ticket), legs (a basket's trades) }
// A live bot sends only its journal lines for these today (side, level, profit and the minute). The demo, and a bot after
// its next update (S.deals, S.dayStats, S.tz), send every closed trade in full.
const H_RANGES = [{ key: 'today', label: 'Today' }, { key: 'week', label: 'This week' }, { key: 'month', label: 'This month' }, { key: 'all', label: 'All time' }];
const H_RANGES_SHORT = [{ key: 'today', label: 'Today' }, { key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }, { key: 'all', label: 'All time' }];
const H_SIDES = [{ key: 'all', label: 'All trades' }, { key: 'buy', label: 'Buy trades' }, { key: 'sell', label: 'Sell trades' }];
const H_SORTS = [{ key: 'time', label: 'Close time' }, { key: 'profit', label: 'Profit' }, { key: 'volume', label: 'Volume' }, { key: 'trades', label: 'Trades' }];
const H_KINDS = [{ key: 'pos', label: 'Positions' }, { key: 'basket', label: 'Baskets' }, { key: 'all', label: 'All' }];
const H_BY = { tp: 'Take profit', basket: 'Basket target', all: 'Close all', stop: 'Stop out by the broker', hand: 'You' };
const H_ROW = { all: 'Close all', stop: 'Stop out', hand: 'By you' };            // how a trade closed, short, in its row
const H_PAGE = 40;
const SES3 = ['Asia', 'London', 'New York'];

/** the trading day starts at the bot's midnight: its server clock when it sends it (tz, seconds from UTC), else UTC (Exness) */
const tradeTz = () => { const z = view().tz; return typeof z === 'number' && Math.abs(z) <= 50400 ? z * 1000 : 0; };
function periodFrom(range, at = Date.now()) {
  if (range === 'all') return 0;
  const z = tradeTz(), d = new Date(at + z);                       // the server's wall clock, read as UTC
  d.setUTCHours(0, 0, 0, 0);
  if (range === 'week') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  else if (range === 'month') d.setUTCDate(1);
  return d.getTime() - z;
}
const dayStartOf = (ms) => { const z = tradeTz(), d = new Date(ms + z); d.setUTCHours(0, 0, 0, 0); return d.getTime() - z; };
function dayLabel(t) {
  const t0 = periodFrom('today');
  if (t === t0) return 'Today';
  if (t === t0 - 864e5) return 'Yesterday';
  const d = new Date(t + tradeTz());
  return WEEKDAYS[(d.getUTCDay() + 6) % 7] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()];
}
/** the session a moment belongs to, by its UTC hour: Asia until 07:00, London until 12:00, then New York to the day's end */
function sessionOf(ms) {
  const h = new Date(ms).getUTCHours(), z = tradeTz() / 36e5;
  return h >= 7 && h < 12 ? 1 : h >= 12 && h < 24 - z ? 2 : 0;
}
const weekendNow = () => { const d = new Date(Date.now() + tradeTz()).getUTCDay(); return d === 6 || d === 0; };
const durText = (ms) => { const m = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? d + 'd ' + (h % 24) + 'h' : h ? h + 'h ' + (m % 60) + 'm' : m + 'm'; };
const dateTime = (ms) => { const t = new Date(ms); return t.getDate() + ' ' + MONTHS[t.getMonth()] + ' ' + t.getFullYear() + ', ' + two(t.getHours()) + ':' + two(t.getMinutes()); };

/** a journal line of a closed result, in the bot's words ("Buy L1 Hits TP: +1.00$", "Buy Basket Closed: +0.42$ (3 trades)")
 *  or the older ones ("TP hit BUY L1 0.01 +1.00$") */
function closeFromEvent(e) {
  const s = String(e.text || ''), m = s.match(/([+-]?\d[\d,]*(?:\.\d+)?)\s*\$/), basket = e.kind === 'basket';
  const lot = (s.match(/\bL\d{1,2}\s+(\d+\.\d+)\b/) || [])[1];
  return { key: 'e' + e.t + e.kind + s.length, kind: basket ? 'basket' : 'pos', side: /\bbuy\b/i.test(s) ? 'buy' : /\bsell\b/i.test(s) ? 'sell' : 'both',
           tag: (s.match(/\b(L\d{1,2})\b/) || [])[1] || '', lot: lot ? Number(lot) : null, lots: null, n: Number((s.match(/(\d+)\s+trades?/i) || [])[1]) || (basket ? 0 : 1),
           open: null, close: null, ot: null, ct: e.t, profit: m ? Number(m[1].replace(/,/g, '')) : null, by: basket ? 'basket' : 'tp', id: null, legs: null };
}
/** every closed result we know, newest first */
function histItems() {
  const S = app.S;
  if (S && Array.isArray(S.deals)) return S.deals;
  const seen = new Set(), out = [];
  for (const e of app.events.concat(app.kindEvents.tp || [], app.kindEvents.basket || [])) {
    if (e.kind !== 'tp' && e.kind !== 'basket') continue;
    const k = e.t + '|' + e.text;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(closeFromEvent(e));
  }
  return out.sort((a, b) => b.ct - a.ct);
}
const fullHistory = () => !!(app.S && Array.isArray(app.S.deals));

/** what History lists: the period, Positions / Baskets / All, the side, in the chosen order */
function histPick() {
  const range = prefs.histRange, from = periodFrom(range), kind = prefs.histKind, side = prefs.histSide;
  const list = histItems().filter((x) => x.ct >= from && (kind === 'all' || x.kind === kind) && (side === 'all' || x.side === side));
  const by = prefs.histSort, dir = prefs.histDir === 'asc' ? 1 : -1;
  const num = (x) => (by === 'profit' ? x.profit : by === 'volume' ? (x.kind === 'basket' ? x.lots : x.lot) : by === 'trades' ? x.n : x.ct);
  list.sort((a, b) => {
    const p = num(a), q = num(b);
    if (p == null || q == null) return p == null && q == null ? b.ct - a.ct : p == null ? 1 : -1;     // not known: at the end
    return (p - q) * dir || b.ct - a.ct;
  });
  return { range, from, kind, side, list, all: kind === 'all' && side === 'all' };
}
/** the most drawdown and the cycles of a period: today's from the bot; days before from S.dayStats (the demo, a newer bot) */
function rangeDayStats(range) {
  const S = app.S, s = view();
  if (!S) return { dd: null, cycles: null };
  if (range === 'today') return { dd: s.maxDD, cycles: s.cycles };
  if (!Array.isArray(S.dayStats)) return { dd: null, cycles: null };
  const from = periodFrom(range), t0 = periodFrom('today');
  let dd = s.maxDD || 0, cycles = s.cycles || 0;
  for (const d of S.dayStats) if (d.t >= from && d.t < t0) { dd = Math.max(dd, d.dd || 0); cycles += d.cycles || 0; }
  return { dd, cycles };
}
/** the bot's own closed profit for a period (the same figure as Home and Trade), when it sends it */
function periodProfit(range) {
  if (!app.S) return null;
  if (range === 'today') return view().dayProfit;
  const ser = periodSeries(range);
  return ser.empty ? null : rnd(ser.vals.reduce((a, v) => a + (v || 0), 0), 2);
}
/** the figures over History's list: closed profit (the bot's total when nothing is left out), TP hits, baskets, cycles, trades */
function histFigures(pick) {
  const s = view(), today = pick.range === 'today' && !!app.S, ds = rangeDayStats(pick.range), official = pick.all ? periodProfit(pick.range) : null;
  return {
    profit: official != null ? official : rnd(pick.list.reduce((a, x) => a + (x.profit || 0), 0), 2),
    tp: pick.all && today ? s.tpHits : pick.list.filter((x) => x.kind === 'pos' && x.by === 'tp').length,
    baskets: pick.all && today ? s.baskets : pick.list.filter((x) => x.kind === 'basket' && x.by === 'basket').length,
    trades: pick.list.reduce((a, x) => a + (x.n || 0), 0), cycles: ds.cycles, dd: ds.dd,
  };
}

/** each week of the bot's history split into the months its days belong to: by day for the last 14 days, before that the
 *  whole week goes with the month of its Monday (the bot sends weeks only) */
function weekParts(r) {
  const D = 86400, lo = r.day0 - 13 * D, out = [];
  const mk = (sec) => { const d = new Date(sec * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  for (let i = 0; i < r.wk.length; i++) {
    const w = r.wk0 + i * 7 * D, parts = new Map();
    let known = 0;
    for (let k = 0; k < 7; k++) {
      const day = w + k * D;
      if (day < lo || day > r.day0) continue;
      const v = Number(r.d14[Math.round((day - lo) / D)]) || 0;
      known += v;
      parts.set(mk(day), (parts.get(mk(day)) || 0) + v);
    }
    const rest = (Number(r.wk[i]) || 0) - known;
    if (Math.abs(rest) > 0.004 || !parts.size) parts.set(mk(w), (parts.get(mk(w)) || 0) + rest);
    out.push({ w, parts });
  }
  return { list: out, mk };
}
/** the period's closed profit in pieces: today by session, a week by day, a month by week, all time by month */
function periodSeries(range) {
  const s = view(), r = s.rep, D = 86400;
  if (range === 'today') {
    const t0 = periodFrom('today'), cur = sessionOf(Date.now()), vals = [0, 0, 0];
    for (const x of histItems()) if (x.ct >= t0 && x.profit != null) vals[sessionOf(x.ct)] += x.profit;
    return { title: 'today', unit: 'session', labels: SES3.slice(), vals: vals.map((v, i) => (i > cur ? null : rnd(v, 2))), now: cur };
  }
  if (fullHistory()) return seriesFromItems(range);
  if (!r || !Array.isArray(r.d14) || !r.day0 || !Array.isArray(r.wk)) {
    if (range === 'week' && Array.isArray(s.days) && s.days.length) {              // an older bot: only the last 7 days
      const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], today = new Date().getUTCDay(), vals = s.days.slice(-7).map((v) => Number(v) || 0);
      return { title: 'last7', unit: 'day', labels: vals.map((v, i) => (i === vals.length - 1 ? 'Today' : names[(today - (vals.length - 1 - i) + 14) % 7])), vals, now: vals.length - 1 };
    }
    return { title: range, unit: range === 'week' ? 'day' : range === 'month' ? 'week' : 'month', labels: [], vals: [], now: -1, empty: true };
  }
  const wd = (new Date(r.day0 * 1000).getUTCDay() + 6) % 7;
  if (range === 'week') {
    const vals = [], labels = WEEKDAYS.slice();
    for (let i = 0; i < 7; i++) { const k = 13 - wd + i; vals.push(k <= 13 ? rnd(Number(r.d14[k]) || 0, 2) : null); }
    labels[wd] = 'Today';
    return { title: 'week', unit: 'day', labels, vals, now: wd };
  }
  const wp = weekParts(r), cur = wp.mk(r.day0);
  if (range === 'month') {
    const first = Date.UTC(Math.floor(cur / 12), cur % 12, 1) / 1000, wd1 = (new Date(first * 1000).getUTCDay() + 6) % 7, vals = [], labels = [];
    for (let w = first - wd1 * D, i = 1; w <= r.day0; w += 7 * D, i++) {
      const p = wp.list.find((x) => x.w === w);
      vals.push(p ? rnd(p.parts.get(cur) || 0, 2) : null);                      // null: before the bot's first week
      labels.push('Week ' + i);
    }
    return { title: 'month', unit: 'week', labels, vals, now: vals.length - 1 };
  }
  const sums = new Map();
  for (const p of wp.list) for (const [m, v] of p.parts) sums.set(m, (sums.get(m) || 0) + v);
  const m0 = sums.size ? Math.min(cur, ...sums.keys()) : cur, years = Math.floor(m0 / 12) !== Math.floor(cur / 12), vals = [], labels = [];
  for (let m = m0; m <= cur; m++) {
    vals.push(rnd(sums.get(m) || 0, 2));
    labels.push(MONTHS[m % 12] + (years && (m === m0 || m % 12 === 0) ? " '" + String(Math.floor(m / 12)).slice(2) : ''));
  }
  return { title: 'all', unit: 'month', labels, vals, now: vals.length - 1, since: m0 };
}
function periodText(range, ser) {
  if (range === 'today') return 'today';
  if (range === 'week') return 'this week';
  if (range === 'month') return 'in ' + new Date(Date.now() + tradeTz()).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  return ser && ser.since != null ? 'since ' + MONTHS[ser.since % 12] + ' ' + Math.floor(ser.since / 12) : 'so far';
}
/** the Report's figures for a period, over every closed result in it */
function periodStats(range) {
  const from = periodFrom(range), list = histItems().filter((x) => x.ct >= from), s = view(), today = range === 'today' && !!app.S, ds = rangeDayStats(range);
  const profits = list.map((x) => x.profit).filter((v) => v != null), vol = (x) => (x.kind === 'basket' ? x.lots : x.lot);
  return {
    trades: list.reduce((a, x) => a + (x.n || 0), 0),
    tp: today ? s.tpHits : list.filter((x) => x.kind === 'pos' && x.by === 'tp').length,
    baskets: today ? s.baskets : list.filter((x) => x.kind === 'basket' && x.by === 'basket').length,
    cycles: ds.cycles, dd: ds.dd,
    volume: !list.length ? 0 : list.every((x) => vol(x) != null) ? rnd(list.reduce((a, x) => a + vol(x), 0), 2) : null,
    best: profits.length ? Math.max(...profits) : null, worst: profits.length ? Math.min(...profits) : null, list,
  };
}
/** the closed profit in pieces of time, oldest first: a day each where it is known by day, else what a week has left;
 *  [{ t (ms), len (ms), v, week }]. Every closed trade in full (the demo, a newer bot): by day from the trades. */
function profitChunks() {
  const D = 864e5;
  if (fullHistory()) {
    const m = new Map();
    for (const x of histItems()) if (x.profit != null) { const t = dayStartOf(x.ct); m.set(t, (m.get(t) || 0) + x.profit); }
    return [...m].map(([t, v]) => ({ t, len: D, v })).sort((a, b) => a.t - b.t);
  }
  const r = view().rep, z = tradeTz();
  if (!r || !Array.isArray(r.d14) || !Array.isArray(r.wk) || !r.day0) return null;
  const lo = r.day0 - 13 * 86400, out = [];
  r.wk.forEach((v, i) => {                                // a week before the last 14 days: the part not known by day
    const w = r.wk0 + i * 604800;
    if (w >= lo) return;
    let known = 0;
    for (let k = 0; k < 7; k++) { const d = w + k * 86400; if (d >= lo && d <= r.day0) known += Number(r.d14[Math.round((d - lo) / 86400)]) || 0; }
    out.push({ t: w * 1000 - z, len: Math.min(7 * 86400, lo - w) * 1000, v: (Number(v) || 0) - known, week: true });
  });
  r.d14.forEach((v, k) => out.push({ t: (lo + k * 86400) * 1000 - z, len: D, v: Number(v) || 0 }));
  return out.sort((a, b) => a.t - b.t);
}
/** with every closed trade in full, the bars come straight from them: a week by day, a month by week, all time by month */
function seriesFromItems(range) {
  const D = 864e5, z = tradeTz(), t0 = periodFrom(range), items = histItems(), now = Date.now(), wall = (ms) => new Date(ms + z);
  if (range === 'week') {
    const vals = new Array(7).fill(0), wd = (wall(now).getUTCDay() + 6) % 7, labels = WEEKDAYS.slice();
    for (const x of items) if (x.ct >= t0 && x.profit != null) vals[Math.min(6, Math.floor((x.ct - t0) / D))] += x.profit;
    labels[wd] = 'Today';
    return { title: 'week', unit: 'day', labels, vals: vals.map((v, i) => (i > wd ? null : rnd(v, 2))), now: wd };
  }
  if (range === 'month') {
    const w0 = periodFrom('week', t0), vals = [], labels = [];               // from the Monday of the week with the 1st in it
    for (let w = w0, i = 1; w <= now; w += 7 * D, i++) { vals.push(0); labels.push('Week ' + i); }
    for (const x of items) if (x.ct >= t0 && x.profit != null) { const k = Math.floor((x.ct - w0) / (7 * D)); if (k >= 0 && k < vals.length) vals[k] += x.profit; }
    return { title: 'month', unit: 'week', labels, vals: vals.map((v) => rnd(v, 2)), now: vals.length - 1 };
  }
  const mk = (ms) => { const d = wall(ms); return d.getUTCFullYear() * 12 + d.getUTCMonth(); }, cur = mk(now), sums = new Map();
  for (const x of items) if (x.profit != null) sums.set(mk(x.ct), (sums.get(mk(x.ct)) || 0) + x.profit);
  const m0 = sums.size ? Math.min(cur, ...sums.keys()) : cur, years = Math.floor(m0 / 12) !== Math.floor(cur / 12), vals = [], labels = [];
  for (let m = m0; m <= cur; m++) {
    vals.push(rnd(sums.get(m) || 0, 2));
    labels.push(MONTHS[m % 12] + (years && (m === m0 || m % 12 === 0) ? " '" + String(Math.floor(m / 12)).slice(2) : ''));
  }
  return { title: 'all', unit: 'month', labels, vals, now: vals.length - 1, since: m0 };
}
/** the running total over the period's real time: today trade by trade (the sessions under it), a week, a month or all
 *  time day by day (by week where the bot sends only weeks), with the days, dates or months under it */
function runningLine(range, ser) {
  const D = 864e5, now = Date.now(), z = tradeTz();
  if (range === 'today') {
    const t0 = periodFrom('today'), h0 = new Date(t0).getUTCHours(), at = (h) => (((h - h0) % 24) + 24) % 24 / 24;
    const xL = at(7), xN = at(12), pts = [{ x: 0, v: 0, label: 'Start of the day' }];
    let v = 0;
    for (const x of histItems().filter((y) => y.ct >= t0 && y.profit != null).sort((a, b) => a.ct - b.ct)) {
      const d = new Date(x.ct);
      v += x.profit;
      pts.push({ x: Math.min(1, (x.ct - t0) / D), v: rnd(v, 2), label: two(d.getHours()) + ':' + two(d.getMinutes()) });
    }
    const xNow = Math.min(1, (now - t0) / D);
    if (pts.length > 1 && xNow - pts[pts.length - 1].x > 0.004) pts.push({ x: xNow, v: rnd(v, 2), label: 'Now' });
    return { pts, names: [{ x: xL / 2, text: SES3[0] }, { x: (xL + xN) / 2, text: SES3[1] }, { x: (xN + 1) / 2, text: SES3[2] }] };
  }
  const chunks = profitChunks();
  if (!chunks) {                                          // an older bot: one point a piece
    const n = ser.vals.length, pts = [{ x: 0, v: 0, label: 'Start' }];
    let v = 0;
    ser.vals.forEach((val, i) => { if (val == null) return; v += val; pts.push({ x: (i + 1) / n, v: rnd(v, 2), label: ser.labels[i] }); });
    return { pts, names: ser.labels.map((t, i) => ({ x: (i + 0.5) / n, text: t, now: i === ser.now })) };
  }
  const t0 = periodFrom(range), wall = new Date(t0 + z);
  let from = t0, to;
  if (range === 'week') to = t0 + 7 * D;
  else if (range === 'month') to = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth() + 1, 1) - z;
  else { from = chunks.length ? Math.min(chunks[0].t, dayStartOf(now)) : dayStartOf(now); to = Math.max(now, from + D); }
  const X = (ms) => Math.min(1, Math.max(0, (ms - from) / (to - from))), pts = [{ x: 0, v: 0, label: 'Start' }];
  let v = 0;
  for (const c of chunks) {
    if (c.t < from || c.t >= to) continue;                // a week goes with the month of its Monday, as in the bars
    v += c.v;
    const d = new Date(c.t + z);
    pts.push({ x: X(Math.min(c.t + c.len, now)), v: rnd(v, 2), label: c.week ? 'Week of ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] : dayLabel(c.t) });
  }
  let names;
  if (range === 'week') names = WEEKDAYS.map((t, i) => ({ x: (i + 0.5) / 7, text: i === ser.now ? 'Today' : t, now: i === ser.now }));
  else if (range === 'month') names = [1, 8, 15, 22, 29].map((day) => ({ x: X(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), day) - z), text: day + ' ' + MONTHS[wall.getUTCMonth()] }))
    .filter((nm) => nm.x < 0.97);
  else {
    names = [];
    const f = new Date(from + z);
    for (let y = f.getUTCFullYear(), m = f.getUTCMonth(); ; m++) {
      const at = Date.UTC(y, m, 1) - z;
      if (at > to) break;
      const x = X(Math.max(at, from)), nx = X(Math.min(Date.UTC(y, m + 1, 1) - z, to));
      if (nx - x > 0.04) names.push({ x: (x + nx) / 2, text: MONTHS[((m % 12) + 12) % 12] });
    }
  }
  return { pts, names };
}
const niceStep = (raw) => { const p = Math.pow(10, Math.floor(Math.log10(raw > 0 ? raw : 1))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const shortUsd = (v) => (v > 0.004 ? '+' : v < -0.004 ? '−' : '') + '$' + Math.abs(v).toFixed(Math.abs(v) >= 100 || Math.abs(v - Math.round(v)) < 0.005 ? 0 : 2);
/** the running total as a line, its area down to zero, the amounts on the right; a tap reads a point */
function lineHtml(line, key, summary) {
  const pts = line.pts;
  if (pts.length < 2) return '<div class="bars-none"><p class="t-row">Nothing closed yet</p><p class="t-small">The line starts with the first closed trade.</p></div>';
  let hi = Math.max(0, ...pts.map((p) => p.v)), lo = Math.min(0, ...pts.map((p) => p.v));
  if (hi - lo < 1) hi = lo + 1;
  const step = niceStep((hi - lo) / 3);
  hi = Math.ceil(hi / step - 1e-9) * step; lo = Math.floor(lo / step + 1e-9) * step;
  const H = 150, Y = (v) => ((hi - v) / (hi - lo)) * H, X = (x) => x * 100, f = (n) => n.toFixed(2);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + f(X(p.x)) + ' ' + f(Y(p.v))).join('');
  const last = pts[pts.length - 1], area = path + 'L' + f(X(last.x)) + ' ' + f(Y(0)) + 'L0 ' + f(Y(0)) + 'Z';
  let grid = '', yl = '';
  for (let v = lo; v <= hi + step / 1000; v += step) {
    const z = Math.abs(v) < step / 1000;
    grid += '<line class="lc-grid' + (z ? ' zero' : '') + '" x1="0" x2="100" y1="' + f(Y(v)) + '" y2="' + f(Y(v)) + '"/>';
    yl += '<span class="lc-y" style="top:' + Y(v).toFixed(1) + 'px">' + esc(z ? '$0' : shortUsd(v)) + '</span>';
  }
  const pick = ui.linePick != null && ui.linePick > 0 && pts[ui.linePick] ? ui.linePick : pts.length - 1, pp = pts[pick];
  const side = (pp.x < 0.16 ? ' l' : pp.x > 0.84 ? ' r' : '') + (Y(pp.v) < 34 ? ' b' : '');
  let hits = '';
  for (let i = 1; i < pts.length; i++) {
    const a = i === 1 ? 0 : (pts[i - 1].x + pts[i].x) / 2, b = i === pts.length - 1 ? 1 : (pts[i].x + pts[i + 1].x) / 2;
    if (b - a <= 0) continue;
    hits += '<button type="button" data-act="lpick" data-arg="' + i + '" style="left:' + f(a * 100) + '%;width:' + f((b - a) * 100) + '%" aria-label="' + esc(pts[i].label + ': ' + signedUsd(pts[i].v) + ' so far') + '"></button>';
  }
  const every = Math.ceil(line.names.length / 7);
  const names = line.names.map((nm, i) => ((line.names.length - 1 - i) % every ? '' : '<span class="lc-x' + (nm.now ? ' now' : '') + (nm.x < 0.07 ? ' l' : nm.x > 0.93 ? ' r' : '') + '" style="left:' + f(nm.x * 100) + '%">' + esc(nm.text) + '</span>')).join('');
  return '<div class="lc" data-key="lc:' + esc(key) + '" role="img" aria-label="' + esc(summary) + '">' +
    '<div class="lc-plot"><svg class="lc-draw" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + grid +
      '<path class="lc-area" d="' + area + '"/><path class="lc-line" d="' + path + '"/></svg>' +
      '<i class="lc-dot" style="left:' + f(X(pp.x)) + '%;top:' + Y(pp.v).toFixed(1) + 'px"></i>' +
      '<span class="lc-tip' + side + '" style="left:' + f(X(pp.x)) + '%;top:' + Y(pp.v).toFixed(1) + 'px">' + esc(pp.label + ' · ' + signedUsd(pp.v)) + '</span>' +
      '<div class="lc-hit">' + hits + '</div></div>' +
    '<div class="lc-yaxis" aria-hidden="true">' + yl + '</div><div class="lc-xaxis" aria-hidden="true">' + names + '</div></div>';
}

/* the History bar: Show, Sort, Period (each opens its list under it) and Report */
function histMenu(id) {
  const item = (act, key, label, on, end) => '<button type="button" role="menuitemradio" aria-checked="' + on + '" data-act="' + act + '" data-arg="' + key + '"><span>' + esc(label) + '</span>' +
    (end || (on ? ic('check', 18, 2.4) : '')) + '</button>';
  const box = (title, html) => '<div class="ct-menu hmenu" role="menu" aria-label="' + title + '"><p class="hmenu-h">' + title + '</p>' + html + '</div>';
  if (id === 'side') return box('Show', H_SIDES.map((x) => item('h-side', x.key, x.label, x.key === prefs.histSide)).join(''));
  if (id === 'range') return box('Period', H_RANGES.map((x) => item('h-range', x.key, x.label, x.key === prefs.histRange)).join(''));
  return box('Sort by', H_SORTS.map((x) => {
    const on = x.key === prefs.histSort, up = prefs.histDir === 'asc';
    return item('h-sort', x.key, x.label, on, on ? '<span class="hmenu-dir">' + ic(up ? 'arrowUp' : 'arrowDown', 16, 2.4) + '<small>' + sortWord(x.key, prefs.histDir) + '</small></span>' : '');
  }).join(''));
}
const sortWord = (k, d) => (k === 'time' ? (d === 'asc' ? 'oldest first' : 'newest first') : d === 'asc' ? 'lowest first' : 'highest first');
function histTools() {
  const tool = (id, icon, label, on) => '<div class="htw"><button type="button" class="ct-btn' + (on ? ' on' : '') + '" data-act="h-menu" data-arg="' + id + '" aria-haspopup="menu" aria-expanded="' + (ui.hMenu === id) + '" aria-label="' + esc(label) + '">' +
    ic(icon, 21, 1.9) + '</button>' + (ui.hMenu === id ? histMenu(id) : '') + '</div>';
  const side = H_SIDES.find((x) => x.key === prefs.histSide), sort = H_SORTS.find((x) => x.key === prefs.histSort), range = H_RANGES.find((x) => x.key === prefs.histRange);
  return '<div class="bar-tools">' +
    tool('side', 'circleDollarSign', 'Show: ' + side.label, prefs.histSide !== 'all') +
    tool('sort', prefs.histDir === 'asc' ? 'sortUp' : 'sortDown', 'Sort: ' + sort.label + ', ' + sortWord(sort.key, prefs.histDir), prefs.histSort !== 'time' || prefs.histDir !== 'desc') +
    tool('range', 'calendarDays', 'Period: ' + range.label, false) +
    '<button type="button" class="ct-btn" data-act="page" data-arg="report" aria-label="Report">' + ic('report', 21, 1.9) + '</button></div>';
}
/** one closed result: XAUUSD, Buy 0.01, its level; the prices or how it closed; the profit and the time. A full record
 *  (ticket, times, a basket's trades) opens for its details. */
function histRow(x, flat) {
  const open = ui.hOpen === x.key, d = new Date(x.ct), dg = view().dig != null ? view().dig : 2, basket = x.kind === 'basket';
  const when = two(d.getDate()) + '/' + two(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
  const sideW = x.side === 'buy' ? 'Buy' : x.side === 'sell' ? 'Sell' : 'Both sides', vol = basket ? x.lots : x.lot;
  const pl = x.profit == null ? '' : x.profit >= -0.004 ? 'tone-good' : 'tone-bad';
  const name = basket ? (x.by === 'all' ? 'Close all' : sideW + ' basket') : sideW + (vol ? ' ' + lots(vol) : '');
  const top = '<span class="pos-sym">' + esc(app.symbol || 'XAUUSD') + '</span><b class="pos-side ' + esc(x.side) + '">' + esc(name) + '</b>' +
    (basket ? (x.n ? chip(x.n + ' trades', 'neutral', { size: 'xs' }) : '') : x.tag ? chip(x.tag, 'neutral', { size: 'xs' }) : '');
  const why = x.by !== 'tp' && x.by !== 'basket' ? ' · ' + (H_ROW[x.by] || 'Closed') : '';
  const sub = !basket && x.open != null && x.close != null ? '<span class="t-mono pos-px">' + price(x.open, dg) + ' → ' + price(x.close, dg) + esc(why) + '</span>'
    : '<span class="t-small">' + esc((basket && vol ? lots(vol) + ' lots · ' : '') + (H_BY[x.by] || 'Closed')) + '</span>';
  const end = '<span class="pos-end"><b class="pos-pl ' + pl + '">' + (x.profit == null ? '—' : signedUsd(x.profit)) + '</b><span class="pos-time">' + esc(when) + '</span></span>';
  const main = '<span class="pos-main"><span class="pos-top">' + top + '</span>' + sub + '</span>' + end;
  const label = (app.symbol || 'XAUUSD') + ' ' + name + ', ' + (x.profit == null ? '' : signedUsd(x.profit)) + ', closed ' + when;
  if (x.id == null && x.ot == null && !(x.legs && x.legs.length)) return '<div class="pos-wrap" data-key="' + esc(x.key) + '"><div class="pos" role="group" aria-label="' + esc(label) + '">' + main + '</div></div>';
  const det = (l, v, cls) => '<div class="detail"><span>' + esc(l) + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(v) + '</b></div>';
  let rows;
  if (basket) {
    rows = det('Trades', String(x.n || (x.legs ? x.legs.length : '—'))) + (vol ? det('Volume', lots(vol) + ' lots') : '') + det('Closed', dateTime(x.ct)) +
      det('Closed by', H_BY[x.by] || '—') + det('Profit', signedUsd(x.profit), pl);
    if (x.legs && x.legs.length) rows += '<div class="legs">' + x.legs.map((g) => '<div class="leg"><span>' + esc(g.tag + ' · ' + lots(g.lot)) + '</span><span class="t-mono">' +
      price(g.open, dg) + ' → ' + price(g.close, dg) + '</span><b class="' + (g.profit >= -0.004 ? 'tone-good' : 'tone-bad') + '">' + signedUsd(g.profit) + '</b></div>').join('') + '</div>';
  } else {
    rows = (x.id != null ? det('Ticket', '#' + x.id) : '') + det('Type', sideW + (x.tag ? ' · ' + x.tag : '')) + (vol ? det('Volume', lots(vol) + ' lot') : '') +
      (x.ot != null ? det('Opened', dateTime(x.ot)) : '') + (x.open != null ? det('Open price', price(x.open, dg)) : '') + det('Closed', dateTime(x.ct)) +
      (x.close != null ? det('Close price', price(x.close, dg)) : '') + (x.ot != null ? det('Time open', durText(x.ct - x.ot)) : '') +
      det('Closed by', H_BY[x.by] || '—') + det('Profit', signedUsd(x.profit), pl);
  }
  return '<div class="pos-wrap' + (open ? ' open' : '') + '" data-key="' + esc(x.key) + '">' +
    '<button type="button" class="pos" data-act="h-row" data-arg="' + esc(x.key) + '" aria-expanded="' + open + '" aria-label="' + esc(label) + '">' + main + '</button>' +
    '<div class="pos-more" aria-hidden="' + !open + '"><div><div class="details">' + rows + '</div></div></div></div>';
}
function scrHistory() {
  const S = app.S, head = tabBar('History', null, histTools());
  if (!S && !app.polled && !app.demo) return { head, body: skeleton(2, true, 'sk-hsum') + skeleton(5, false, 'sk-hlist') };
  const pick = histPick(), f = histFigures(pick), out = [seg('histKind', H_KINDS, prefs.histKind, true)];
  // the figures of this choice (the owner: "I forgot this about the selection")
  const kindW = { pos: 'positions', basket: 'baskets', all: 'trades' }[pick.kind], sideW = pick.side === 'all' ? 'All' : pick.side === 'buy' ? 'Buy' : 'Sell';
  const tone = f.profit < -0.004 ? ' tone-bad' : f.profit > 0.004 ? ' tone-good' : '';
  out.push('<div class="card pad hsum" data-key="hsum"><p class="t-label">' + esc(H_RANGES.find((x) => x.key === pick.range).label + ' · ' + sideW + ' ' + kindW) + '</p>' +
    '<div class="hsum-top"><div class="hsum-l"><span class="t-small">Closed profit</span><span class="t-large' + tone + '" data-count="' + f.profit.toFixed(2) + '" data-fmt="signed" aria-label="' +
      esc(signedUsd(f.profit)) + '">' + esc(signedUsd(f.profit)) + '</span></div>' +
    '<div class="hsum-r"><span class="t-small">Max drawdown</span><b class="' + (f.dd > 0.004 ? 'tone-bad' : '') + '">' + (f.dd == null ? '—' : f.dd > 0.004 ? percent(-f.dd) : '0.00%') + '</b></div></div>' +
    '<div class="stats mt14">' + stat('TP hits', String(f.tp)) + stat('Baskets', String(f.baskets)) + stat('Cycles', f.cycles == null ? '—' : String(f.cycles)) +
      stat('Trades', String(f.trades), { align: 'right' }) + '</div></div>');
  // the closed trades: by day in time order (each day with its total), one list in any other order
  const shown = pick.list.slice(0, ui.hShow || H_PAGE);
  if (!pick.list.length) {
    const word = { today: 'today', week: 'this week', month: 'this month', all: 'yet' }[pick.range];
    out.push('<div class="card" data-key="hempty">' + empty('history', 'No closed ' + kindW + ' ' + word,
      pick.range === 'today' && weekendNow() ? 'Gold is closed at the weekend.' : !pick.all ? 'Try All trades or another period.' : 'Take profits and closed baskets show here.') + '</div>');
  } else if (prefs.histSort !== 'time') {
    out.push('<div class="card" data-key="hlist">' + shown.map((x) => histRow(x, true)).join('') + '</div>');
  } else {
    const days = [], sums = new Map();
    for (const x of pick.list) { const t = dayStartOf(x.ct); sums.set(t, (sums.get(t) || 0) + (x.profit || 0)); }
    for (const x of shown) { const t = dayStartOf(x.ct), last = days[days.length - 1]; if (last && last.t === t) last.items.push(x); else days.push({ t, items: [x] }); }
    out.push(days.map((g) => {
      const sum = sums.get(g.t) || 0;
      return '<section class="grp" data-key="hd' + g.t + '"><div class="hday"><h2 class="grp-title">' + esc(dayLabel(g.t)) + '</h2><span class="hday-sum ' + (sum < -0.004 ? 'tone-bad' : 'tone-good') + '">' +
        signedUsd(sum) + '</span></div><div class="card">' + g.items.map((x) => histRow(x, false)).join('') + '</div></section>';
    }).join(''));
  }
  if (pick.list.length > shown.length) out.push(btn('Show ' + Math.min(H_PAGE, pick.list.length - shown.length) + ' more', { kind: 'ghost', size: 'md', act: 'h-more', cls: 'wide', key: 'hmore' }));
  if (app.demo) out.push('<p class="t-small center" data-key="hnote">Demo figures. Nothing here is a real account.</p>');
  else if (S && !fullHistory()) out.push('<p class="t-small center" data-key="hnote">Lots, prices and tickets of closed trades show after the next bot update.</p>');
  return { head, body: out.join('') };
}

/* the Report page */
function pgReport() {
  const range = prefs.histRange, S = app.S;
  const tool = (act, icon, label, busy) => '<button type="button" class="ct-btn' + (busy ? ' busy' : '') + '" data-act="' + act + '" aria-label="' + esc(label) + '"' + (busy ? ' aria-busy="true" disabled' : '') + '>' + ic(icon, 20, 2) + '</button>';
  const right = '<div class="rep-tools">' + tool('rep-refresh', 'refresh', 'Refresh the report', ui.repBusy) + tool('rep-download', 'download', 'Download the report') + '</div>';
  const out = [seg('histRange', H_RANGES_SHORT, range, true)];
  if (!S && !app.polled && !app.demo) return { title: 'Report', right, body: out.join('') + skeleton(3, true, 'sk-rep') };
  const ser = periodSeries(range), st = seriesStats(ser), ps = periodStats(range), unit = ser.unit, official = periodProfit(range);
  const total = official != null ? official : rnd(st.total, 2), line = runningLine(range, ser), endV = line.pts[line.pts.length - 1].v;
  // the sessions come from the journal on a bot of today: when they do not add up to its own total, say so
  const off = range === 'today' && !fullHistory() && S && Math.abs(ser.vals.reduce((a, v) => a + (v || 0), 0) - total) > 0.01;
  out.push('<div class="card pad" data-key="rep-total"><p class="t-label">Closed profit ' + esc(periodText(range, ser)) + '</p>' +
    (ser.empty ? '<p class="t-display total">—</p>' : '<p class="t-display total' + (total < -0.004 ? ' tone-bad' : '') + '" data-count="' + total.toFixed(2) + '" data-fmt="signed" aria-label="' + esc(signedUsd(total)) + '">' + esc(signedUsd(total)) + '</p>') +
    '<div class="stats mt10 rep-st">' + stat('Average a ' + unit, ser.empty ? '—' : signedUsd(st.average)) + stat('Best ' + unit, ser.empty ? '—' : signedUsd(st.best), { tone: st.best > 0.004 ? 'good' : 'neutral' }) +
      stat('Worst ' + unit, ser.empty ? '—' : signedUsd(st.worst), { tone: st.worst < -0.004 ? 'bad' : 'neutral', align: 'right' }) + '</div>' +
    '<div class="mt16">' + barsHtml(ser) + '</div>' + (off ? '<p class="t-small mt10">The sessions add up the bot’s journal, so they can be a little under its total.</p>' : '') + '</div>');
  const g = [
    ['Trades closed', String(ps.trades)], ['TP hits', String(ps.tp)], ['Baskets', String(ps.baskets)], ['Cycles', ps.cycles == null ? '—' : String(ps.cycles)],
    ['Volume', ps.volume == null ? '—' : lots(ps.volume) + ' lots'], ['Max drawdown', ps.dd == null ? '—' : ps.dd > 0.004 ? percent(-ps.dd) : '0.00%', ps.dd > 0.004 ? 'bad' : ''],
    ['Best close', ps.best == null ? '—' : signedUsd(ps.best), ps.best > 0.004 ? 'good' : ''], ['Worst close', ps.worst == null ? '—' : signedUsd(ps.worst), ps.worst < -0.004 ? 'bad' : ''],
  ];
  out.push('<div class="stack" data-key="rep-stats">' + secHead('Statistics') + '<div class="card pad">' +
    '<div class="lc-head"><span class="t-label">Running total</span><b class="' + (endV < -0.004 ? 'tone-bad' : endV > 0.004 ? 'tone-good' : '') + '">' + signedUsd(endV) + '</b></div>' +
    lineHtml(line, range, 'Running total of closed profit ' + periodText(range, ser) + ': ' + signedUsd(endV)) +
    '<div class="rep-grid">' + g.map((x) => '<div class="eq-it"><span>' + esc(x[0]) + '</span><b' + (x[2] ? ' class="tone-' + x[2] + '"' : '') + '>' + esc(x[1]) + '</b></div>').join('') + '</div></div></div>');
  if (app.demo) out.push('<p class="t-small center" data-key="rnote">Demo figures. Nothing here is a real account.</p>');
  else if (S && !fullHistory() && range !== 'today') out.push('<p class="t-small center" data-key="rnote">Cycles, volume and max drawdown before today show after the next bot update.</p>');
  return { title: 'Report', right, body: out.join('') };
}
/** the report as a CSV file: the figures, the pieces, then every closed result of the period */
function reportCsv() {
  const range = prefs.histRange, ser = periodSeries(range), st = seriesStats(ser), ps = periodStats(range), official = periodProfit(range);
  const total = official != null ? official : st.total, unit = ser.unit, n2 = (v) => (v == null ? '' : Number(v).toFixed(2));
  const iso = (ms) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  const q = (v) => { const t = v == null ? '' : String(v); return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const rows = [['RZGS-PRO report'], ['Account', '#' + (app.account || '')], ['Symbol', app.symbol || 'XAUUSD'], ['Period', 'Closed profit ' + periodText(range, ser)],
    ['Made (UTC)', iso(Date.now())], [], ['Closed profit', n2(total)], ['Average a ' + unit, n2(st.average)], ['Best ' + unit, n2(st.best)], ['Worst ' + unit, n2(st.worst)],
    ['Trades closed', ps.trades], ['TP hits', ps.tp], ['Baskets', ps.baskets], ['Cycles', ps.cycles == null ? '' : ps.cycles], ['Volume (lots)', ps.volume == null ? '' : ps.volume],
    ['Max drawdown %', ps.dd == null ? '' : n2(ps.dd)], [], [unit.charAt(0).toUpperCase() + unit.slice(1), 'Closed profit']];
  ser.labels.forEach((l, i) => rows.push([l, n2(ser.vals[i])]));
  rows.push([], ['Closed (UTC)', 'Type', 'Side', 'Level', 'Lots', 'Trades', 'Open price', 'Close price', 'Profit', 'Closed by', 'Ticket']);
  for (const x of ps.list.slice().sort((a, b) => a.ct - b.ct)) {
    rows.push([iso(x.ct), x.kind === 'basket' ? 'Basket' : 'Position', x.side, x.tag || '', x.kind === 'basket' ? x.lots : x.lot, x.n, x.open, x.close, n2(x.profit), H_BY[x.by] || '', x.id]);
  }
  return rows.map((r) => r.map(q).join(',')).join('\r\n') + '\r\n';
}
async function downloadReport() {
  const name = 'rzgs-report-' + prefs.histRange + '-' + new Date().toISOString().slice(0, 10) + '.csv', blob = new Blob([reportCsv()], { type: 'text/csv' });
  try {                                                  // a phone: its share sheet (save to files, send in Telegram ...)
    const file = new File([blob], name, { type: 'text/csv' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'RZGS-PRO report' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Report saved: ' + name);
}

/* ---------------------------------------------------------------- Settings: every setting in one place */
// (the owner, 9 Dec 2026: "the setting is in all the setting not in tools or trade anymore, like theme dark or light,
// enable history chart or not"): the account at the top, then grouped rows (Bot, Chart, App, Security, Support), Log out.
const THEMES = [
  { key: 'dark', label: 'Neon dark', sub: 'Cyan and lime on dark, like the website', icon: 'moon' },
  { key: 'light', label: 'Light', sub: 'White and soft blue', icon: 'sun' },
  { key: 'system', label: 'Phone setting', sub: 'Light or neon dark, as your phone is set', icon: 'phone' },
];
function scrSettings() {
  const S = app.S, s = view(), st = statusView();
  const dot = app.demo ? 'var(--accent)' : st.linkTone === 'good' ? 'var(--good)' : st.linkTone === 'warn' ? 'var(--warn)' : 'var(--bad)';
  const out = [];
  out.push('<button type="button" class="card profile" data-key="profile" data-act="page" data-arg="account" aria-label="Account MT5 ' + esc(app.account || '') + '">' +
    '<span class="avatar"><img src="assets/logo-192.png" alt="" width="68" height="68"><i style="background:' + dot + '"></i></span>' +
    '<span class="profile-main"><span class="profile-name">MT5 #' + esc(app.account || '—') + '</span>' +
    '<span class="t-caption">' + esc((app.symbol || 'XAUUSD') + (app.demo ? ' · Demo' : '')) + '</span>' +
    (S ? '<span style="margin-top:4px">' + chip('License ' + s.license, licTone(s)) + '</span>' : '') + '</span>' + ic('chevRight', 22, 2, 'row-chev') + '</button>');
  out.push(acctGroup());
  out.push(group([
    row({ icon: 'sliders', label: 'Strategy', sub: 'Take profit, grid, basket, levels', act: 'page', arg: 'strategy' }),
    row({ icon: 'shield', label: 'Risk Management', sub: 'Max lots, equity stop, daily target', act: 'page', arg: 'protection' }),
    s.cfg.vip ? row({ icon: 'crown', label: 'VIP Mode', sub: 'VIP grid, for VIP users only', act: 'page', arg: 'vip' })
      : row({ icon: 'crown', label: 'VIP Mode', sub: 'VIP grid, for VIP users only', act: 'vip-lock' }).replace(ic('chevRight', 20, 2, 'row-chev'), '<span class="row-lock" title="For VIP users">' + ic('lock', 18, 2) + '</span>' + ic('chevRight', 20, 2, 'row-chev')),
    row({ icon: 'calc', label: 'Risk calculator', sub: 'If gold keeps moving one way', act: 'page', arg: 'risk' }),
  ], 'Bot setting', 'g-bot'));
  out.push(group([
    row({ icon: 'palette', label: 'Appearance', value: { system: 'Phone setting', light: 'Light', dark: 'Neon dark' }[prefs.theme], act: 'page', arg: 'appearance' }),
    row({ icon: 'bell', label: 'Notifications alerts', sub: 'TP hits, baskets, risk warnings', act: 'page', arg: 'alerts' }),
    row({ icon: 'play', label: 'Tutorial', sub: 'The five tabs, one by one', act: 'tour' }),
  ], 'App', 'g-app'));
  out.push(group([
    row({ icon: 'lock', label: 'Change app password', act: 'page', arg: 'password' }),
    row({ icon: 'phone', label: 'Manage devices', value: app.devices == null ? null : app.devices + (app.devices === 1 ? ' device' : ' devices'), act: 'page', arg: 'devices' }),
  ], 'Security', 'g-sec'));
  out.push(group([
    row({ icon: acctIn() ? 'dashboard' : 'home', label: acctIn() ? 'My account' : 'Website', sub: acctIn() ? 'Plans, payments, your profile and tasks' : 'rzgspro.com', act: 'site' }),
    row({ icon: 'help', label: 'Help', act: 'page', arg: 'help' }),
    row({ icon: 'info', label: 'About', act: 'page', arg: 'about' }),
  ], 'Support', 'g-sup'));
  out.push(group([row({ icon: 'logout', danger: true, label: app.demo ? 'Leave the demo' : 'Log out', act: 'signout-ask', chevron: false })], '', 'g-out'));
  out.push('<p class="app-foot" data-key="foot">' + APP_NAME + (app.demo ? ' · Demo mode' : '') + '</p>');
  return { head: tabBar('Settings'), body: out.join('') };
}
/* ---------------------------------------------------------------- Home (the owner's sketch, 11 Dec 2026: "I want this home screen") */
// A greeting with the account and a bell for the bot's alerts; the Balance card with the bot's state, the gold session
// now on a half gauge and three ways on (Balance, Bot, History); posters, banners and news that slide; the tools (a row
// of four, or all eight); the plan and how long it still runs; the plans to choose from.
const AUTH_KEY = 'sb-zaziizzsbytkdlatoutv-auth-token';
const DAY_MS = 86400000;
const PRICE_DEFAULT = { vip: { month: 19, year: 189, year_off: 17, year_save: 39 }, elite: { month: 5, year: 45, year_save: 15, months_free: 3 } };
// the plans as the website sells them (plans.js); `id` is the plan's name on the website
const PLAN_INFO = {
  trial: { name: 'Free', icon: 'zap', tone: 'neutral', lead: 'Get familiar with the strategy.',
           get: ['The same RZGS-PRO gold bot as Elite', 'Bot file and Bot Password on your dashboard', 'This control app', 'P/L report in your account'] },
  elite: { name: 'Elite', icon: 'hexagon', tone: 'accent', lead: 'For traders with a partner broker account.',
           get: ['The RZGS-PRO gold bot for 30 days', 'Bot file and Bot Password on your dashboard', 'This control app', 'P/L report in your account'] },
  vip: { name: 'VIP', icon: 'crown', tone: 'vip', lead: 'VIP mode, at any broker you like.',
         get: ['Everything in Elite', 'VIP mode: a first trade in profit closes after a short countdown', 'Your own VIP grid distance, set in the app', 'Keep your own broker: no partner account needed'] },
};
const cash = (n) => '$' + (Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(2));
const dateText = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// What the website knows, for someone also logged in there on this device: their name and picture (kept here by the
// website, "rzgs_profile"), their plan and its dates (web_my_checkout, with their own website sign-in), and the prices
// of the moment (web_prices). Inside Telegram there is no website sign-in: the plan then comes from the bot itself.
const site = { profile: null, licence: null, trialUsed: false, prices: null, at: 0, busy: false };
const prices = () => ({ vip: Object.assign({}, PRICE_DEFAULT.vip, site.prices && site.prices.vip), elite: Object.assign({}, PRICE_DEFAULT.elite, site.prices && site.prices.elite) });
function siteSession() {
  try {
    const s = JSON.parse(store.get(AUTH_KEY) || 'null');
    if (s && s.access_token && (s.expires_at || 0) * 1000 > Date.now() + 30000) return s;   // a sign-in still good (never renewed here)
  } catch (e) {}
  return null;
}
function readProfile() { try { return JSON.parse(store.get('rzgs_profile') || 'null'); } catch (e) { return null; } }
async function loadSite(force) {
  if (app.demo || site.busy || (!force && Date.now() - site.at < 5 * 60000)) return;
  site.busy = true; site.at = Date.now();
  site.profile = readProfile();
  const asks = [fetch(SERVER + 'web_prices', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: APIKEY }, body: '{}' })
    .then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && d.vip && d.elite) site.prices = d; }).catch(() => {})];
  const session = siteSession();
  if (session) {
    asks.push(fetch(SERVER + 'web_my_checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: APIKEY, Authorization: 'Bearer ' + session.access_token }, body: '{}' })
      .then((r) => (r.ok ? r.json() : null)).then((d) => {
        if (!d || !d.ok) return;
        // only the plan and its dates are kept: the passwords in the same answer are never kept or shown here
        const l = d.licence;
        site.licence = l ? { plan: String(l.plan || ''), mt5: String(l.mt5 || ''), starts: Date.parse(l.starts_at), ends: Date.parse(l.expires_at) } : null;
        site.trialUsed = !!d.trial_used;
      }).catch(() => {}));
  }
  await Promise.all(asks);
  site.busy = false;
  renderAll();
}

/** the plan this bot runs on: from the website when it is the same MT5 account, otherwise from the bot's own license */
function myPlan() {
  const now = Date.now();
  let p = null;
  if (app.demo) p = { source: 'demo', id: 'vip', starts: now - 19 * DAY_MS - 5 * 3600000, ends: now + 11 * DAY_MS - 5 * 3600000 };
  else if (site.licence && site.licence.mt5 && site.licence.mt5 === String(app.account) && site.licence.starts && site.licence.ends) {
    p = { source: 'site', id: site.licence.plan === 'diamond' ? 'vip' : site.licence.plan, starts: site.licence.starts, ends: site.licence.ends };
  }
  if (p) {
    const total = Math.max(1, Math.round((p.ends - p.starts) / DAY_MS)), left = Math.max(0, Math.ceil((p.ends - now) / DAY_MS));
    return Object.assign(p, { info: PLAN_INFO[p.id] || PLAN_INFO.elite, total, left, billing: p.id === 'trial' ? 'trial' : total > 62 ? 'year' : 'month', ended: p.ends <= now, lifetime: false });
  }
  const S = app.S;
  if (!S) return null;
  const lic = String(S.license || ''), d = lic.match(/(\d+)\s*d/i), h = lic.match(/(\d+)\s*h/i), lifetime = /lifetime/i.test(lic);
  const known = lifetime || !!d || !!h;
  const left = d ? Number(d[1]) + (h && Number(h[1]) > 0 ? 1 : 0) : h ? 1 : 0;   // a part of a day counts as a day
  const id = S.cfg && S.cfg.vip === true ? 'vip' : null;
  return { source: 'bot', id, info: id ? PLAN_INFO.vip : null, total: left > 31 ? 365 : 30, left, billing: null, starts: null, ends: null,
           ended: S.licTone === 'bad', lifetime, known, text: lic };
}
/** closed profit since a moment, from the bot's history: by day for the last 14 days, by week before that */
function profitSince(s, ms) {
  const r = s.rep, D = 86400, from = Math.floor(ms / 1000);
  if (!r || !Array.isArray(r.d14) || !r.day0) return null;
  let sum = 0;
  if (from >= r.day0 - 13 * D) {
    for (let k = 0; k < 14; k++) if (r.day0 - (13 - k) * D + D > from) sum += Number(r.d14[k]) || 0;
    return sum;
  }
  if (!Array.isArray(r.wk) || !r.wk.length) return null;
  for (let i = 0; i < r.wk.length; i++) if (r.wk0 + i * 7 * D + 7 * D > from) sum += Number(r.wk[i]) || 0;
  return sum;
}
/** the next step for this plan, in the box under it (as the website's account menu says it) */
function upgradeOffer(p) {
  const pr = prices();
  if (!p || p.lifetime) return null;
  if (p.source === 'bot' && !p.id) return { icon: 'crown', tone: 'vip', title: 'Unlock VIP mode', text: 'Any broker, from ' + cash(pr.vip.month) + ' a month.', button: 'Go VIP', url: './#vip' };
  if (p.ended) return { icon: 'calendarCheck', tone: 'accent', title: 'Renew your plan', text: 'Renew to keep your bot trading.', button: 'See plans', url: './#plans' };
  if (p.id === 'trial') return { icon: 'hexagon', tone: 'accent', title: 'Go Elite', text: '30 days for ' + cash(pr.elite.month) + ' a month.', button: 'Upgrade', url: './#plans' };
  if (p.id === 'elite') return { icon: 'crown', tone: 'vip', title: 'Unlock VIP mode', text: 'Any broker, from ' + cash(pr.vip.month) + ' a month.', button: 'Go VIP', url: './#vip' };
  if (p.id === 'vip' && p.billing === 'month') return { icon: 'crown', tone: 'vip', title: 'VIP for a year', text: '12 months for ' + cash(pr.vip.year) + ' (save ' + pr.vip.year_off + '%) when you renew.', button: 'See plans', url: './#vip' };
  return null;
}

/** "VIP", "Smart", "Basic": the mode of the cycle that runs */
function modeName(s) {
  const m = s.positions && s.positions.length ? s.cMode : s.mode;
  return m === 'high' ? 'High risk' : m === 'vip' ? 'VIP' : sentence(m || 'basic');
}
/** the next trade the grid waits for: "Next: Buy 0.02 at 4,117.30" */
function nextText(s, st) {
  const S = app.S, d = s.dig != null ? s.dig : 2, lot = s.nextLot ? ' ' + Number(s.nextLot).toFixed(2) : '';
  if (!S || !app.online) return st.next;
  if (st.flat) return st.next === '-' ? 'Next: when you press Activate' : 'Next: ' + st.next.charAt(0).toLowerCase() + st.next.slice(1);
  if (s.nextDn && s.nextUp) {                              // both sides wait: the one nearer the price now
    const buy = !s.bid || Math.abs(s.bid - s.nextDn) <= Math.abs(s.nextUp - s.bid);
    return 'Next: ' + (buy ? 'Buy' : 'Sell') + lot + ' at ' + price(buy ? s.nextDn : s.nextUp, d);
  }
  if (s.nextDn) return 'Next: Buy' + lot + ' at ' + price(s.nextDn, d);
  if (s.nextUp) return 'Next: Sell' + lot + ' at ' + price(s.nextUp, d);
  return 'Next: take profit or the basket';
}
/** the levels as a half ring of segments: lit up to the level now, "L1 of L12" and the risk under it */
function levelGauge(s, st) {
  const max = Math.max(1, Math.min(20, s.smart ? s.sMax || s.maxLevels || 12 : s.maxLevels || 12));
  const now = st.flat ? 0 : Math.min(max, s.smart ? (s.sSteps || 0) + 1 : s.level || 0);
  const gap = max > 12 ? 3 : 4, span = (180 - gap * (max - 1)) / max, R = 40, cx = 50, cy = 50;
  const pt = (a) => { const r = (a * Math.PI) / 180; return (cx + R * Math.cos(r)).toFixed(2) + ' ' + (cy + R * Math.sin(r)).toFixed(2); };
  let arcs = '';
  for (let i = 0; i < max; i++) {
    const a0 = 180 + i * (span + gap), a1 = a0 + span;
    arcs += '<path class="lv-seg' + (i < now ? ' on' : '') + '" style="--d:' + i * 40 + 'ms" d="M' + pt(a0) + ' A' + R + ' ' + R + ' 0 0 1 ' + pt(a1) + '"/>';
  }
  const tag = s.smart ? 'S' : 'L', risk = st.risk || { text: 'Safe', tone: 'good' };
  return { arcs, big: now ? tag + now : '--', of: 'of ' + tag + max, sub: 'Risk: ' + risk.text, tone: risk.tone || 'good',
    label: (now ? 'Level ' + now : 'No open level') + ' of ' + max + ', risk ' + String(risk.text).toLowerCase() };
}

/* the bell: alerts from the bot that came after the journal was last opened */
const seenKey = () => 'rz_seen' + (app.account && !app.demo ? '_' + app.account : '');
const seenAt = () => Number(store.get(seenKey()) || store.get('rz_seen') || 0);
const newAlerts = () => app.events.filter((e) => e.t > seenAt() && e.kind !== 'cool' && e.kind !== 'cmd' && prefs.logShow[e.kind] !== false).length;
function markSeen() { store.set(seenKey(), String(Date.now())); }

/* the slides: the owner's own backgrounds (9 Marketing), the words written here so they stay sharp. To add one: copy a
   line, give it a picture in assets/banners and a link (./#vip, ./#plans, dashboard#awards, a t.me link) or none. */
function slideList() {
  const pr = prices();
  return [
    { key: 'vip', chip: 'VIP plan', title: 'VIP mode, at any broker you like', text: 'From ' + cash(pr.vip.month) + ' a month', go: 'Go VIP', url: './#vip' },
    { key: 'elite', chip: 'Elite plan', title: 'A year of Elite, ' + (pr.elite.months_free || 3) + ' months free', text: cash(pr.elite.year) + ' for 12 months', go: 'See plans', url: './#plans' },
    { key: 'invite', chip: 'Invite friends', title: 'Invite 5 friends, get 1 month of Elite free', text: 'It counts when each friend gets their bot', go: 'Invite friends', url: 'manage-account#affiliate' },
    { key: 'community', chip: 'Community', title: 'Join the RZGS-PRO traders on Telegram', text: 'News, help and updates in one place', go: 'Join', url: TELEGRAM_GROUP },
    { key: 'news', chip: 'New', title: 'A new home for your bot', text: 'Your balance, your plan and every tool in one place', go: null },
  ];
}
let slideHold = 0;
function slideTo(i) {
  const track = document.querySelector('#tab-home .slides-track');
  if (!track || !track.children.length) return;
  const n = track.children.length, k = ((Number(i) % n) + n) % n;
  track.scrollTo({ left: track.children[k].offsetLeft, behavior: reduced() ? 'auto' : 'smooth' });
}
document.addEventListener('scroll', (e) => {
  const t = e.target;
  if (!t || !t.classList || !t.classList.contains('slides-track')) return;
  const k = Math.round(t.scrollLeft / Math.max(1, t.clientWidth + 12));
  if (k === ui.slide) return;
  ui.slide = k;
}, true);
// they move on every 5 seconds while Home is open; never while a finger or the mouse is on them, nor for less motion
const holdSlides = (e) => { if (e.target.closest && e.target.closest('.slides')) slideHold = Date.now() + 8000; };
document.addEventListener('pointerdown', holdSlides, true);
document.addEventListener('pointerover', holdSlides, true);
document.addEventListener('focusin', holdSlides, true);
setInterval(() => {
  if (reduced() || document.hidden || tab !== 'home' || page || sheet || $('main').hidden || Date.now() < slideHold) return;
  slideTo(ui.slide + 1);
}, 5000);

/* the tools: a row of four, or all eight */
const TOOLS = [
  { key: 'strategy', label: 'Strategy', icon: 'sliders' },
  { key: 'protection', label: 'Protection', icon: 'shield' },
  { key: 'vip', label: 'VIP mode', icon: 'crown', tone: 'vip' },
  { key: 'risk', label: 'Risk calculator', icon: 'calc' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
  { key: 'invite', label: 'Affiliate program', icon: 'gift' },
  { key: 'plan', label: 'Plan', icon: 'calendarCheck' },
  { key: 'community', label: 'Community', icon: 'send' },
];
function toolsRow(list, hidden) {
  return '<div class="tools-row">' + list.map((t) => '<button type="button" class="tool' + (t.tone ? ' ' + t.tone : '') + '" data-act="tool" data-arg="' + t.key + '"' + (hidden ? ' tabindex="-1"' : '') + '>' +
    '<span class="tool-ic">' + ic(t.icon, 24, 1.75) + '</span><span>' + esc(t.label) + '</span></button>').join('') + '</div>';
}
function openTool(k) {
  if (k === 'strategy' || k === 'protection' || k === 'risk') openPage(k);
  else if (k === 'vip') { if (view().cfg.vip === true) openPage('vip'); else openVip(); }
  else if (k === 'settings') showTab('settings');
  else if (k === 'invite') openUrl('manage-account#affiliate');
  else if (k === 'community') openUrl(TELEGRAM_GROUP);
  else if (k === 'plan') {
    const box = document.querySelector('#tab-home [data-key="plan"]');
    if (box) box.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  }
}

function scrHome() {
  const S = app.S, s = view(), st = statusView(), prof = app.demo ? null : site.profile || readProfile();
  if (S && ui.lastEq && s.equity !== ui.lastEq) ui.eqDir = s.equity > ui.lastEq ? 1 : -1;   // which way the equity went last
  if (S) ui.lastEq = s.equity;
  const first = prof ? String(prof.full_name || prof.username || '').trim().split(/\s+/)[0] : '';
  const hello = 'Hello, ' + (first || 'Trader');
  const pic = prof && /^https:\/\/zaziizzsbytkdlatoutv\.supabase\.co\/storage\/v1\/object\/public\/avatars\//.test(String(prof.avatar_url || '')) ? prof.avatar_url : '';
  const dot = app.demo ? 'var(--accent)' : st.linkTone === 'good' ? LIME : st.linkTone === 'warn' ? 'var(--warn)' : 'var(--bad)';
  const fresh = newAlerts();
  const head = '<div class="hello">' +
    '<button type="button" class="avatar-btn" data-act="accounts" aria-label="Your accounts: switch or add one">' + (pic ? '<img src="' + esc(pic) + '" alt="" width="48" height="48">' : ic('user', 24, 1.8)) +
      '<i style="background:' + dot + '"></i></button>' +
    '<div class="hello-main"><p class="hello-hi" data-letters="' + esc(hello) + '" data-own></p><p class="t-caption">#' + esc(app.account || '—') + (app.symbol ? ' · ' + esc(app.symbol) : '') + '</p></div>' +
    '<button type="button" class="bell" data-act="bell" aria-label="' + (fresh ? fresh + ' new alerts from the bot' : 'Alerts from the bot') + '">' + ic('bell', 22, 1.8) + (fresh ? '<i></i>' : '') + '</button></div>';
  const out = [];

  // the Balance card: the balance, the bot with its one button, the gold session now, and three ways on
  if (!S && !app.polled && !app.demo) out.push(skeleton(3, true, 'sk-hero'));
  else {
    const running = S && app.online && /^running$/i.test(String(s.status));
    const said = !S ? 'Waiting for bot' : !app.online ? 'Bot offline' : running ? modeName(s) + ' Running' : st.status;
    const g = levelGauge(s, st);
    out.push('<div class="card hero" data-key="hero">' +
      '<div class="hero-top"><span class="hero-l">' + ic('wallet', 18, 1.8) + 'Equity</span>' + linkChip() + '</div>' +
      // the big figure is the equity now (the owner, 11 Dec 2026: "like live balance growth or down"): it rolls to each new
      // value and flashes soft green or red; today's closed profit sits small at the right of the same row
      '<div class="hero-row">' + (S
        ? '<span class="tick-n hero-bal' + (ui.eqDir < 0 ? ' down' : '') + '" data-tick="' + s.equity + '"><i class="tick-bg"></i>' +
          '<span class="t-display" data-count="' + s.equity + '" data-fmt="usd" aria-label="' + esc(usd(s.equity)) + '">' + esc(usd(s.equity)) + '</span></span>' +
          '<span class="hero-today">Today <b class="' + (s.dayProfit >= -0.004 ? 'tone-good' : 'tone-bad') + '">' + signedUsd(s.dayProfit) + '</b></span>'
        : '<span class="t-display hero-bal">—</span>') + '</div>' +
      (S ? '' : '<p class="t-caption">' + esc(st.next) + '</p>') +
      '<div class="hero-bot"><div class="hero-bot-l"><p class="t-headline">' + esc(said) + (running ? '<span class="run-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>' : '') + '</p>' +
        '<p class="t-small hero-next">' + esc(nextText(s, st)) + '</p>' +
        '<button type="button" class="pillbtn' + (s.paused ? ' on' : '') + '" data-act="cmd" data-arg="' + (s.paused ? 'activate' : 'pause') + '"' + (S ? '' : ' disabled') +
          ' aria-label="' + (s.paused ? 'Activate the bot' : 'Pause the bot') + '">' + ic(s.paused ? 'play' : 'pause', 16, 2.2) + '<span>' + (s.paused ? 'Activate' : 'Pause') + '</span></button></div>' +
        '<div class="gauge lv-gauge lv-' + g.tone + '" role="img" aria-label="' + esc(g.label) + '"><svg viewBox="0 0 100 56" aria-hidden="true">' + g.arcs + '</svg>' +
          '<span class="gauge-name"><b>' + esc(g.big) + '</b> ' + esc(g.of) + '</span><span class="gauge-sub">' + esc(g.sub) + '</span></div></div>' +
      '<div class="hero-links">' +
        '<button type="button" class="hl" data-act="tab" data-arg="trade">' + ic('arrowUpDown', 18, 1.9) + '<span>Trade</span></button>' +
        '<button type="button" class="hl-logo" data-act="page" data-arg="bot" aria-label="Bot"><img src="assets/logo-192.png" alt="" width="52" height="52"></button>' +
        '<button type="button" class="hl" data-act="tab" data-arg="history">' + ic('history', 18, 1.8) + '<span>History</span></button></div></div>');
  }

  // posters, banners and news
  const list = slideList();
  out.push('<div class="slides thin" data-key="slides" aria-roledescription="carousel" aria-label="News and offers"><div class="slides-track">' +
    list.map((x, i) => (x.url ? '<button type="button" data-act="url" data-arg="' + esc(x.url) + '"' : '<div') + ' class="slide ' + x.key + '" aria-roledescription="slide" aria-label="' + (i + 1) + ' of ' + list.length + ': ' + esc(x.title) + '">' +
      '<span class="slide-words"><span class="slide-chip">' + esc(x.chip) + '</span><b class="slide-t">' + esc(x.title) + '</b><span class="slide-x">' + esc(x.text) + '</span></span>' +
      (x.go ? '<span class="slide-go">' + esc(x.go) + ic('arrowRight', 15, 2.2) + '</span>' : '') + (x.url ? '</button>' : '</div>')).join('') + '</div></div>');

  // the tools
  const all = prefs.toolsView === 'grid';
  out.push('<div class="stack" data-key="tools"><div class="sec-head"><h2 class="sec-title">Tools</h2>' +
    '<div class="seg icons sm" role="tablist" aria-label="How many tools" data-pill><i class="pill" data-js="style"></i>' +
      '<button type="button" role="tab" aria-selected="' + !all + '" data-act="seg" data-seg="toolsView" data-arg="row" aria-label="Show four tools">' + ic('rowView', 18, 2) + '</button>' +
      '<button type="button" role="tab" aria-selected="' + all + '" data-act="seg" data-seg="toolsView" data-arg="grid" aria-label="Show all tools">' + ic('gridView', 16, 2) + '</button></div></div>' +
    '<div class="card tools' + (all ? ' all' : '') + '">' + toolsRow(TOOLS.slice(0, 4), false) +
      '<div class="tools-more" aria-hidden="' + !all + '"><div>' + toolsRow(TOOLS.slice(4), !all) + '</div></div></div></div>');

  // the plan and how long it still runs
  const p = myPlan();
  if (!p) out.push(skeleton(3, false, 'sk-plan'));
  else {
    const open = !!ui.planOpen, info = p.info, site_ = p.source !== 'bot';
    const name = info ? info.name + (p.billing === 'year' ? ' · yearly' : p.billing === 'month' ? ' · monthly' : p.billing === 'trial' ? ' · 7 days' : '') : 'Your plan';
    const chipNow = p.lifetime ? chip('Lifetime', 'good', { dot: true }) : p.ended ? chip('Ended', 'bad', { dot: true }) : p.known === false ? '' : p.left <= 3 ? chip('Ends soon', 'warn', { dot: true }) : chip('Active', 'good', { dot: true });
    const sub = site_ ? (p.ended ? 'Ended ' : 'Until ') + dateText(p.ends) : p.lifetime ? 'No end date' : p.known ? 'From your bot’s license' : 'Waiting for your bot';
    const byMonth = p.total > 62, dots = byMonth ? 12 : Math.min(p.total, 62), lit = p.lifetime ? dots : byMonth ? Math.min(12, Math.ceil(p.left / 30.42)) : Math.min(dots, p.left);
    const pct = p.lifetime ? 100 : Math.round(Math.min(1, p.left / Math.max(1, p.total)) * 100);
    const meter = '<div class="meter' + (byMonth ? ' by-month' : '') + '" aria-hidden="true">' + Array.from({ length: dots }, (v, i) => '<i' + (i < lit ? ' class="on" style="--d:' + Math.min(i, 40) * 14 + 'ms"' : '') + '></i>').join('') + '</div>';
    const since = site_ ? profitSince(s, p.starts) : null, week = S ? seriesStats(reportSeries(s, 'week')).total : null;
    const profit = since !== null ? [signedUsd(since), 'profit this plan'] : week !== null && S && S.rep ? [signedUsd(week), 'profit this week'] : null;
    const statRow = (icon, value, what) => '<div class="ps">' + ic(icon, 16, 2) + '<span><b>' + esc(value) + '</b> ' + esc(what) + '</span></div>';
    const prPrice = prices(), price = !info || !site_ ? null : p.id === 'trial' ? '$0 for 7 days' : p.billing === 'year' ? cash(prPrice[p.id === 'vip' ? 'vip' : 'elite'].year) + ' a year' : cash(prPrice[p.id === 'vip' ? 'vip' : 'elite'].month) + ' a month';
    const det = (l, v, cls) => '<div class="detail"><span>' + esc(l) + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</b></div>';
    const details = site_
      ? det('Plan price', esc(price || '—')) + det('Plan type', p.billing === 'year' ? 'Yearly' : p.billing === 'trial' ? 'Free trial' : 'Monthly') +
        det('Started', esc(dateText(p.starts))) + det(p.ended ? 'Ended' : 'Ends', esc(dateText(p.ends))) + det('Renewing', 'Once it has ended') +
        (p.id !== 'trial' && !p.ended ? '<div class="detail"><span>Cancel any time</span><button type="button" class="link tone-bad" data-act="' + (app.demo ? 'demo-cancel' : 'ac-store') + '" data-arg="?cancel=1">Cancel plan</button></div>' : '')
      : '<p class="t-caption">Log in to your RZGS-PRO account to see your plan’s price and dates here.</p>' + btn('Log in to my account', { kind: 'secondary', size: 'md', act: 'ac-open', cls: 'wide' });
    out.push('<div class="stack" data-key="plan">' + secHead('Plan and subscription') +
      '<div class="card plan' + (open ? ' open' : '') + '">' +
        '<button type="button" class="plan-head" data-act="plan-toggle" aria-expanded="' + open + '">' +
          '<span class="plan-ic ' + (info ? info.tone : 'accent') + '">' + ic(info ? info.icon : 'badge', 22, 1.8) + '</span>' +
          '<span class="plan-main"><span class="plan-name">' + esc(name) + chipNow + '</span><span class="t-caption">' + esc(sub) + '</span></span>' + ic('chevDown', 20, 2, 'plan-chev') + '</button>' +
        '<div class="plan-sum"><div class="plan-days">' +
          (p.lifetime ? '<p class="days-big">Lifetime</p><p class="t-small">No end date</p>'
            : p.known === false ? '<p class="days-big">—</p><p class="t-small">Your bot has not said yet</p>'
              : '<p class="days-big">' + p.left + '<small> ' + (p.left === 1 ? 'day' : 'days') + ' left</small></p><p class="t-small">of ' + (byMonth ? '12 months' : p.total + ' days') + ' · <span class="tone-accent">' + pct + '%</span></p>') +
          (p.lifetime || p.known === false ? '' : meter) + '</div>' +
          '<div class="plan-stats">' + (profit ? statRow('dollar', profit[0], profit[1]) : '') + statRow('check', String(s.tpHits), 'TP hits today') +
            statRow('layers', String(s.baskets), 'baskets today') + statRow('repeat', String(s.cycles), 'cycles today') + '</div></div>' +
        '<div class="plan-more" aria-hidden="' + !open + '"><div><div class="plan-dl">' + details + '</div></div></div></div>');
    const up = upgradeOffer(p);
    if (up) out[out.length - 1] += '<div class="card up"><span class="tile-ic ' + up.tone + '" style="width:44px;height:44px">' + ic(up.icon, 21, 1.8) + '</span>' +
      '<div class="up-main"><p class="t-headline">' + esc(up.title) + '</p><p class="t-caption">' + esc(up.text) + '</p></div>' + btn(up.button, { size: 'sm', act: 'url', arg: up.url }) + '</div>';
    out[out.length - 1] += '</div>';
  }

  // the plans to choose from: all of them (the most popular first), or one with what it gives
  const pr = prices(), mine = p && p.source !== 'bot' && !p.ended ? p.id : null, pick = ui.planPick || 'all';
  const offer = {
    elite: { price: cash(pr.elite.month), per: '/ month', more: 'or ' + cash(pr.elite.year) + ' a year' + (pr.elite.months_free ? ', ' + pr.elite.months_free + ' months free' : ''), dur: '30 days', go: 'Subscribe', url: './#plans' },
    trial: { price: '$0', per: '/ 7 days', more: 'No payment needed', dur: '7 days', go: site.trialUsed ? 'Free trial used' : 'Claim free trial', url: './#plans', off: site.trialUsed },
    vip: { price: cash(pr.vip.month), per: '/ month', more: 'or ' + cash(pr.vip.year) + ' a year (save ' + pr.vip.year_off + '%)', dur: '30 days', go: 'Go VIP', url: './#vip' },
  };
  const card = (id, wide) => {
    const o = offer[id], info = PLAN_INFO[id], isMine = mine === id;
    return '<div class="card pcard ' + id + (wide ? ' wide' : '') + (id === 'elite' ? ' popular' : '') + '" data-key="pc-' + id + (wide ? '-w' : '') + '">' +
      (id === 'elite' ? '<span class="pcard-flag">Most popular</span>' : '') +
      '<div class="pcard-top"><span class="plan-ic ' + info.tone + '">' + ic(info.icon, 20, 1.8) + '</span><b class="pcard-name">' + info.name + '</b>' + chip(o.dur, 'neutral', { size: 'sm' }) + '</div>' +
      '<p class="pcard-price">' + esc(o.price) + '<small> ' + esc(o.per) + '</small></p><p class="t-small">' + esc(o.more) + '</p>' +
      '<p class="t-caption pcard-lead">' + esc(info.lead) + '</p>' +
      (wide ? '<ul class="pcard-get">' + info.get.map((g) => '<li>' + ic('check', 16, 2) + '<span>' + esc(g) + '</span></li>').join('') + '</ul>' : '') +
      btn(isMine ? 'Your plan' : o.go, { kind: isMine || o.off ? 'secondary' : id === 'trial' ? 'ghost' : 'primary', size: 'md', act: 'url', arg: o.url, disabled: isMine || o.off, cls: 'wide' }) + '</div>';
  };
  out.push('<div class="stack" data-key="plans">' + secHead('Plans') +
    seg('planPick', [{ key: 'all', label: 'Popular' }, { key: 'trial', label: 'Free' }, { key: 'elite', label: 'Elite' }, { key: 'vip', label: 'VIP' }], pick, true) +
    (pick === 'all' ? '<div class="plans-row" data-key="row">' + card('elite') + card('trial') + card('vip') + '</div>' : '<div class="plans-one" data-key="one-' + pick + '">' + card(pick, true) + '</div>') +
    '<p class="t-small center">Plans are bought and renewed on the website. You pay by KHQR.</p></div>');
  if (app.demo) out.push('<p class="t-small center" data-key="demo">Demo figures. Nothing here is a real account.</p>');
  return { head, body: out.join('') };
}

const SCREENS = { home: scrHome, chart: scrChart, trade: scrTrade, history: scrHistory, settings: scrSettings };

/* ================================================================ pages (a back arrow and a centred title) */
const canSet = () => view().cfg.setApp === true && (app.online || app.demo);
const canSend = () => app.online || app.demo;
function settingsNote() {
  const setApp = view().cfg.setApp === true;
  return '<p class="t-caption center" data-key="note" style="padding:0 8px">' + (!setApp
    ? 'These are the settings your bot runs with. This bot takes them from its inputs in MT5 only; update the bot to change them here.'
    : !canSend() ? 'Your bot is offline. Settings can be changed when it is running in MT5.'
      : 'These are the settings your bot runs with. Tap one to change it; the bot confirms in a moment.') + '</p>';
}
function switchRow(id, icon, sub) {
  const on = !!view().cfg[SETTINGS[id].cfg];
  return row({ icon, label: SETTINGS[id].label, sub, right: switchBtn(on, 'set-switch', id, SETTINGS[id].label, !canSet()) });
}
function pgStrategy() {
  const s = view(), c = s.cfg, can = canSet(), on = canSend();
  const smart = !!s.sgrid && s.sgrid.ses >= 0 && s.sgrid.ses <= 2 && (s.mode === 'smart' || s.cMode === 'smart');
  return { title: 'Strategy', body:
    group([
      c.tpApp ? row({ icon: 'dollar', label: 'Take profit', sub: c.tpMode === 'money' ? '$ per trade' : 'Price move per trade = ' + Math.round((c.tpUsd || 0) / c.pt) + ' points', value: usd(c.tpUsd || 0), act: 'set', arg: 'tp', disabled: !on })
              : row({ icon: 'dollar', label: 'Take profit', sub: 'Set in the bot inputs in MT5', value: c.tpPts + ' points' }),
      smart ? row({ icon: 'grid', label: 'Grid distance · ' + SESSIONS[s.sgrid.ses], sub: 'Smart mode: the distance follows the gold session that is open now', value: s.sgrid.now + ' points', act: 'set', arg: 'sgrid', disabled: !on })
            : row({ icon: 'grid', label: 'Grid distance', sub: c.vipGrid != null ? 'Points after a TP hit, Basic mode' : 'Points after a TP hit', value: c.gridPts + ' points', act: 'set', arg: 'grid', disabled: !can }),
      c.basketApp ? row({ icon: 'layers', label: 'Basket profit', sub: 'A side with 2+ trades closes together at this total', value: usd(c.basket), act: 'set', arg: 'basket', disabled: !on })
                  : row({ icon: 'layers', label: 'Basket profit', sub: 'Set in the bot inputs in MT5', value: usd(c.basket) }),
    ], 'Take profit and grid', 'g1') +
    group([
      row({ icon: 'listOrdered', label: 'Max grid levels', value: String(c.maxLevels), act: 'set', arg: 'levels', disabled: !can }),
      row({ icon: 'timer', label: 'Cooldown', sub: 'Wait after a cycle closes', value: c.cooldown + ' s', act: 'set', arg: 'cool', disabled: !can }),
      row({ icon: 'scale', label: 'Lot list', sub: c.lots.map((l) => Number(l).toFixed(2)).join(', ') + ' (set in MT5)' }),
    ], 'Levels and lots', 'g2') +
    group([switchRow('asym', 'repeat', "Only the holding side's next lot grows"), switchRow('reset', 'rotate', 'After a basket, the ladder starts again at L1')], 'Rules', 'g3') +
    settingsNote() };
}
function pgProtection() {
  const s = view(), c = s.cfg, can = canSet();
  const reach = (v) => { const r = lotsReach(s, v); return r >= c.maxLevels ? 'all L' + r : 'to L' + r; };
  return { title: 'Risk Management', body:
    group([
      row({ icon: 'gauge', label: 'Max total lots', sub: c.maxLots > 0 ? 'The bot opens no pair past this total (' + reach(c.maxLots) + ')' : 'Off: no limit up to the max grid levels',
            value: c.maxLots > 0 ? Number(c.maxLots).toFixed(2) : 'Off', tone: c.maxLots > 0 ? null : 'warn', act: 'set', arg: 'maxlots', disabled: !can }),
      row({ icon: 'shieldAlert', label: 'Equity stop', sub: 'Closes everything when the floating loss reaches this % of the balance', value: c.eqStop > 0 ? c.eqStop + '%' : 'Off', act: 'set', arg: 'eqstop', disabled: !can }),
      row({ icon: 'target', label: 'Daily profit target', sub: 'The bot stops for the day once it has closed this much', value: c.target > 0 ? usd(c.target) : 'Off', act: 'set', arg: 'target', disabled: !can }),
      c.maxSpread != null ? row({ icon: 'waves', label: 'Max spread', sub: 'No new pair while the spread is wider (set in MT5)', value: c.maxSpread + ' points' }) : '',
    ], 'Limits', 'g1') + settingsNote() };
}
/** one cooldown for each level the client's own limits (max grid levels, max total lots) let VIP mode reach */
function vipWaits(s, can) {
  const c = s.cfg;
  if (!Array.isArray(c.vipWait) || !c.vipWait.length) return '';      // a bot from before the cooldowns
  const vs = Object.assign({}, s, { mode: 'vip' }), reach = lotsReach(vs, c.maxLots), rows = [];
  for (let n = 1; n < reach; n++) {
    rows.push(row({ key: 'w' + n, icon: 'timer', label: 'After L' + n, sub: 'Then L' + (n + 1) + ' can open (' + lots(lotAt(vs, n)) + ' lot)', value: waitText(vipWaitAt(c, n)),
      act: 'set', arg: 'vipw' + n, disabled: !can }));
  }
  const limits = 'Your limits (' + c.maxLevels + ' max grid levels, ' + (c.maxLots > 0 ? lots(c.maxLots) + ' max total lots' : 'max total lots off') + ')';
  return (rows.length ? group(rows, 'Cooldown after each level', 'waits') : '') +
    '<p class="t-caption" data-key="waits-note" style="padding:0 4px">' + esc(rows.length
      ? 'After a pair opens, the next level waits this long, even when gold is already at its grid price. ' + limits + ' let the bot go up to L' + reach + ', so that is how far this list goes.'
      : limits + ' do not let a second level open, so there is no cooldown to set.') + '</p>';
}
function pgVip() {
  const c = view().cfg, can = canSet();
  return { title: 'VIP mode', body:
    '<div class="card pad" data-key="about"><p class="t-callout">In VIP mode trades have no take profit. A base-lot trade closes when its countdown ends and it is still at ' + signedUsd(c.vipProfit || 0.1) +
      ' or more. The bigger lots close with the basket.</p></div>' +
    group([
      row({ icon: 'timer', label: 'VIP countdown', sub: 'Seconds a trade must stay in profit', value: (c.vipSec || 5) + ' s', act: 'set', arg: 'vipsec', disabled: !can }),
      c.vipGrid != null ? row({ icon: 'grid', label: 'VIP grid distance', sub: 'Points between the pairs in VIP mode', value: c.vipGrid + ' points', act: 'set', arg: 'vipgrid', disabled: !can }) : '',
      row({ icon: 'coins', label: 'VIP profit', sub: 'Set in MT5', value: signedUsd(c.vipProfit || 0.1) }),
      row({ icon: 'scale', label: 'VIP lot list', sub: (c.vipLots || []).map((l) => Number(l).toFixed(2)).join(', ') + ' (set in MT5)' }),
    ], 'VIP settings', 'g1') + vipWaits(view(), can) + settingsNote() };
}
function pgRisk() {
  const s = view(), r = riskCalc(s);
  const pctCls = (p) => (p === null ? '' : p >= 100 ? 'tone-bad' : p >= 30 ? 'tone-warn' : '');
  let facts;
  if (r.lastLevel === null) facts = '<p class="fact">The max total lots (' + Number(s.cfg.maxLots).toFixed(2) + ') is lower than the first pair, so the bot opens no trades.</p>';
  else {
    facts = '<p class="fact">After <b>L' + r.lastLevel + '</b> no new pair opens (' + esc(r.reason) + '). If gold keeps going the same way, the loss keeps growing: <b class="tone-bad">' +
      usd(r.perDollar) + '</b> for every 1.00$ it moves on, with no limit.</p>';
    if (r.balance > 0 && r.usedUp) facts += '<p class="fact mt10">Your balance of <b>' + usd(r.balance) + '</b> would be used up if gold moves <b class="tone-bad">' + r.usedUp.move.toFixed(2) +
      '$</b> from the first pair without coming back (at L' + r.usedUp.level + '). Your broker usually closes the trades before that (stop out).</p>';
    else if (r.balance <= 0) facts += '<p class="fact mt10">The bot has not sent your balance yet, so the % column is empty.</p>';
  }
  const rows = r.rows.map((x) => '<div class="risk-tr' + (x.now ? ' now' : '') + (x.blocked ? ' off' : '') + '"><span class="c-l">L' + x.n + '</span><span>' + x.lot.toFixed(2) + '</span><span>' + x.hold.toFixed(2) +
    '</span><span>' + x.at.toFixed(1) + '</span><span class="c-w' + (x.noLimit ? ' tone-bad' : '') + '">' + (x.blocked ? 'not opened' : x.noLimit ? 'no limit' : x.loss !== null ? signedUsd(-x.loss) : '-') +
    '</span><span class="c-r ' + pctCls(x.pct) + '">' + (x.pct === null ? '-' : x.pct >= 1000 ? '999+%' : x.pct.toFixed(1) + '%') + '</span></div>').join('');
  return { title: 'Risk calculator', body:
    '<div class="card pad" data-key="facts">' + facts + '</div>' + secHead('Level by level') +
    '<div class="card" data-key="table"><div class="risk-tr th"><span class="c-l">Level</span><span>Lot</span><span>Hold</span><span>Move</span><span class="c-w">Max loss</span><span class="c-r">% bal</span></div>' + rows + '</div>' +
    '<p class="t-caption" data-key="note" style="padding:0 4px">Move is the price distance from the first pair, in $. Max loss is the most your open trades can be down at that level, just before the next one opens. Take profits collected on the way are not counted, so the real drop is a little smaller.' +
      (r.smart ? ' Smart mode: this uses the grid distance of the session now (' + r.grid + ' points).' : '') + (r.vip ? ' VIP mode: the pairs are ' + r.step.toFixed(2) + '$ apart.' : '') +
      ' The marked row is where the bot is now.</p>' };
}
function pgAppearance() {
  return { title: 'Appearance', body: '<div class="stack" role="radiogroup" aria-label="Appearance" data-key="opts" style="gap:12px">' + THEMES.map((o) =>
    '<button type="button" class="card opt" role="radio" aria-checked="' + (prefs.theme === o.key) + '" data-act="theme" data-arg="' + o.key + '">' + tile(o.icon, prefs.theme === o.key ? 'accent' : 'neutral', 48) +
    '<span class="opt-main"><span class="opt-l" style="display:block">' + o.label + '</span><span class="t-caption" style="display:block">' + o.sub + '</span></span>' + radio(prefs.theme === o.key) + '</button>').join('') + '</div>' };
}
function pgAlerts() {
  const sw = (k, label, sub, icon) => row({ icon, label, sub, right: switchBtn(prefs.logShow[k] !== false, 'log-show', k, label) });
  return { title: 'Notifications alerts', body: group([sw('tp', 'TP hits', 'A trade closed at its take profit', 'check'), sw('basket', 'Baskets closed', 'A side closed together', 'layers'),
    sw('risk', 'Risk warnings', 'Spread, equity, limits', 'alert')], 'Show in the Journal', 'g1') +
    '<p class="t-caption center" style="padding:0 8px">The TP, Basket and Risk lists in the Journal always show everything of their kind.</p>' };
}
function pgPassword() {
  const field = (id, label, hint, auto) => '<div class="field-l"><label class="t-label" for="' + id + '">' + label + '</label><div class="pwbox">' +
    '<input class="input" id="' + id + '" type="' + (ui.eyes[id] ? 'text' : 'password') + '" autocomplete="' + auto + '" autocapitalize="none" spellcheck="false"' + (hint ? ' placeholder="' + hint + '"' : '') + '>' +
    '<button type="button" class="eye" data-act="eye" data-arg="' + id + '" aria-label="' + (ui.eyes[id] ? 'Hide password' : 'Show password') + '" aria-pressed="' + !!ui.eyes[id] + '">' + ic(ui.eyes[id] ? 'eyeOff' : 'eye', 20, 1.8) + '</button></div></div>';
  return { title: 'Change app password', body:
    '<form class="card pad form" id="pwForm" data-key="form" novalidate>' + field('pwOld', 'Current password', '', 'current-password') + field('pwNew', 'New password', '8 or more characters', 'new-password') +
      field('pwNew2', 'New password again', '', 'new-password') + '<p class="err' + (ui.pwMsg && ui.pwMsg.ok ? ' ok' : '') + '" role="alert">' + esc(ui.pwMsg ? ui.pwMsg.text : '') + '</p>' +
      btn('Change password', { act: 'pw-check', cls: 'wide' }) + '</form>' +
    '<p class="t-caption center" style="padding:0 8px">The new password works right away, and every other device is logged out. The bot’s own App Password input in MT5 is not changed.</p>' };
}
function pgDevices() {
  const others = app.devices == null ? null : Math.max(0, app.devices - 1);
  return { title: 'Manage devices', body:
    '<h2 class="grp-title" style="margin:0">This device</h2>' +
    '<div class="card" data-key="this"><div class="device">' + tile('phone', 'accent', 52) + '<div class="device-main"><p class="t-headline">This device</p><p class="t-caption">' + APP_NAME + '</p>' +
      '<p class="t-caption">' + (app.demo ? 'Demo' : app.online ? 'Online now' : 'Bot offline') + '</p></div></div><div class="divider" style="margin:0 0 0 16px"></div>' +
      row({ icon: 'minusCircle', danger: true, label: 'Log out all other devices', act: 'devices-out', chevron: false, disabled: others === 0 }) + '</div>' +
    '<h2 class="grp-title" style="margin:0">Other devices</h2>' +
    '<div class="card" data-key="others"><div class="device">' + tile('devices', 'neutral', 52) + '<div class="device-main"><p class="t-headline">' +
      (others == null ? 'Not known yet' : others === 0 ? 'No other device' : others + (others === 1 ? ' other device' : ' other devices')) + '</p><p class="t-caption">' +
      (others ? 'Logged in to this bot with its App Password.' : 'Only this device is logged in to this bot.') + '</p></div></div></div>' };
}
const CONTACTS = [
  { label: 'Telegram community', icon: 'send', url: TELEGRAM_GROUP },
  { label: 'Contact us', icon: 'message', url: 'contact' },
  { label: 'Website', icon: 'globe', url: './' },
  { label: 'My account', icon: 'dashboard', url: '#account' },
];
const FAQ = [
  { q: 'What does Pause do?', a: 'Pause stops new trades. Trades already open are still managed: their take profit and the basket still close them.' },
  { q: 'What is Finish?', a: 'Finish lets the running cycle end, then the bot stays idle until you press Activate.' },
  { q: 'Why does the app say "Bot offline"?', a: 'The bot has not reported for 15 seconds. Check that MT5 is open on your computer or VPS, and that App link is on in the bot inputs.' },
  { q: 'Where is my App Password?', a: 'You set it in the bot inputs in MT5 (App link group). You can change it in Settings > Change app password. It is not your website password.' },
  { q: 'Why can I not change a setting?', a: 'An older bot takes its settings from MT5 only. Update the bot to change them from the app.' },
];
function pgHelp() {
  return { title: '', body: '<p class="help-big">How can we help you today?</p>' +
    '<div class="tiles">' + CONTACTS.map((c) => '<button type="button" class="card tile" data-act="url" data-arg="' + esc(c.url) + '">' + tile(c.icon, 'accent', 48) + '<span>' + esc(c.label) + '</span></button>').join('') + '</div>' +
    secHead('Questions people ask') +
    '<div class="stack" style="gap:12px">' + FAQ.map((f, i) => '<div class="card" data-key="faq' + i + '"><button type="button" class="faq-q" data-act="faq" data-arg="' + i + '" aria-expanded="' + (ui.faq === i) + '">' +
      '<span style="flex:1">' + esc(f.q) + '</span>' + ic('chevDown', 20, 2) + '</button><div class="faq-a' + (ui.faq === i ? ' open' : '') + '"><div><p class="t-callout">' + esc(f.a) + '</p></div></div></div>').join('') + '</div>' };
}
function pgAbout() {
  return { title: 'About', body: group([
    row({ icon: 'fileText', label: 'Terms and conditions', act: 'url', arg: 'terms' }),
    row({ icon: 'shield', label: 'Privacy policy', act: 'url', arg: 'privacy' }),
    row({ icon: 'alert', label: 'Risk disclosure', act: 'url', arg: 'risk-disclosure' }),
    row({ icon: 'scale', label: 'License rules', act: 'url', arg: 'license' }),
  ], '', 'g1') + '<p class="t-caption center">' + APP_NAME + '</p>' +
    '<p class="t-small center" style="padding:0 12px">Trading gold carries risk, and profit is not guaranteed. The bot trades on your own MT5 account; this app shows it and sends your commands.</p>' };
}
function pgAccount() {
  const S = app.S, s = view(), st = statusView();
  return { title: 'Account', body: group([
    row({ icon: 'hash', label: 'MT5 account', value: '#' + (app.account || '—') }),
    row({ icon: 'trending', label: 'Symbol', value: app.symbol || '—' }),
    row({ icon: 'cpu', label: 'Bot', value: st.status, tone: st.tone === 'off' ? 'neutral' : st.tone }),
    row({ icon: 'badge', label: 'License', value: S ? s.license : '—', tone: licTone(s) }),
  ], 'Bot and license', 'g1') + group([
    row({ icon: 'link', label: 'Link', value: app.demo ? 'Demo' : app.online ? 'Online' : 'Offline', tone: app.demo ? 'accent' : app.online ? 'good' : 'bad' }),
    row({ icon: 'clock', label: 'Last update', value: ago(app.age) }),
    row({ icon: 'phone', label: 'Devices logged in', value: app.devices == null ? '—' : app.devices + (app.devices === 1 ? ' (this one)' : '') }),
  ], 'Link', 'g2') };
}
// the Journal: every message from the bot, newest first (the web app's Log, like MT5's journal)
const KIND_NAMES = { tp: ['TP hit', 'good'], basket: ['Basket', 'accent'], risk: ['Risk', 'bad'], cmd: ['Command', 'neutral'] };
function pgJournal() {
  const kind = prefs.logTab, q = ui.journalQ.trim().toLowerCase();
  let l;
  if (kind === 'all') l = app.events.filter((e) => e.kind !== 'cool' && prefs.logShow[e.kind] !== false);
  else {
    const seen = new Set();
    l = app.events.filter((e) => e.kind === kind).concat(app.kindEvents[kind] || [])
      .filter((e) => { const k = e.t + '|' + e.text; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => b.t - a.t);
  }
  if (q) l = l.filter((e) => String(e.text).toLowerCase().includes(q));
  const list = l.length ? l.map((e) => {
    const nm = KIND_NAMES[e.kind] || [String(e.kind), 'neutral'], money = messageMoney(e.text);
    return '<div class="ev" data-key="' + esc(evKey(e)) + '"><div class="ev-top">' + chip(nm[0], nm[1], { size: 'sm' }) + '<span class="t-small">' + when(e.t) + '</span>' +
      (money ? '<span class="ev-money ' + (money.good ? 'tone-good' : 'tone-bad') + '">' + money.value + '</span>' : '') + '</div><p class="ev-text">' + esc(e.text) + '</p></div>';
  }).join('') : empty('notebook', q ? 'Nothing found' : kind === 'all' ? 'No alerts yet' : 'Nothing here yet');
  return { title: 'Alerts', body: '<label class="search" data-key="search">' + ic('search', 20, 1.8) +
      '<input id="journalQ" type="search" placeholder="Search alerts" aria-label="Search alerts" autocomplete="off" enterkeyhint="search"></label>' +
    seg('journal', [{ key: 'all', label: 'All' }, { key: 'tp', label: 'TP' }, { key: 'basket', label: 'Basket' }, { key: 'risk', label: 'Risk' }], kind, true) +
    '<div class="card" data-key="list">' + list + '</div>' };
}
// Bot (since 12 Dec 2026 a page, opened from the logo on Home): its state, Activate / Pause / Finish, the lot mode, the cooldown
function pgBot() { return { title: 'Bot', right: linkChip(), body: scrBot().body }; }
const PAGES = { dash: pgDash, me: pgMe, email: pgEmail, sitepw: pgSitePw, plan: pgPlan, mybot: pgMyBot, guide: pgGuide, bot: pgBot, report: pgReport, chartColors: pgChartColors, strategy: pgStrategy, protection: pgProtection, vip: pgVip, risk: pgRisk, appearance: pgAppearance, alerts: pgAlerts, password: pgPassword,
                devices: pgDevices, help: pgHelp, about: pgAbout, account: pgAccount, journal: pgJournal };


/* ================================================================ showing screens */
function buildFrame() {
  const tabs = $('tabs');
  tabs.innerHTML = TABS.map((t) => '<section class="screen' + (t.key === 'chart' ? ' fixed trade' : '') + '" id="tab-' + t.key + '" aria-label="' + t.label + '" hidden>' +
    '<header class="bar"></header><div class="body"><div class="content"></div></div></section>').join('');
}
function renderTab(name, playing) {
  const el = $('tab-' + name);
  if (!el || el.hidden) return;
  if (playing) ui.playN[name] = (ui.playN[name] || 0) + 1;
  const r = SCREENS[name](), bar = el.querySelector('.bar'), content = el.querySelector('.content');
  morph(bar, r.head);
  morph(content, r.body);
  if (playing) rise(content);
  settle(el, playing);
  if (name === 'chart') chartUpdate();
}
function renderNav() {
  const S = app.S, dot = !S ? 'var(--subtle)' : !app.online ? 'var(--bad)' : S.paused ? 'var(--warn)' : 'var(--good)';
  morph($('navIn'), '<i class="pill" data-js="style"></i>' + TABS.map((t) => {
    const on = t.key === tab, state = t.key === 'trade' && S ? (app.online ? (S.paused ? ', paused' : ', running') : ', offline') : '';
    return '<button type="button" role="tab" aria-selected="' + on + '" data-act="tab" data-arg="' + t.key + '" aria-label="' + esc(t.label + state) + '">' +
      '<span class="ni-box"><span class="ni">' + ic(t.icon, 22, on ? 2.1 : 1.75) + '</span>' + (t.key === 'trade' && (S || app.demo) ? '<i class="ni-dot" style="background:' + dot + '"></i>' : '') + '</span>' +
      '<span>' + esc(t.label) + '</span></button>';
  }).join(''));
  placePills($('nav'));
}
/** a menu screen: it fades in; coming from another menu screen its title and cards play again */
function showTab(name) {
  const from = tab;
  if (name === from) {                                       // the screen you are on: back to its top
    const body = $('tab-' + name).querySelector('.body');
    if (body.scrollTop > 0) body.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
    return;
  }
  tab = name;
  ui.barPick = null; ui.tfOpen = false; ui.posMenu = false; ui.hMenu = null;
  for (const t of TABS) $('tab-' + t.key).hidden = t.key !== name;
  const el = $('tab-' + name);
  el.classList.remove('fade'); void el.offsetWidth; el.classList.add('fade');
  renderTab(name, true);
  renderNav();
  background();
  syncTrap();
}
function openPage(id) {
  if (!PAGES[id]) return;
  if (sheet) closeSheet('silent');
  page = { id };
  ui.faq = null; ui.pwMsg = null; ui.meMsg = null; ui.meErr = null; ui.picMsg = null; ui.emMsg = null; ui.spMsg = null; ui.vaMsg = null; ui.eyes = {}; ui.journalQ = ''; ui.colorDraft = null; ui.linePick = null; ui.barPick = null; ui.hMenu = null;
  const el = $('page');
  el.querySelector('.content').innerHTML = '';
  el.querySelector('.tb-right').innerHTML = '';
  el.hidden = false;
  el.classList.remove('out', 'in'); void el.offsetWidth; el.classList.add('in');
  el.querySelector('.body').scrollTop = 0;
  document.body.classList.add('no-nav');
  renderPage(true);
  if (!document.documentElement.classList.contains('by-pointer')) el.querySelector('.back').focus({ preventScroll: true });
  background();
  syncTrap();
}
function closePage() {
  if (!page) return;
  page = null;
  const el = $('page');
  document.body.classList.remove('no-nav');
  if (reduced()) el.hidden = true;
  else {
    el.classList.remove('in'); el.classList.add('out');
    setTimeout(() => { if (!page) { el.hidden = true; el.classList.remove('out'); } }, 200);
  }
  if (!$('main').hidden) renderTab(tab, false);
  else if (!$('acct').hidden) drawAcct(false);
  syncTrap();
}
function renderPage(playing) {
  if (!page) return;
  const el = $('page'), r = PAGES[page.id](), h1 = el.querySelector('.topbar h1'), content = el.querySelector('.content');
  h1.setAttribute('data-letters', r.title);
  morph(el.querySelector('.tb-right'), r.right || '');
  morph(content, r.body);
  if (playing) rise(content);
  settle(el, playing);
}
/** each second, after each answer, after each tap */
function renderAll() {
  if (!$('main').hidden) {
    if (!page) renderTab(tab, false);
    renderNav();
    if (page) renderPage(false);
    background();
  }
  else if (page) renderPage(false);                        // a page over the account home
  if (!$('acct').hidden && acctUi.view === 'home') drawAcct(false);
  if (sheet) renderSheet();
}
/** what the open screen asks the server for, now and then */
function background() {
  if (app.demo || !app.token) return;
  if (!page && tab === 'home') loadSite(false);
  if ((!page && tab === 'history') || (page && page.id === 'report')) { loadKind('tp'); loadKind('basket'); }
  if (!page && tab === 'chart') loadOldBars();
  if (page && page.id === 'journal' && prefs.logTab !== 'all') loadKind(prefs.logTab);
}

/* ================================================================ the pop-ups the screens open */
// Close buy / sell / all: asked first; the question runs out after 30 seconds.
let closeAsk = null;
function askClose(cmd) {
  if (!canSend()) { toast('The bot is offline. Nothing can be closed from here now.'); return; }
  closeAsk = { cmd, until: Date.now() + 30000 };
  openSheet('close', () => {
    const c = closeAsk;
    if (!c) return null;
    const s = view(), left = Math.max(0, Math.ceil((c.until - Date.now()) / 1000));
    const sides = c.cmd === 'closebuy' ? ['buy'] : c.cmd === 'closesell' ? ['sell'] : ['buy', 'sell'];
    return { title: CLOSE_TITLES[c.cmd], html:
      '<p class="sheet-text">' + (c.cmd === 'closeall' ? 'Every open trade closes at the market price and the bot pauses.' : 'Every trade on this side closes at the market price.') + '</p>' +
      '<div class="btns">' + sides.map((side) => {
        const b = side === 'buy' ? s.buy : s.sell;
        return '<div class="side-box"><span class="t-small">' + (side === 'buy' ? 'Buy side' : 'Sell side') + ' · ' + b.count + (b.count === 1 ? ' trade' : ' trades') + '</span>' +
          '<span class="t-figure ' + (b.profit >= -0.004 ? 'tone-good' : 'tone-bad') + '">' + signedUsd(b.profit) + '</span></div>';
      }).join('') + '</div>' +
      '<p class="t-caption center">This question closes in ' + left + ' s.</p>' +
      '<div class="btns">' + btn('Cancel', { kind: 'ghost', act: 'sheet-cancel' }) +
        btn(c.cmd === 'closeall' ? 'Close all' : c.cmd === 'closebuy' ? 'Close buy' : 'Close sell', { kind: 'danger', act: 'close-yes', disabled: !canSend() }) + '</div>' };
  }, {
    focus: '[data-act="sheet-cancel"]',
    onDismiss: () => { closeAsk = null; toast('Canceled.'); },
    every: () => {
      if (closeAsk && Date.now() >= closeAsk.until) { closeAsk = null; closeSheet('done'); toast('Confirmation expired. Nothing was closed.'); }
      else renderSheet();
    },
  });
}
// VIP mode for a Free or Elite bot: what it is, its price of the moment, and a way to it (rzgspro.com/#vip)
let vipText = null;
function openVip() {
  openSheet('vip', () => ({ title: 'VIP mode is in the VIP plan', html:
    '<div style="display:flex;justify-content:center">' + tile('crown', 'vip', 56) + '</div>' +
    '<p class="t-callout center">In VIP mode a base-lot trade closes when its countdown ends and it is still in profit, at any broker you like.</p>' +
    (vipText ? '<p class="t-row center tone-vip">' + esc(vipText) + '</p>' : '') +
    '<div class="btns">' + btn('Not now', { kind: 'ghost', act: 'sheet-cancel' }) + btn('Go VIP', { act: 'vip-go' }) + '</div>' }), { focus: '[data-act="vip-go"]' });
  if (!vipText) vipPrice().then((t) => { if (t) { vipText = t; renderSheet(); } });
}
// One setting: quick picks, your own value, and a warning first before a riskier choice.
let editor = null;
const setNum = (v) => String(Number(Number(v).toFixed(2)));
function openEditor(ed) {
  editor = Object.assign({ warning: null, pending: null }, ed);
  openSheet('editor', drawEditor, { onDismiss: () => { editor = null; } });
}
function editorValue() {
  const i = $('edInput'), t = i ? i.value : String(editor.current);
  return t.trim() === '' ? NaN : Number(t.replace(',', '.'));
}
function drawEditor() {
  const ed = editor;
  if (!ed) return null;
  if (ed.warning) {
    return { title: ed.warning.title, html: '<p class="sheet-text">' + esc(ed.warning.text) + '</p><div class="btns">' + btn('Cancel', { kind: 'ghost', act: 'sheet-cancel' }) +
      btn('Yes, change it', { kind: 'danger', act: 'editor-save' }) + '</div>' };
  }
  const v = editorValue(), problem = Number.isNaN(v) ? 'Type a number.' : ed.check(v), changed = !Number.isNaN(v) && Math.abs(v - ed.current) > 1e-9;
  const num = (n) => (ed.decimals ? Number(n).toFixed(ed.decimals) : String(n));
  let h = ed.hint ? '<p class="sheet-text">' + esc(ed.hint) + '</p>' : '';
  if (ed.picks && ed.picks.length) {
    h += '<div class="picks">' + ed.picks.map((p) => {
      const on = !Number.isNaN(v) && Math.abs(p - v) < 1e-9, note = ed.pickNote ? ed.pickNote(p) : null, risky = ed.warn ? !!ed.warn(p) : false;
      return '<button type="button" class="pick' + (risky ? ' risky' : '') + '" aria-pressed="' + on + '" data-act="editor-pick" data-arg="' + p + '">' + esc(num(p)) + (note ? '<small>' + esc(note) + '</small>' : '') + '</button>';
    }).join('') + '</div>';
  }
  h += '<label class="vfield"><input id="edInput" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="' + esc(String(ed.current)) + '" aria-label="' + esc(ed.title) + '">' +
    (ed.unit ? '<span class="t-label">' + esc(ed.unit) + '</span>' : '') + '</label>';
  h += '<p class="t-caption center' + (problem && changed ? ' tone-bad' : '') + '" role="status">' + esc(problem && changed ? problem : 'Now: ' + num(ed.current) + (ed.unit ? ' ' + ed.unit : '')) + '</p>';
  h += '<div class="btns">' + btn('Cancel', { kind: 'ghost', act: 'sheet-cancel' }) + btn('Save', { act: 'editor-save', disabled: !!problem || !changed }) + '</div>';
  return { title: ed.title, html: h };
}
function editorSave() {
  const ed = editor;
  if (!ed) return;
  if (ed.warning) { const v = ed.pending; editor = null; closeSheet('done'); ed.send(v); return; }
  const v = editorValue(), problem = Number.isNaN(v) ? 'Type a number.' : ed.check(v);
  if (problem || Math.abs(v - ed.current) <= 1e-9) return;
  const w = ed.warn ? ed.warn(v) : null;
  if (w) { ed.warning = w; ed.pending = v; renderSheet(); return; }
  editor = null;
  closeSheet('done');
  ed.send(v);
}
/** an editor for one of the "set" settings */
function setEditor(id, current, extra) {
  const def = SETTINGS[id], cfg = view().cfg;
  return Object.assign({ title: def.label, hint: def.hint, current, picks: def.picks,
    check: (v) => (def.ok && !def.ok(v, cfg) ? (def.err ? def.err(cfg) : 'Not allowed') : null),
    warn: (v) => settingWarning(id, v),
    send: (v) => send('set', def.key + '=' + setNum(v)) }, extra || {});
}
function editSetting(id) {
  const s = view(), c = s.cfg, pts = (v) => (v * c.pt).toFixed(2) + '$';
  if (id === 'tp') {
    const tpMax = c.tpMax > 0 ? Math.min(9.99, c.tpMax) : 5;
    return openEditor({ title: 'Take profit', unit: '$', decimals: 2, current: Number(c.tpUsd || 0),
      hint: c.tpMode === 'money' ? 'The profit in $ at which each trade closes.' : 'How far the price moves before a single trade takes profit. 1.00$ = ' + Math.round(1 / c.pt) + ' points.',
      picks: [0.5, 1, 1.5, 2, 3, 5].filter((p) => p <= tpMax), check: (v) => (v < 0.1 || v > tpMax ? 'Use 0.10 to ' + tpMax.toFixed(2) + '$' : null),
      send: (v) => send('tp', Number(v).toFixed(2)) });
  }
  if (id === 'basket') {
    const bkMax = c.basketMax > 1 ? Math.min(99, c.basketMax) : 1;      // a bot from before basketMax takes 0.10 to 1.00
    return openEditor({ title: 'Basket profit', unit: '$', decimals: 2, current: Number(c.basket),
      hint: 'When a side with 2 or more trades reaches this total, it closes together. A lower value takes effect at once.',
      picks: [0.1, 0.2, 0.3, 0.5, 1, 2, 5].filter((p) => p <= bkMax), check: (v) => (v < 0.1 || v > bkMax ? 'Use 0.10 to ' + bkMax.toFixed(2) + '$' : null),
      send: (v) => send('basket', Number(v).toFixed(2)) });
  }
  if (id === 'sgrid') {
    if (!s.sgrid) return;
    const ses = s.sgrid.ses, key = ['asia', 'london', 'ny'][ses];
    return openEditor({ title: 'Grid in the ' + SESSIONS[ses] + ' session', unit: 'points', current: Number(s.sgrid[key]),
      hint: 'Points between the pairs while the ' + SESSIONS[ses] + ' session counts.', picks: [500, 1000, 1500, 2000, 2500, 3000], pickNote: pts,
      check: (v) => (!Number.isInteger(v) || v < 500 || v > 3000 ? 'Use 500 to 3000' : null), send: (v) => send('sgrid', ses + '.' + v) });   // 0 Asia, 1 London, 2 New York
  }
  if (!canSet()) return;
  const w = /^vipw(\d+)$/.exec(id);
  if (w) {
    if (!Array.isArray(c.vipWait) || !c.vipWait.length) return;
    return openEditor({ title: 'Cooldown after L' + w[1], unit: 'seconds', current: vipWaitAt(c, Number(w[1])),
      hint: 'How long the bot waits after L' + w[1] + ' opens before L' + (Number(w[1]) + 1) + ' can open. 60 = 1 minute, 0 = no wait. A new time starts with the next pair.',
      picks: [0, 30, 60, 90, 120, 180, 300, 600], pickNote: (v) => (v === 0 ? 'No wait' : v >= 60 ? waitText(v) : null),
      check: (v) => (!Number.isInteger(v) || v < 0 || v > 3600 ? 'Use 0 to 3600' : null), send: (v) => send('set', id + '=' + v) });
  }
  const reach = (v) => { const r = lotsReach(s, v); return r >= c.maxLevels ? 'all L' + r : 'to L' + r; };
  const extra = {
    grid: [c.gridPts, { unit: 'points', picks: [1000, 1500, 2000, 2500, 3000], pickNote: pts }],
    levels: [c.maxLevels, {}],
    cool: [c.cooldown, { unit: 's' }],
    maxlots: [c.maxLots, { decimals: 2, pickNote: (v) => (v > 0 ? reach(v) : null), hint: '0 turns the limit off. Each choice shows the deepest level it lets the bot reach.' }],
    eqstop: [c.eqStop, { unit: '%', picks: [0, 10, 20, 30, 50], hint: '0 turns it off.' }],
    target: [c.target, { unit: '$', picks: [0, 5, 10, 20, 50], hint: '0 turns it off.' }],
    vipsec: [c.vipSec || 5, { unit: 's' }],
    vipgrid: [c.vipGrid, { unit: 'points', pickNote: pts }],
  }[id];
  if (extra) openEditor(setEditor(id, Number(extra[0]), extra[1]));
}
// a switch setting: switching one off asks first
function flipSetting(id) {
  if (!canSet()) return;
  const next = !view().cfg[SETTINGS[id].cfg], w = settingWarning(id, next);
  if (!w) { send('set', id + '=' + (next ? 1 : 0)); return; }
  openSheet('ask', () => ({ title: w.title, html: '<p class="sheet-text">' + esc(w.text) + '</p><div class="btns">' + btn('Cancel', { kind: 'ghost', act: 'sheet-cancel' }) +
    btn('Yes, turn it off', { kind: 'danger', act: 'flip-yes', arg: id }) + '</div><p class="t-small center">You can turn it on again here at any time.</p>' }), { focus: '[data-act="sheet-cancel"]' });
}
function askSignOut() {
  ui.signingOut = false;
  openSheet('signout', () => ({ title: 'Sign out?', html:
    '<p class="sheet-text">' + (app.demo ? 'The demo closes. You can open it again from the log in page.'
      : otherAccounts().length ? 'This device will be signed out of #' + esc(app.account) + ' and go on with #' + esc(otherAccounts()[0].account) + '. The bot keeps running in MT5.'
        : 'This device will be signed out of the control app. The bot keeps running in MT5.') + '</p>' +
    '<div class="btns">' + btn('No', { kind: 'ghost', act: 'sheet-cancel', disabled: ui.signingOut }) +
      btn(ui.signingOut ? 'Signing out...' : 'Sign out', { kind: 'danger', act: 'signout', busy: ui.signingOut }) + '</div>' }), { focus: '[data-act="sheet-cancel"]' });
}
function askLogoutOthers() {
  openSheet('others', () => ({ title: 'Log out all other devices?', html:
    '<p class="sheet-text">Every other phone or browser logged in to this bot is logged out. This device stays in.</p>' +
    '<div class="btns">' + btn('Cancel', { kind: 'ghost', act: 'sheet-cancel' }) + btn('Log them out', { kind: 'danger', act: 'others-yes' }) + '</div>' }), { focus: '[data-act="sheet-cancel"]' });
}
// Change password: checked here first, then asked once more. Only "Yes, change it" sends it.
function checkPassword() {
  const oldP = $('pwOld').value, newP = $('pwNew').value, again = $('pwNew2').value;
  const e = !oldP ? 'Type your current password.' : newP.length < 8 ? 'The new password needs 8 or more characters.'
    : newP === oldP ? 'The new password must be different from the current one.' : again !== newP ? 'The two new passwords are not the same. Type them again.' : null;
  ui.pwMsg = e ? { text: e, ok: false } : null;
  renderPage(false);
  if (e) return;
  let busy = false;
  openSheet('pw', () => ({ title: 'Change App Password now?', html: '<p class="sheet-text">The new password works right away. All other devices logged in to this bot are logged out.</p>' +
    '<div class="btns">' + btn('Cancel', { kind: 'ghost', act: 'sheet-cancel', disabled: busy }) + btn(busy ? 'Saving...' : 'Yes, change it', { act: 'pw-yes', busy }) + '</div>' }),
    { focus: '[data-act="sheet-cancel"]' });
  ACTIONS['pw-yes'] = async () => {
    busy = true; renderSheet();
    const r = await changePassword(oldP, newP);
    closeSheet('done');
    ui.pwMsg = r;
    if (r.ok) { ui.eyes = {}; for (const id of ['pwOld', 'pwNew', 'pwNew2']) { const i = $(id); if (i) i.value = ''; } }
    renderPage(false);
  };
}
function chartStyle() {
  openSheet('chartstyle', () => ({ title: 'Chart style', html: ['candle', 'line'].map((k) =>
    '<button type="button" class="sheet-opt" role="radio" aria-checked="' + (prefs.chartType === k) + '" data-act="chart-style-pick" data-arg="' + k + '"><span>' + (k === 'candle' ? 'Candles' : 'Line') + '</span>' +
    radio(prefs.chartType === k) + '</button>').join('') }));
}

/* ================================================================ taps */
const ACTIONS = {
  tab: (k) => showTab(k),
  page: (id) => openPage(id),
  back: () => goBack(),
  journal: () => { markSeen(); openPage('journal'); },
  bell: () => { markSeen(); openPage('journal'); },
  tool: (k) => openTool(k),
  'plan-toggle': () => { ui.planOpen = !ui.planOpen; renderAll(); },
  menu: () => openMenu(),
  'menu-go': (go) => { closeSheet('done'); const [kind, id] = String(go).split(':'); if (kind === 'tab') showTab(id); else openPage(id); },
  pointer: () => { ui.pointer = !ui.pointer; if (ui.pointer) toast('Pointer on: drag on the chart to read the price. One tap turns it off.'); renderAll(); },
  'tf-menu': () => { ui.tfOpen = !ui.tfOpen; renderAll(); },
  'tf-pick': (t) => { ui.tfOpen = false; setPref('chartTf', t); renderAll(); },
  'chart-settings': () => openChartSettings(),
  'chart-colors': () => openPage('chartColors'),
  'color-pick': (x) => { const [side, c] = String(x).split(':'); if (ui.colorDraft) ui.colorDraft[side] = c; renderPage(false); },
  'color-hollow': () => { if (ui.colorDraft) ui.colorDraft.hollow = ui.colorDraft.hollow === false; renderPage(false); },
  'color-reset': () => { ui.colorDraft = Object.assign({}, COLOR_DEFAULT); renderPage(false); },
  'color-apply': () => { setPref('chartColors', Object.assign({}, ui.colorDraft || COLOR_DEFAULT)); ui.colorDraft = null; toast('Chart colors saved.'); goBack(); renderAll(); },
  'demo-cancel': () => toast('Demo: a plan is cancelled in My account, with one more question first.'),
  site: () => { if (acctIn()) openPage('dash'); else openUrl(siteBack); },
  url: (u) => { if (String(u).charAt(0) === '#') location.hash = u; else openUrl(u); },
  seg: (k, el) => {
    const name = el.getAttribute('data-seg');
    if (name === 'posFilter') { ui.filter = k; ui.openPos = null; }
    else if (name === 'chartTf') setPref('chartTf', k);
    else if (name === 'range') { setPref('range', k); ui.barPick = null; }
    else if (name === 'histKind') { setPref('histKind', k); ui.hOpen = null; ui.hShow = H_PAGE; }
    else if (name === 'histRange') { setPref('histRange', k); ui.barPick = null; ui.linePick = null; ui.hShow = H_PAGE; }
    else if (name === 'journal') setPref('logTab', k);
    else if (name === 'toolsView') setPref('toolsView', k);
    else if (name === 'planPick') ui.planPick = k;
    else if (name === 'dash') { ui.dashTab = k; dashRedraw(); return; }
    else if (name === 'chartStyle') setPref('chartType', k);
    else if (name === 'chartTheme' && ui.colorDraft) ui.colorDraft.theme = k;
    else if (name === 'mode') {
      if (!app.S) return;
      if (k === 'high' && thirdModeLook() === 'lock') { openVip(); return; }
      if (canSend()) ui.modePick = { slot: k, at: Date.now() };
      send('mode', k);
    }
    renderAll();
  },
  cmd: (c) => send(c),
  finish: () => send('finish'),
  cd: (m) => send('cd', m),
  cdcancel: () => send('cdcancel'),
  close: (c) => { ui.posMenu = false; askClose(c); },
  'close-one': (id) => askCloseOne(id),
  'close-one-yes': () => { const c = closeAsk; closeAsk = null; closeSheet('done'); if (c && c.id != null) send('closeid', c.id); },
  'eq-toggle': () => { ui.eqOpen = !ui.eqOpen; renderAll(); },
  'pos-menu': () => { ui.posMenu = !ui.posMenu; renderAll(); },
  'chart-auto': () => { if (ch.api) ch.api.priceScale('right').setAutoScale(true); renderAll(); },
  'close-yes': () => { const c = closeAsk && closeAsk.cmd; closeAsk = null; closeSheet('done'); if (c) send(c); },
  pos: (k) => { ui.openPos = ui.openPos === k ? null : k; renderAll(); },
  bar: (i) => { const n = Number(i); ui.barPick = ui.barPick === n ? null : n; renderAll(); },
  lpick: (i) => { const n = Number(i); ui.linePick = ui.linePick === n ? null : n; renderAll(); },
  'h-menu': (id) => { ui.hMenu = ui.hMenu === id ? null : id; renderAll(); },
  'h-side': (k) => { ui.hMenu = null; ui.hOpen = null; ui.hShow = H_PAGE; setPref('histSide', k); renderAll(); },
  'h-range': (k) => { ui.hMenu = null; ui.hOpen = null; ui.hShow = H_PAGE; ui.barPick = null; ui.linePick = null; setPref('histRange', k); renderAll(); },
  'h-sort': (k) => {                                     // the chosen order again: the other way round
    if (prefs.histSort === k) setPref('histDir', prefs.histDir === 'asc' ? 'desc' : 'asc'); else { setPref('histSort', k); setPref('histDir', 'desc'); }
    ui.hMenu = null; renderAll();
  },
  'h-row': (k) => { ui.hOpen = ui.hOpen === k ? null : k; renderAll(); },
  'h-more': () => { ui.hShow = (ui.hShow || H_PAGE) + H_PAGE; renderAll(); },
  'rep-download': () => downloadReport(),
  'rep-refresh': () => {
    if (ui.repBusy) return;
    ui.repBusy = true; renderAll();
    const done = () => { ui.repBusy = false; renderAll(); toast(app.demo ? 'Demo: the figures are up to date.' : 'Report updated.'); };
    if (app.demo || !app.token) { setTimeout(done, 700); return; }
    kindAt.tp = 0; kindAt.basket = 0;
    Promise.all([loadKind('tp'), loadKind('basket')]).catch(() => {}).finally(done);
  },
  'chart-type': (t) => { setPref('chartType', t); renderAll(); },
  'chart-now': () => { if (ch.api) ch.api.timeScale().scrollToRealTime(); },
  'chart-style': () => chartStyle(),
  'chart-style-pick': (k) => { setPref('chartType', k); closeSheet('done'); renderAll(); },
  pref: (k) => { setPref(k, !prefs[k]); renderAll(); },
  'log-show': (k) => { setPref('logShow', Object.assign({}, prefs.logShow, { [k]: prefs.logShow[k] === false })); renderAll(); },
  theme: (t) => { setPref('theme', t); applyTheme(true); },
  set: (id) => editSetting(id),
  'set-switch': (id) => flipSetting(id),
  'flip-yes': (id) => { closeSheet('done'); send('set', id + '=0'); },
  'editor-pick': (p) => { const i = $('edInput'); if (i) { i.value = p; renderSheet(); } },
  'editor-save': () => editorSave(),
  'sheet-cancel': () => closeSheet('dismiss'),
  'sheet-dismiss': () => closeSheet('dismiss'),
  'vip-go': () => { closeSheet('done'); openUrl('./#vip'); },
  'signout-ask': () => askSignOut(),
  accounts: () => openAccounts(),
  // the whole account in the app (15 Dec 2026)
  'ac-open': () => openAuth('login'),
  'ac-store': (q) => openStore(q),
  'ac-file': (a, el) => downloadBotFile(el),
  'ac-copy': async (v) => { try { await navigator.clipboard.writeText(v); toast('Copied'); } catch (e) { toast('Could not copy: select it instead'); } },
  'ac-eye': (k) => { shownKeys[k] = !shownKeys[k]; if (!$('acct').hidden) drawAcct(false); else renderPage(false); },
  'ac-link': () => acctLinkNow(),
  'ac-mt5': () => { const l = acct.checkout && acct.checkout.licence; $('acct').hidden = true; showLogin(''); if (l && l.mt5) $('acc').value = l.mt5; },
  'ac-demo': () => { $('acct').hidden = true; startDemo(); },
  'ac-logout': () => acctLogout(),
  'ac-google-email': () => { closeSheet('done'); openAuth('signup'); },
  'dash-tab': (k) => { ui.dashTab = k; dashRedraw(); const b = document.querySelector(page && page.id === 'dash' ? '#page .body' : '#acct .body'); const s = document.querySelector('.dash-seg'); if (b && s) b.scrollTo({ top: Math.max(0, s.offsetTop - 12), behavior: reduced() ? 'auto' : 'smooth' }); },
  'dash-open-bot': () => { closePage(); if (tab !== 'home') showTab('home'); },
  'dash-menu': () => dashMenu(),
  'dash-resend': () => dashResend(),
  'dash-drop': () => openSheet('drop', () => ({ title: 'Drop this order?', html: '<p class="sheet-text">Its steps are closed. Dropping it costs nothing, and you can start a new order any time.</p>' +
    '<div class="btns">' + btn('Keep it', { kind: 'ghost', act: 'sheet-cancel' }) + btn('Drop it', { kind: 'danger', act: 'dash-drop-yes' }) + '</div>' }), { focus: '[data-act="sheet-cancel"]' }),
  'dash-drop-yes': async () => {
    closeSheet('done');
    const r = await checkoutCall({ action: 'close' });
    toast(r && r.ok !== false ? 'The order is dropped.' : 'That did not work. Please try again.');
    await acctLoad(true);
  },
  dm: (k) => {
    closeSheet('done');
    if (k === 'mt5') ACTIONS['ac-mt5']();
    else if (k === 'demo') ACTIONS['ac-demo']();
    else if (k === 'manage') openUrl('manage-account');
    else if (k === 'site') openUrl('./');
    else if (k === 'logout') acctLogout();
  },
  'me-save': () => saveMe(),
  'me-photo': () => { const i = $('mePhoto'); if (i) i.click(); },
  'me-photo-del': () => savePhoto(null),
  'em-save': () => saveEmail(),
  'sp-save': () => saveSitePw(),
  'va-add': () => vipAdd(),
  tour: () => startTour(),
  'acct-switch': (a) => switchAccount(a),
  'acct-add': () => addAccount(),
  'acct-details': () => openPage('account'),
  'sheet-page': (id) => { closeSheet('done'); openPage(id); },
  'vip-lock': () => openVip(),
  signout: () => { ui.signingOut = true; renderSheet(); logout(); },
  'devices-out': () => askLogoutOthers(),
  'others-yes': () => { closeSheet('done'); logoutOthers(); },
  'pw-check': () => checkPassword(),
  eye: (id) => { ui.eyes[id] = !ui.eyes[id]; renderPage(false); },
  faq: (i) => { const n = Number(i); ui.faq = ui.faq === n ? null : n; renderPage(false); },
};
document.addEventListener('click', (e) => {
  if (ui.tfOpen && !(e.target.closest && e.target.closest('.ct-tfw'))) { ui.tfOpen = false; renderAll(); }    // a tap outside closes the timeframe list
  if (ui.posMenu && !(e.target.closest && e.target.closest('.pos-menu-w'))) { ui.posMenu = false; renderAll(); } // and the three dots' menu
  if (ui.hMenu && !(e.target.closest && e.target.closest('.htw'))) { ui.hMenu = null; renderAll(); }               // and History's lists
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || el.closest('[hidden]')) return;
  const fn = ACTIONS[el.getAttribute('data-act')];
  if (fn) fn(el.getAttribute('data-arg'), el, e);
});
document.addEventListener('change', (e) => { if (e.target.id === 'mePhoto') { const file = e.target.files[0]; e.target.value = ''; if (file) savePhoto(file); } });
document.addEventListener('input', (e) => {
  if (e.target.id === 'meAbout' && $('meCount')) $('meCount').textContent = e.target.value.length + ' / 160';
  if (e.target.id === 'edInput') renderSheet();
  else if (e.target.id === 'journalQ') { ui.journalQ = e.target.value; renderPage(false); }
  else if (e.target.dataset && e.target.dataset.color && ui.colorDraft) { ui.colorDraft[e.target.dataset.color] = e.target.value.toLowerCase(); renderPage(false); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (ui.hMenu) { ui.hMenu = null; renderAll(); } else if (ui.posMenu) { ui.posMenu = false; renderAll(); } else if (ui.tfOpen) { ui.tfOpen = false; renderAll(); } else if (sheet) closeSheet('dismiss'); else if (page) goBack(); }
  else if (e.key === 'Enter' && e.target.id === 'edInput') { e.preventDefault(); editorSave(); }
  else if (e.key === 'Enter' && e.target.closest && e.target.closest('#pwForm')) { e.preventDefault(); checkPassword(); }
});
document.addEventListener('submit', (e) => { if (e.target.id === 'pwForm') { e.preventDefault(); checkPassword(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
addEventListener('resize', () => { placePills(document); });

/* ================================================================ Link your bot */
// The MT5 account number and the App Password from the bot's inputs. A wrong entry shakes and is picked again;
// "Try the demo" opens the app with made-up figures.
function loginButton(text, busy) {
  const b = $('loginBtn');
  b.disabled = !!busy;
  b.innerHTML = (busy ? '<i class="spin" aria-hidden="true"></i>' : '') + '<span>' + esc(text) + '</span>';
}
function refuse(field) {
  field.classList.add('wrong');
  field.focus();
  field.select();
  const card = $('loginForm');
  if (card.animate && !reduced()) card.animate([0, -9, 8, -6, 4, -2, 0].map((x) => ({ transform: 'translateX(' + x + 'px)' })), { duration: 420, easing: 'ease-out' });
}
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const acc = $('acc').value.replace(/\D/g, ''), err = $('loginErr');
  if (!acc) { err.textContent = 'Type your MT5 account number.'; refuse($('acc')); return; }
  if (!$('pw').value) { err.textContent = 'Type your App Password.'; refuse($('pw')); return; }
  err.textContent = '';
  loginButton('Linking...', true);
  try {
    const r = await rpc('app_login', { p_account: Number(acc), p_password: $('pw').value });
    if (r.ok) {
      resetWorking();
      Object.assign(app, { token: r.token, account: String(r.account), symbol: r.symbol || '', demo: false, S: null, age: null, online: false, netErr: false,
                           events: [], kindEvents: {}, oldBars: [], devices: null, polled: false });
      savedAccount = app.account;
      store.set('rz_token', app.token); store.set('rz_account', app.account);
      rememberAccount();
      if (adding) { adding = false; clearTabs(); }
      loginButton('Linked', true);
      setTimeout(enter, reduced() ? 0 : 640);
      return;
    }
    err.textContent = loginError(r.err, r.wait);
    refuse($(r.err === 'unknown' ? 'acc' : 'pw'));
  } catch (x) {
    err.textContent = 'No connection to the server. Check your internet.';
  }
  loginButton('Connect to bot', false);
});
for (const id of ['acc', 'pw']) {
  $(id).addEventListener('input', () => { $(id).classList.remove('wrong'); $('loginErr').textContent = ''; });
}
$('lnEye').addEventListener('click', () => {
  const show = $('pw').type === 'password';
  $('pw').type = show ? 'text' : 'password';
  $('lnEye').setAttribute('aria-pressed', String(show));
  $('lnEye').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  $('lnEye').innerHTML = ic(show ? 'eyeOff' : 'eye', 20, 1.8);
});
$('demoBtn').addEventListener('click', startDemo);
function showLogin(message) {
  $('intro').hidden = true;
  $('acct').hidden = true;
  $('login').hidden = false;
  // adding one more account, or other accounts saved on this phone: a way back to one of them
  const back = adding ? (app.demo ? null : app.account) : (otherAccounts()[0] || {}).account;
  $('lnBack').hidden = !back;
  if (back) $('lnBack').innerHTML = ic('arrowLeft', 18, 2) + '<span>Back to #' + esc(back) + '</span>';
  $('lnBack').dataset.to = back || '';
  $('demoBtn').hidden = adding;
  const title = adding ? 'Add an account' : 'Link your bot';
  const h = $('login').querySelector('.ln-title');
  if (h.getAttribute('data-letters') !== title) { h.setAttribute('data-letters', title); h.textContent = title; }
  document.body.classList.add('no-nav');
  $('loginErr').textContent = message || '';
  $('acc').value = adding ? '' : app.account || '';
  $('pw').value = ''; $('pw').type = 'password';
  $('acc').classList.remove('wrong'); $('pw').classList.remove('wrong');
  $('lnEye').setAttribute('aria-pressed', 'false'); $('lnEye').setAttribute('aria-label', 'Show password'); $('lnEye').innerHTML = ic('eye', 20, 1.8);
  loginButton('Connect to bot', false);
  const login = $('login');
  rise(login.querySelector('.content'));
  lettersSync(login, true);
}

/* ================================================================ in and out */
function enter() {
  rememberAccount();
  adding = false;
  $('login').hidden = true;
  $('intro').hidden = true;
  $('acct').hidden = true;
  if (store.get(AUTH_KEY)) acctLoad(true);
  // the first time in: a short tour of the tabs (the owner, 15 Dec 2026: "the app has a tutorial, like a real app")
  if (!store.get('rz_tour_done')) setTimeout(() => { if (!$('main').hidden && tourAt < 0) startTour(); }, 1600);
  $('main').hidden = false;
  document.body.classList.remove('no-nav');
  tab = 'home'; page = null;
  Object.assign(ui, { filter: 'all', openPos: null, barPick: null, modePick: null, lastBid: 0, bidDir: 0, lastEq: 0, eqDir: 0, pointer: false, tfOpen: false, hMenu: null, hOpen: null, hShow: 40, linePick: null });
  for (const t of TABS) $('tab-' + t.key).hidden = t.key !== 'home';
  renderNav();
  renderTab('home', true);
  loadSite(true);
  clearInterval(timer);
  timer = setInterval(poll, 1000);
  poll();
  syncTrap();
}
function startDemo() {
  resetWorking();
  const d = makeDemo();
  Object.assign(app, { demo: true, token: null, account: '10012345', symbol: 'XAUUSD', S: d.state, events: d.events, age: 1, online: true, netErr: false,
                       devices: 1, oldBars: [], kindEvents: {}, polled: true });
  enter();
}
/** this device stops using the login (expired, or the demo left) */
function leave(message) {
  clearInterval(timer); timer = 0;
  closeSheet('silent');
  if (page) { page = null; $('page').hidden = true; document.body.classList.remove('no-nav'); }
  const wasDemo = app.demo;
  if (!wasDemo && app.account) forgetAccount(app.account);   // its login ended: it leaves the list of this phone
  resetWorking();
  Object.assign(site, { licence: null, trialUsed: false, at: 0 });
  if (!wasDemo) store.set('rz_token', null);
  Object.assign(app, { token: null, demo: false, account: savedAccount, symbol: '', S: null, age: null, online: false, netErr: false, events: [], kindEvents: {},
                       oldBars: [], devices: null, polled: false });
  chReset();
  clearTabs();
  $('main').hidden = true;
  showLogin(message);
  syncTrap();
}
// Signed out: back to the website (the dashboard, or the home page for someone not logged in there). The server is
// told, but a slow answer doesn't keep anyone waiting. The demo goes back to Link your bot.
async function logout() {
  if (app.demo) { leave(); return; }
  const t = app.token;
  clearInterval(timer);
  forgetAccount(app.account);
  app.token = null; store.set('rz_token', null);
  try { await Promise.race([rpc('app_logout', { p_token: t }), new Promise((done) => setTimeout(done, 1500))]); } catch (e) {}
  const next = savedAccounts()[0];
  if (next) { ui.signingOut = false; switchAccount(next.account); return; }   // another account of this phone goes on
  ui.signingOut = false;
  closeSheet('silent');
  if (store.get(AUTH_KEY)) acctStart(); else showAcct('choose');   // the account home, or logging in again
}

/* ================================================================ more than one account on this phone */
function clearTabs() {
  for (const t of TABS) { const el = $('tab-' + t.key); el.querySelector('.bar').innerHTML = ''; el.querySelector('.content').innerHTML = ''; }
}
// the Home profile button: the accounts of this phone, the one in use ticked; tap another to switch, or add one more
function openAccounts() {
  openSheet('accounts', () => {
    const list = savedAccounts();
    const rows = (app.demo ? [{ account: app.account, demo: true }] : []).concat(list);
    return { title: 'Your accounts', html:
      '<div class="card group acct-list">' + rows.map((a) => {
        const on = a.demo ? true : !app.demo && String(a.account) === String(app.account);
        return '<button type="button" class="row acct-row" role="radio" aria-checked="' + on + '" data-act="acct-switch" data-arg="' + esc(a.demo ? 'demo' : a.account) + '">' +
          tile(a.demo ? 'play' : 'user', on ? 'accent' : 'neutral', 40) +
          '<span class="row-main"><span class="row-label">#' + esc(a.account) + '</span><span class="row-sub">' +
            esc(a.demo ? 'The demo' : (a.symbol || 'XAUUSD') + (on ? ' · In use now' : '')) + '</span></span>' + radio(on) + '</button>';
      }).join('') + '</div>' +
      btn('Add another account', { kind: 'secondary', act: 'acct-add', cls: 'wide', icon: 'userPlus' }) +
      (acctIn() ? btn('My RZGS-PRO account', { kind: 'ghost', act: 'sheet-page', arg: 'dash', cls: 'wide', icon: 'dashboard' }) : '') +
      btn('Account details', { kind: 'ghost', act: 'acct-details', cls: 'wide', icon: 'user' }) +
      '<p class="t-small center">Each account logs in with its own MT5 number and App Password. VIP covers up to 5 accounts.</p>' };
  }, { focus: '[aria-checked="true"]' });
}
function switchAccount(acc) {
  if (acc === 'demo' || (!app.demo && String(acc) === String(app.account))) { closeSheet('done'); return; }
  const a = savedAccounts().find((x) => String(x.account) === String(acc));
  if (!a) { closeSheet('done'); return; }
  closeSheet('silent');
  clearInterval(timer); timer = 0;
  if (page) { page = null; $('page').hidden = true; }
  resetWorking();
  chReset();
  Object.assign(app, { token: a.token, account: String(a.account), symbol: a.symbol || '', demo: false, S: null, age: null, online: false, netErr: false,
                       events: [], kindEvents: {}, oldBars: [], devices: null, polled: false });
  savedAccount = app.account;
  store.set('rz_token', app.token); store.set('rz_account', app.account);
  clearTabs();
  enter();
  toast('Now on #' + app.account);
}
// Add another account: the log in page, with a way back to the account in use (it stays logged in)
function addAccount() {
  closeSheet('silent');
  adding = true;
  clearInterval(timer); timer = 0;
  if (page) { page = null; $('page').hidden = true; }
  $('main').hidden = true;
  showLogin('');
  syncTrap();
}
$('lnBack').addEventListener('click', () => {
  const to = $('lnBack').dataset.to;
  if (adding) { adding = false; if (to && app.token) { enter(); return; } }
  if (to) switchAccount(to);
});

/* ================================================================ light or dark */
// As chosen in Settings > Appearance, or as the phone (inside Telegram: Telegram) is set. Inside Telegram its bar takes
// the colour too, and the chart is drawn again in the new colours.
const MODE_BG = { dark: '#030c13', light: '#f5f8fd' };
function themeNow() {
  if (prefs.theme === 'light' || prefs.theme === 'dark') return prefs.theme;
  if (tg && (tg.colorScheme === 'light' || tg.colorScheme === 'dark')) return tg.colorScheme;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function applyTheme(animate) {
  const t = themeNow();
  const swap = () => {
    document.documentElement.setAttribute('data-theme', t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', MODE_BG[t]);
    if (tg) { try { tg.setHeaderColor(MODE_BG[t]); tg.setBackgroundColor(MODE_BG[t]); } catch (e) {} }
    renderAll();
  };
  if (animate && document.startViewTransition && !reduced() && document.documentElement.getAttribute('data-theme') !== t) document.startViewTransition(swap);
  else swap();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (prefs.theme === 'system') applyTheme(false); });
if (tg) { try { tg.onEvent('themeChanged', () => { if (prefs.theme === 'system') applyTheme(false); }); } catch (e) {} }

/* ================================================================ the phone keyboard */
// (the owner, 19 Nov 2026: "keyboard come up ... not blindly typing"). Where the browser does not shrink the page for the
// keyboard (iPhone, Telegram, most Android browsers), --kb is the part of the page it covers: the pop-ups sit above it,
// the screens get that much room at their end, and the field being typed in moves just above it.
(() => {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  let kb = 0, later = 0;
  const typing = () => { const a = document.activeElement; return a && a.matches && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea') ? a : null; };
  const measure = () => {
    const covered = Math.abs(vv.scale - 1) > 0.01 ? 0 : Math.round(window.innerHeight - vv.height - vv.offsetTop);
    const next = typing() && covered > 80 ? covered : 0;          // less than that is the browser's own bar, not a keyboard
    if (next === kb) return;
    kb = next;
    root.style.setProperty('--kb', kb + 'px');
  };
  const reveal = () => { const f = typing(); if (f) f.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  const settleKb = (ms) => { clearTimeout(later); later = setTimeout(() => { measure(); reveal(); }, ms); };
  vv.addEventListener('resize', () => settleKb(80));
  document.addEventListener('focusin', () => { if (typing()) settleKb(350); });
  document.addEventListener('focusout', () => setTimeout(measure, 150));
})();

/* ================================================================ the whole account in the app (15 Dec 2026) */
// The owner (15 Dec 2026): "the app has the website's functions too ... a direct /app with no login shows a splash, a
// welcome page introducing the app and the bot (Strategy, Brain, Live, Shields, Session and more), log in / sign up
// (Google later, email now), a tutorial, and the dashboard's own things: edit profile, change password and email, the
// subscription and its checkout. The future Google Play app, on the website first; it can take the dashboard's place."
// Two logins live side by side: the website account (email, the same session as the website's pages) and the bot's
// link (MT5 number + App Password, as before). With the first, the second is made by itself where it can.
const SB_URL = 'https://zaziizzsbytkdlatoutv.supabase.co';
const SB_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0';
const CHECKOUT_FN = SB_URL + '/functions/v1/checkout?forceFunctionRegion=ap-southeast-1';
const TURNSTILE_KEY = '0x4AAAAAAFwg386OwHI2rRsi';   // Cloudflare's "not a robot" check, as on the website's forms
const BOT_SERVER = SB_URL;                        // the address MT5 must allow (Tools > Options > Expert Advisors)
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

let sbPromise = null;
/** the website's sign-in, shared with its pages (the same saved session) */
function sb() {
  if (!sbPromise) {
    sbPromise = new Promise((resolve, reject) => {
      const make = () => resolve(window.supabase.createClient(SB_URL, APIKEY, {
        auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      }));
      if (window.supabase) { make(); return; }
      const s = document.createElement('script');
      s.src = SB_LIB;
      s.onload = make;
      s.onerror = () => { sbPromise = null; reject(new Error('The sign-in library did not load')); };
      document.head.append(s);
    });
  }
  return sbPromise;
}

let tsLoad = null;
function turnstileLib() {
  if (window.turnstile && window.turnstile.render) return Promise.resolve(window.turnstile);
  if (!tsLoad) {
    tsLoad = new Promise((resolve, reject) => {
      window.rzAppTurnstile = () => resolve(window.turnstile);
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=rzAppTurnstile';
      s.onerror = () => { tsLoad = null; reject(new Error('turnstile')); };
      document.head.append(s);
    });
  }
  return tsLoad;
}
/** a "not a robot" answer for one request, shown in `slot` only if Cloudflare needs a tap; none when it can't be had
 *  (the server decides: it accepts the request without one as long as its CAPTCHA is off) */
async function captchaToken(slot) {
  if (!TURNSTILE_KEY) return undefined;
  let ts;
  try { ts = await Promise.race([turnstileLib(), wait(8000).then(() => { throw new Error('slow'); })]); } catch (e) { return undefined; }
  return new Promise((resolve) => {
    const box = document.createElement('div');
    (slot || document.body).append(box);
    let id = null, over = false;
    const end = (v) => { if (over) return; over = true; try { if (id != null) ts.remove(id); } catch (e) {} box.remove(); resolve(v || undefined); };
    try {
      id = ts.render(box, { sitekey: TURNSTILE_KEY, theme: themeNow() === 'dark' ? 'dark' : 'light', appearance: 'interaction-only',
        callback: end, 'error-callback': () => end(), 'timeout-callback': () => end(), 'expired-callback': () => end() });
    } catch (e) { end(); }
    setTimeout(() => end(), 25000);
  });
}
function authWords(error) {
  const code = error && (error.code || error.error_code), m = String(error && error.message || '');
  if (code === 'invalid_credentials' || /invalid login/i.test(m)) return 'Wrong email or password.';
  if (code === 'email_not_confirmed') return 'Please confirm your email first: open the link we sent you, then log in.';
  if (code === 'captcha_failed' || /captcha/i.test(m)) return 'The safety check did not pass. Please try again.';
  if (code === 'user_already_exists' || code === 'email_exists') return 'This email already has an account. Log in instead.';
  if (code === 'weak_password') return 'Please choose a stronger password.';
  if (/rate limit|too many/i.test(m) || code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'Too many tries. Please wait a minute and try again.';
  if (/fetch|network/i.test(m)) return 'No connection to the server. Check your internet.';
  return m || 'Something went wrong. Please try again.';
}

/* ---------------------------------------------------------------- the website account: who, their profile, their plan */
const acct = { user: null, profile: null, checkout: null, bot: null, at: 0, busy: null };
const acctIn = () => !!(acct.user || siteSession());
function acctLoad(force) {
  if (acct.busy) return acct.busy;
  if (!force && Date.now() - acct.at < 60000) return Promise.resolve();
  acct.busy = (async () => {
    try {
      const db = await sb();
      const { data } = await db.auth.getSession();
      acct.user = data && data.session ? data.session.user : null;
      if (acct.user) {
        const [p, c, bot] = await Promise.all([
          db.from('web_users').select('full_name, username, avatar_url, email, plan, plan_expires_at, country, phone, telegram_username, trial_used, created_at, email_confirmed_at, last_sign_in_at, accepted_terms_at, mt5_account, broker, bot_mt5_account, bot_broker').eq('id', acct.user.id).maybeSingle(),
          db.rpc('web_my_checkout'),
          db.rpc('web_my_bot'),
        ]);
        acct.profile = p && p.data ? p.data : null;
        acct.checkout = c && c.data && c.data.ok ? c.data : null;
        if (bot && bot.data && bot.data.ok) acct.bot = bot.data;
        const l = acct.checkout && acct.checkout.licence;
        // the plan and its dates for the screens that already show it (Home's plan card)
        site.licence = l ? { plan: String(l.plan || ''), mt5: String(l.mt5 || ''), starts: Date.parse(l.starts_at), ends: Date.parse(l.expires_at) } : null;
        site.trialUsed = !!(acct.checkout && acct.checkout.trial_used);
        if (acct.profile) store.set('rzgs_profile', JSON.stringify(Object.assign({}, readProfile() || {}, acct.profile)));
      } else {
        acct.profile = null; acct.checkout = null; acct.bot = null;
      }
    } catch (e) { /* what was known stays */ }
    acct.at = Date.now();
    acct.busy = null;
    renderAll();
  })();
  return acct.busy;
}
async function acctToken() {
  const db = await sb();
  const { data } = await db.auth.getSession();
  return data && data.session ? data.session.access_token : null;
}
/** the checkout function (the website's): the bot file, one more VIP account */
async function checkoutCall(body) {
  const token = await acctToken();
  if (!token) return { ok: false, code: 'signed_out' };
  try {
    const r = await fetch(CHECKOUT_FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: APIKEY, Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
    if (body.action === 'file') return r;
    return await r.json();
  } catch (e) { return { ok: false, code: 'net' }; }
}
async function downloadBotFile(button) {
  if (button) { button.disabled = true; button.querySelector('span').textContent = 'Downloading...'; }
  const r = await checkoutCall({ action: 'file' });
  if (button) { button.disabled = false; button.querySelector('span').textContent = 'Download the bot file'; }
  if (!r || !r.ok || typeof r.blob !== 'function') { toast('The download did not work. Please try again.'); return; }
  const name = ((r.headers.get('content-disposition') || '').match(/filename="([^"]+)"/) || [])[1] || 'RZGS-PRO.ex5';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await r.blob());
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('Saved: ' + name);
}

/* ---------------------------------------------------------------- the bot linked by itself */
// With the website account, the bot's App Password is known (the dashboard gives it), so the app logs in to the bot
// by itself: every MT5 account of the plan (VIP: up to 5) goes into this phone's list. A pair that was refused is not
// tried again (5 wrong App Passwords lock an account for 10 minutes).
const refusedKey = (mt5, pw) => 'rz_autolink_no_' + mt5 + '_' + String(pw).length + String(pw).slice(-2);
async function linkLicence(lic) {
  if (!lic || !lic.mt5) return { ok: false, why: 'none' };
  const list = Array.isArray(lic.accounts) && lic.accounts.length ? lic.accounts : [{ mt5: lic.mt5, app_password: lic.app_password }];
  let first = null, why = 'unknown';
  for (const a of list) {
    if (!a.mt5 || !a.app_password || store.get(refusedKey(a.mt5, a.app_password))) continue;
    try {
      const r = await rpc('app_login', { p_account: Number(a.mt5), p_password: a.app_password });
      if (r && r.ok) {
        const entry = { account: String(r.account), token: r.token, symbol: r.symbol || '' };
        const saved = savedAccounts().filter((x) => String(x.account) !== entry.account);
        saved.push(entry);
        keepAccounts(saved);
        if (!first) first = entry;
      } else if (r && r.err === 'password') {
        store.set(refusedKey(a.mt5, a.app_password), '1');
        why = 'password';
      } else if (r && r.err === 'locked') why = 'locked';
    } catch (e) { why = 'net'; }
  }
  if (!first) return { ok: false, why };
  resetWorking();
  Object.assign(app, { token: first.token, account: first.account, symbol: first.symbol, demo: false, S: null, age: null, online: false, netErr: false,
                       events: [], kindEvents: {}, oldBars: [], devices: null, polled: false });
  savedAccount = app.account;
  store.set('rz_token', app.token); store.set('rz_account', app.account);
  return { ok: true };
}

/* ---------------------------------------------------------------- the first open: the logo, then the welcome */
let welAt = 0, welN = 6;
const WEL_PAGE = 'app-welcome';
function showIntro() {
  hideAll();
  const el = $('intro');
  el.hidden = false;
  document.body.classList.add('no-nav');
  const splash = $('splash'), wel = $('wel');
  wel.hidden = true; splash.hidden = false;
  if (!$('welFrame').getAttribute('src')) $('welFrame').setAttribute('src', WEL_PAGE);   // it loads behind the logo
  splash.classList.remove('out'); void splash.offsetWidth; splash.classList.add('in');
  setTimeout(() => {
    splash.classList.add('out');
    setTimeout(() => { splash.hidden = true; showWelcome(); }, reduced() ? 0 : 420);
  }, reduced() ? 300 : 1500);
  syncTrap();
}
function showWelcome() {
  const wel = $('wel'), f = $('welFrame');
  if (!f.getAttribute('src')) f.setAttribute('src', WEL_PAGE);
  wel.hidden = false;
  welAt = 0;
  paintWelcome();
}
function paintWelcome() {
  const end = welAt >= welN - 1;
  $('welNext').innerHTML = '<span>' + (end ? 'Get started' : 'Next') + '</span>' + ic(end ? 'arrowRight' : 'chevRight', 18, 2);
}
/** the website's own card turn: the page in the frame turns to the next part, and says which one is in front */
function welcomeGo(dir) {
  const f = $('welFrame');
  if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'rzgs-welcome-go', dir }, location.origin);
}
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data || e.data.type !== 'rzgs-welcome') return;
  if (e.data.n) welN = e.data.n;
  if (e.data.at != null && e.data.at !== welAt) { welAt = e.data.at; paintWelcome(); }
});
function welcomeDone() {
  store.set('rz_intro_seen', '1');
  $('welFrame').setAttribute('src', 'about:blank');   // its drawings stop
  $('welFrame').removeAttribute('src');
  showAcct('choose');
}

/* ---------------------------------------------------------------- the account screen: log in, sign up, set up the bot */
const acctUi = { view: 'choose', msg: null, busy: false, fromApp: false };
function hideAll() {
  for (const id of ['intro', 'acct', 'login']) $(id).hidden = true;
}
function showAcct(view, o) {
  o = o || {};
  if (o.fromApp != null) acctUi.fromApp = o.fromApp;
  clearInterval(timer); timer = 0;
  if (page) { page = null; $('page').hidden = true; }
  if (sheet) closeSheet('silent');
  hideAll();
  $('main').hidden = true;
  acctUi.view = view; acctUi.msg = o.msg || null; acctUi.busy = false;
  const el = $('acct');
  el.hidden = false;
  document.body.classList.add('no-nav');
  drawAcct(true);
  el.querySelector('.body').scrollTop = 0;
  syncTrap();
}
function backToAppFromAcct() {
  acctUi.fromApp = false;
  $('acct').hidden = true;
  if (app.token || app.demo) enter(); else showAcct('choose');
}
const pwRules = (p) => [
  ['8 to 15 characters', p.length >= 8 && p.length <= 15],
  ['An upper and a lower case letter', /[a-z]/.test(p) && /[A-Z]/.test(p)],
  ['A number', /[0-9]/.test(p)],
  ['A special character, like ! @ # $', /[^A-Za-z0-9]/.test(p)],
];
const GOOGLE_G = '<svg class="g-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/></svg>';
function acctHead(title, lead, back) {
  return '<div class="ac-top">' + (back ? '<button type="button" class="back ac-back" data-ac="' + back + '" aria-label="Back">' + ic('arrowLeft', 24, 2) + '</button>' : '<span></span>') +
    '<img class="ac-logo" src="assets/logo-192.png" alt="RZGS-PRO" width="44" height="44"></div>' +
    (title ? '<h1 class="ln-title ac-title" data-letters="' + esc(title) + '">' + esc(title) + '</h1>' : '') + (lead ? '<p class="t-callout ln-lead">' + lead + '</p>' : '');
}
const acMsg = () => '<p class="err' + (acctUi.msg && acctUi.msg.ok ? ' ok' : '') + '" id="acMsg" role="alert">' + esc(acctUi.msg ? acctUi.msg.text : '') + '</p>';
function acctView() {
  const v = acctUi.view;
  if (v === 'loading') return '<div class="ac-wait"><img class="ac-logo ac-logo--big" src="assets/logo-192.png" alt="" width="72" height="72"><p class="t-callout"><i class="spin" aria-hidden="true"></i> Opening your account...</p></div>';
  if (v === 'choose') {
    return acctHead('Welcome to RZGS-PRO', 'Your gold bot and your account, in one app. Log in or create your account.', acctUi.fromApp ? 'to-app' : 'to-welcome') +
      '<div class="ac-stack">' +
      '<button type="button" class="btn ac-google" data-ac="google">' + GOOGLE_G + '<span>Continue with Google</span></button>' +
      '<button type="button" class="btn primary" data-ac="go-signup">' + ic('mail', 18, 2) + '<span>Sign up with email</span></button>' +
      '<button type="button" class="btn ghost" data-ac="go-signin"><span>Log in</span></button>' +
      '<p class="ac-or"><span>or</span></p>' +
      '<button type="button" class="btn ghost" data-ac="mt5">' + ic('key', 18, 2) + '<span>Log in with MT5 instead</span></button>' +
      '<button type="button" class="btn plain" data-ac="demo">' + ic('play', 18, 2) + '<span>Try the demo</span></button>' +
      '</div><p class="t-small center ac-legal">By continuing you agree to our <a href="terms" target="_blank" rel="noopener">Terms</a> and <a href="privacy" target="_blank" rel="noopener">Privacy Policy</a>.</p>';
  }
  if (v === 'home' || v === 'plans' || v === 'setup') return dashHtml('acct');
  return '';
}
function drawAcct(playing) {
  const box = $('acctContent');
  if (playing) box.innerHTML = acctView(); else morph(box, acctView());
  if (playing) rise(box);
  settle($('acct'), playing);
}
function acctSay(text, ok) {
  acctUi.msg = text ? { text, ok: !!ok } : null;
  const m = $('acMsg');
  if (m) { m.textContent = text || ''; m.classList.toggle('ok', !!ok); }
}
/* ---------------------------------------------------------------- log in, sign up, a new password: the website's own pages */
// The owner (16 Dec 2026): "the login, sign up and reset password like in the website". app.html shows login, signup and
// reset-password as they are (their card, steps, referral code, email code and motion), full size with a way back; the
// page leaves out the website's bar there (html.in-app) and tells the app once someone is in (auth.js), and the app
// opens again with the account.
const VERIFY_KEY = 'rzgs_verify_email';          // the website's own key: a sign-up waiting for its email code
const waitingCode = () => { try { const e = sessionStorage.getItem(VERIFY_KEY); return e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ''; } catch (x) { return ''; } };
function openAuth(name) {
  let el = $('authf');
  if (!el) {
    el = document.createElement('div');
    el.id = 'authf';
    el.className = 'store authf';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Your RZGS-PRO account');
    el.innerHTML = '<iframe title="Your RZGS-PRO account"></iframe><button type="button" class="store-x" aria-label="Back">' + ic('arrowLeft', 22, 2) + '</button>';
    document.body.append(el);
    el.querySelector('.store-x').addEventListener('click', closeAuth);
  }
  el.querySelector('iframe').src = name;
  el.hidden = false;
  document.body.classList.add('in-store');
}
function closeAuth() {
  const el = $('authf');
  if (!el || el.hidden) return;
  el.hidden = true;
  el.querySelector('iframe').src = 'about:blank';
  document.body.classList.remove('in-store');
}
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data || e.data.type !== 'rzgs-auth') return;
  if (e.data.open && /^https?:\/\//.test(e.data.open)) openUrl(e.data.open);
  if (e.data.signedIn) { closeAuth(); location.replace(location.pathname); }   // the app opens again, with the account
});
function googleDemo() {
  openSheet('google', () => ({ title: 'Google sign-in is coming soon', html:
    '<div class="ac-mail">' + GOOGLE_G.replace('g-logo', 'g-logo g-logo--big') + '</div>' +
    '<p class="sheet-text">Signing in with Google will be ready soon. For now, sign up or log in with your email: it takes a minute.</p>' +
    '<div class="btns">' + btn('Close', { kind: 'ghost', act: 'sheet-cancel' }) + btn('Use my email', { act: 'ac-google-email' }) + '</div>' }), { focus: '[data-act="ac-google-email"]' });
}

/** signed in on the website: the bot links by itself if it can, otherwise the set-up guide or the plans */
async function acctStart() {
  showAcct('loading');
  await acctLoad(true);
  if (!acct.user) { showAcct('choose'); return; }
  const lic = acct.checkout && acct.checkout.licence;
  if (lic) {
    const r = await linkLicence(lic);
    if (r.ok) { enter(); toast('Welcome' + (acct.profile && acct.profile.full_name ? ', ' + String(acct.profile.full_name).split(/\s+/)[0] : '') + '. Your bot is linked.'); return; }
    acctUi.linkWhy = r.why;
  }
  showAcct('home');
}
function guideSteps(lic, compact) {
  const acc = lic && lic.mt5 ? '#' + lic.mt5 : 'your MT5 account';
  const steps = [
    ['download', 'Download your bot file', 'One file for your plan. Keep it on the computer or VPS where MT5 runs.', lic ? btn('Download the bot file', { kind: 'secondary', act: 'ac-file', icon: 'download', cls: 'wide' }) : ''],
    ['fileText', 'Put it in MT5', 'In MT5: File, Open Data Folder, MQL5, Experts. Put the file there, then restart MT5.', ''],
    ['globe', 'Allow the app link', 'Tools, Options, Expert Advisors: tick "Allow WebRequest for listed URL" and add this address:',
      '<p class="ac-url"><code>' + BOT_SERVER + '</code>' + btn('Copy', { kind: 'ghost', size: 'sm', act: 'ac-copy', arg: BOT_SERVER }) + '</p>'],
    ['candles', 'Open a gold chart', 'Open an XAUUSD chart on ' + esc(acc) + ' and drag the bot onto it.', ''],
    ['key', 'Type your two passwords', 'In the bot\'s Inputs: your Bot Password and your App Password' + (compact ? '.' : ' (below).'), ''],
    ['play', 'Turn on Algo Trading', 'The button at the top of MT5. The bot starts and reports to this app.', ''],
  ];
  return '<ol class="ac-steps">' + steps.map(([i, t, x, extra], k) => '<li class="card ac-step"><span class="ac-step-n">' + (k + 1) + '</span>' +
    '<div class="ac-step-main"><p class="ac-step-t">' + ic(i, 18, 2) + '<span>' + esc(t) + '</span></p><p class="t-caption">' + esc(x) + '</p>' + extra + '</div></li>').join('') + '</ol>';
}
const shownKeys = {};
function secretRow(label, value, key) {
  const on = !!shownKeys[key];
  return '<div class="ac-key"><span class="ac-key-l">' + esc(label) + '</span><code class="ac-key-v' + (on ? ' is-shown' : '') + '">' + esc(on ? value : '•'.repeat(12)) + '</code>' +
    '<button type="button" class="ac-key-b" data-act="ac-eye" data-arg="' + esc(key) + '" aria-label="' + (on ? 'Hide' : 'Show') + ' ' + esc(label) + '" aria-pressed="' + on + '">' + ic(on ? 'eyeOff' : 'eye', 18, 1.8) + '</button>' +
    '<button type="button" class="ac-key-b ac-key-copy" data-act="ac-copy" data-arg="' + esc(value) + '">Copy</button></div>';
}
async function acctLinkNow() {
  const lic = acct.checkout && acct.checkout.licence;
  if (!lic) return;
  acctUi.busy = true; drawAcct(false);
  for (const a of (lic.accounts || [lic])) store.set(refusedKey(a.mt5, a.app_password), null);   // try again on request
  const r = await linkLicence(lic);
  acctUi.busy = false;
  if (r.ok) { enter(); toast('Your bot is linked.'); return; }
  acctUi.linkWhy = r.why;
  acctUi.msg = { text: r.why === 'password' ? 'The App Password did not match. Use "Use MT5 login" with the one in your bot.' : r.why === 'net' ? 'No connection to the server. Check your internet.' : 'Your bot has not reported yet. Follow the steps in Tasks, then try again.', ok: false };
  drawAcct(false);
}
async function acctLogout() {
  try { const db = await sb(); await db.auth.signOut(); } catch (e) {}
  acct.user = null; acct.profile = null; acct.checkout = null; acct.bot = null; site.licence = null;
  store.set('rzgs_profile', null);
  if (!$('main').hidden || app.token) { toast('Logged out of your RZGS-PRO account. The bot stays linked.'); renderAll(); return; }
  showAcct('choose');
}

// the account screen's taps and forms
$('acct').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ac]');
  if (!b) return;
  const a = b.getAttribute('data-ac');
  if (a === 'to-welcome') { $('acct').hidden = true; showIntro(); }
  else if (a === 'to-app') backToAppFromAcct();
  else if (a === 'to-choose') showAcct('choose');
  else if (a === 'go-signin') openAuth('login');
  else if (a === 'go-signup') openAuth('signup');
  else if (a === 'google') googleDemo();
  else if (a === 'mt5') { $('acct').hidden = true; showLogin(''); }
  else if (a === 'demo') { $('acct').hidden = true; startDemo(); }
});

/* ---------------------------------------------------------------- the plans and the checkout: the website's own, in the app */
// app-store.html shows the website's plans pop-up and checkout box full screen over the app; when it closes, the app
// asks for the account again (a new plan, a bot ready to download). The same steps, prices and payments as the website.
function openStore(q) {
  let el = $('store');
  if (!el) {
    el = document.createElement('div');
    el.id = 'store';
    el.className = 'store';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Plans and checkout');
    el.innerHTML = '<iframe title="Plans and checkout"></iframe><button type="button" class="store-x" aria-label="Close the plans">' + ic('x', 22, 2) + '</button>';
    document.body.append(el);
    el.querySelector('.store-x').addEventListener('click', closeStore);
  }
  el.querySelector('iframe').src = 'app-store' + (q || '#plans');
  el.classList.remove('is-shown');
  el.hidden = false;
  document.body.classList.add('in-store');
}
async function closeStore() {
  const el = $('store');
  if (!el || el.hidden) return;
  el.hidden = true;
  el.querySelector('iframe').src = 'about:blank';
  document.body.classList.remove('in-store');
  await acctLoad(true);
  if (!$('acct').hidden && !app.token && acctUi.view !== 'home') acctStart();
}
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data || e.data.type !== 'rzgs-store') return;
  // the plans or the checkout box is up: it has its own close button, so the app's one goes
  if (e.data.shown && $('store')) $('store').classList.add('is-shown');
  if (e.data.open && /^https?:\/\//.test(e.data.open)) openUrl(e.data.open);
  if (e.data.done) closeStore();
  else if (e.data.changed) acctLoad(true);
});

/* ---------------------------------------------------------------- Settings: the account's pages */
function acctCard() {
  const p = acct.profile || readProfile() || {}, u = acct.user;
  const name = String(p.full_name || p.username || (u && u.email) || 'Your account').trim();
  const pic = /^https:\/\/zaziizzsbytkdlatoutv\.supabase\.co\/storage\/v1\/object\/public\/avatars\//.test(String(p.avatar_url || '')) ? p.avatar_url : '';
  const l = acct.checkout && acct.checkout.licence;
  const plan = l ? (PLAN_INFO[l.plan] ? PLAN_INFO[l.plan].name : l.plan) : null;
  return '<button type="button" class="card profile acct-card" data-key="acct-card" data-act="page" data-arg="dash" aria-label="My account">' +
    '<span class="avatar">' + (pic ? '<img src="' + esc(pic) + '" alt="" width="68" height="68">' : '<span class="acct-initial">' + esc(name.charAt(0).toUpperCase()) + '</span>') + '</span>' +
    '<span class="profile-main"><span class="profile-name">' + esc(name) + '</span><span class="t-caption">' + esc(p.email || (u && u.email) || '') + '</span>' +
    '<span style="margin-top:4px">' + chip(plan ? plan + ' plan' : 'No plan yet', l && l.plan === 'vip' ? 'vip' : plan ? 'accent' : 'neutral') + '</span></span>' + ic('chevRight', 22, 2, 'row-chev') + '</button>';
}
function acctGroup() {
  if (app.demo) return '';
  if (!acctIn()) {
    return group([row({ icon: 'user', label: 'Log in to your RZGS-PRO account', sub: 'Your profile, plan, payments and bot files, here in the app', act: 'ac-open' })], 'Account', 'g-acct');
  }
  const l = acct.checkout && acct.checkout.licence;
  return acctCard() + group([
    row({ icon: 'user', label: 'Edit profile', sub: 'Photo, name, about you, links', act: 'page', arg: 'me' }),
    row({ icon: 'crown', label: 'Subscription', value: l ? (PLAN_INFO[l.plan] ? PLAN_INFO[l.plan].name : l.plan) : 'No plan', act: 'page', arg: 'plan' }),
    row({ icon: 'key', label: 'My bot', sub: 'Bot Password, App Password, bot file' + (l && l.plan === 'vip' ? ', your MT5 accounts' : ''), act: 'page', arg: 'mybot' }),
    row({ icon: 'mail', label: 'Email', value: (acct.user && acct.user.email) || '', act: 'page', arg: 'email' }),
    row({ icon: 'lock', label: 'Account password', sub: 'For the website and this app', act: 'page', arg: 'sitepw' }),
    row({ icon: 'notebook', label: 'Set-up guide', sub: 'From the bot file to a running bot', act: 'page', arg: 'guide' }),
  ], 'Account', 'g-acct');
}
// Edit profile, as the dashboard's box (auth.js wireEditProfile): the photo, the name, a few words, the country, the
// phone and Telegram, the social links and the trading account. Saved in the account's own details (the website's
// web_users copy follows), the photo in the "avatars" storage folder named after the person's id.
const COUNTRY_CODES = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW';
let countryList = null;
function countries() {
  if (countryList) return countryList;
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    countryList = COUNTRY_CODES.split(' ').map((c) => names.of(c)).filter((n) => n && n.length > 2).sort((x, y) => x.localeCompare(y));
  } catch (e) { countryList = ['Cambodia', 'Thailand', 'Vietnam', 'Indonesia', 'Malaysia', 'India', 'Türkiye', 'Brazil', 'United Kingdom', 'United States', 'Other']; }
  return countryList;
}
function pgMe() {
  const v = (k) => acctStored(k), socials = v('socials') || {}, pic = acctPic(), about = String(v('about') || '');
  const f = (id, label, value, o) => { o = o || {}; return '<div class="field-l"><label class="t-label" for="' + id + '">' + label + (o.req ? ' <span class="req" aria-hidden="true">*</span>' : o.opt ? ' <span class="t-small">(optional)</span>' : '') + '</label>' +
    (o.pre ? '<div class="prebox"><span aria-hidden="true">' + o.pre + '</span>' : '') +
    '<input class="input" id="' + id + '" value="' + esc(value || '') + '"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.type ? ' type="' + o.type + '"' : '') + ' autocomplete="' + (o.auto || 'off') + '"' +
    (o.hint ? ' placeholder="' + esc(o.hint) + '"' : '') + ' maxlength="' + (o.max || 60) + '" autocapitalize="' + (o.cap || 'none') + '" spellcheck="false"' + (ui.meErr && ui.meErr[id] ? ' aria-invalid="true"' : '') + '>' +
    (o.pre ? '</div>' : '') + (ui.meErr && ui.meErr[id] ? '<p class="err">' + esc(ui.meErr[id]) + '</p>' : '') + '</div>'; };
  const cs = countries(), mine = String(v('country') || '');
  return { title: 'Edit profile', body:
    '<div class="card pad form" data-key="me-pic"><p class="t-label">Profile picture</p><div class="me-pic">' + acctAvatar(72) +
      '<div class="me-pic-acts">' + btn(ui.picBusy ? 'Saving...' : pic ? 'Change photo' : 'Upload a photo', { kind: 'secondary', size: 'sm', act: 'me-photo', icon: 'userPlus', busy: ui.picBusy }) +
      (pic ? btn('Remove', { kind: 'ghost', size: 'sm', act: 'me-photo-del', disabled: ui.picBusy }) : '') + '</div></div>' +
      '<input type="file" id="mePhoto" accept="image/jpeg,image/png,image/webp" hidden data-own>' +
      '<p class="t-small">JPG, PNG or WebP. Saved as soon as you pick it.</p>' + (ui.picMsg ? '<p class="err' + (ui.picMsg.ok ? ' ok' : '') + '" role="status">' + esc(ui.picMsg.text) + '</p>' : '') + '</div>' +
    '<div class="card pad form" data-key="me">' +
    f('meName', 'Full name', v('full_name'), { auto: 'name', req: true, cap: 'words', max: 100 }) +
    f('meUser', 'Username', v('username'), { auto: 'username', req: true, hint: 'e.g. goldtrader', max: 24 }) +
    '<div class="field-l"><label class="t-label" for="meAbout">About you <span class="t-small">(optional)</span></label><textarea class="input" id="meAbout" rows="3" maxlength="160" placeholder="Describe your trading journey in a few words">' + esc(about) + '</textarea>' +
      '<p class="t-small me-count" id="meCount" data-own>' + about.length + ' / 160</p></div>' +
    '<div class="field-l"><label class="t-label" for="meCountry">Country <span class="req" aria-hidden="true">*</span></label><select class="input" id="meCountry" autocomplete="country-name"' + (ui.meErr && ui.meErr.meCountry ? ' aria-invalid="true"' : '') + '>' +
      '<option value="">Choose your country</option>' + (mine && !cs.includes(mine) ? '<option selected>' + esc(mine) + '</option>' : '') +
      cs.map((c) => '<option' + (c === mine ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' + (ui.meErr && ui.meErr.meCountry ? '<p class="err">' + esc(ui.meErr.meCountry) + '</p>' : '') + '</div>' +
    f('mePhone', 'Phone number', v('phone'), { mode: 'tel', type: 'tel', auto: 'tel', opt: true, hint: '+855 12 345 678', max: 24 }) +
    f('meTg', 'Telegram', v('telegram_username'), { opt: true, pre: '@', max: 33 }) +
    '<p class="t-label me-group">Social links</p><p class="t-small">Type your name there, or paste the link to your page.</p>' +
    Object.keys(SOCIAL).map((k) => f('meS_' + k, SOCIAL[k].name, socials[k] || '', { opt: true, max: 200 })).join('') +
    '<p class="t-label me-group">Trading account</p><p class="t-small">We use these details to set up your license.</p>' +
    f('meMt5', 'MT5 account number', v('mt5_account'), { mode: 'numeric', opt: true, max: 18 }) +
    f('meBroker', 'Broker', v('broker'), { opt: true, max: 60, cap: 'words' }) +
    '<p class="err' + (ui.meMsg && ui.meMsg.ok ? ' ok' : '') + '" role="alert">' + esc(ui.meMsg ? ui.meMsg.text : '') + '</p>' +
    btn(ui.meBusy ? 'Saving...' : 'Save my profile', { act: 'me-save', cls: 'wide', busy: ui.meBusy }) + '</div>' };
}
async function saveMe() {
  const v = (id) => ($(id) ? $(id).value.trim() : '');
  const name = v('meName'), user = v('meUser'), country = v('meCountry'), phone = v('mePhone'), tgName = v('meTg').replace(/^@/, ''), mt5 = v('meMt5');
  const err = {};
  if (name.length < 2) err.meName = 'Enter your full name.'; else if (name.length > 100) err.meName = 'Use 100 characters or fewer.';
  if (user.length < 3) err.meUser = 'Use at least 3 characters.'; else if (user.length > 24) err.meUser = 'Use 24 characters or fewer.'; else if (!/^[A-Za-z0-9_]+$/.test(user)) err.meUser = 'Use only letters, numbers and underscores (_).';
  if (!country) err.meCountry = 'Choose your country.';
  if (phone && !(/^[+\d][\d\s().-]*$/.test(phone) && phone.replace(/\D/g, '').length >= 6 && phone.replace(/\D/g, '').length <= 15)) err.mePhone = 'Enter a valid phone number with country code, like +855 12 345 678.';
  if (tgName && !/^[A-Za-z0-9_]{5,32}$/.test(tgName)) err.meTg = 'A Telegram username has 5 to 32 letters, numbers or underscores.';
  if (mt5 && !/^\d{5,18}$/.test(mt5.replace(/\s/g, ''))) err.meMt5 = 'An MT5 account number has 5 or more digits.';
  const socials = {};
  for (const k of Object.keys(SOCIAL)) { const url = socialLink(k, v('meS_' + k)); if (url === null) err['meS_' + k] = 'Type your ' + SOCIAL[k].name + ' name, or paste the link to your page.'; else socials[k] = url; }
  ui.meErr = err;
  if (Object.keys(err).length) { ui.meMsg = { text: 'Please check the fields marked above.', ok: false }; renderPage(false); const first = $(Object.keys(err)[0]); if (first) first.focus(); return; }
  const fields = { full_name: name, username: user, country, phone, telegram_username: tgName, about: v('meAbout').slice(0, 160), socials, mt5_account: mt5.replace(/\D/g, ''), broker: v('meBroker') };
  ui.meBusy = true; ui.meMsg = null; renderPage(false);
  try {
    const db = await sb();
    const { data, error } = await db.auth.updateUser({ data: fields });
    ui.meBusy = false;
    if (error) { ui.meMsg = { text: authWords(error), ok: false }; renderPage(false); return; }
    if (data && data.user) acct.user = data.user;
    acct.profile = Object.assign({}, acct.profile || {}, fields);
    store.set('rzgs_profile', JSON.stringify(Object.assign({}, readProfile() || {}, { full_name: fields.full_name, username: fields.username })));
    ui.meMsg = { text: 'Profile saved.', ok: true };
    renderPage(false);
    acctLoad(true);
  } catch (e) { ui.meBusy = false; ui.meMsg = { text: authWords(e), ok: false }; renderPage(false); }
}
/** the photo: cut to a centred square of 320 px (a phone photo is several MB), one file kept in the person's folder */
async function squarePhoto(file) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { src = await new Promise((ok, no) => { const img = new Image(); img.onload = () => ok(img); img.onerror = no; img.src = URL.createObjectURL(file); }); }
  const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, side = Math.min(w, h);
  const cv = document.createElement('canvas');
  cv.width = 320; cv.height = 320;
  cv.getContext('2d').drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 320, 320);
  return new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.86));
}
async function savePhoto(file) {
  if (!acct.user) return;
  if (file && !/^image\/(jpeg|png|webp)$/.test(file.type)) { ui.picMsg = { text: 'Choose a JPG, PNG or WebP picture.', ok: false }; renderPage(false); return; }
  ui.picBusy = true; ui.picMsg = null; renderPage(false);
  const uid = acct.user.id;
  try {
    const db = await sb();
    let url = '', keep = '';
    if (file) {
      let photo = null;
      try { photo = await squarePhoto(file); } catch (e) { /* not a picture the browser can read */ }
      if (!photo) { ui.picBusy = false; ui.picMsg = { text: "We couldn't read this picture. Try another one.", ok: false }; renderPage(false); return; }
      keep = uid + '/avatar-' + Date.now() + '.jpg';
      const up = await db.storage.from('avatars').upload(keep, photo, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (up.error) { ui.picBusy = false; ui.picMsg = { text: navigator.onLine ? "We couldn't save the picture. Please try again." : "You're offline. Check your connection and try again.", ok: false }; renderPage(false); return; }
      url = AVATAR_DIR + keep;
    }
    const { data, error } = await db.auth.updateUser({ data: { avatar_url: url } });
    ui.picBusy = false;
    if (error) { ui.picMsg = { text: authWords(error), ok: false }; renderPage(false); return; }
    if (data && data.user) acct.user = data.user;
    acct.profile = Object.assign({}, acct.profile || {}, { avatar_url: url });
    store.set('rzgs_profile', JSON.stringify(Object.assign({}, readProfile() || {}, { avatar_url: url })));
    ui.picMsg = { text: file ? 'Profile picture saved.' : 'Profile picture removed.', ok: true };
    renderPage(false);
    try {                                                          // older pictures go (a leftover does no harm)
      const { data: files } = await db.storage.from('avatars').list(uid);
      const old = (files || []).map((x) => uid + '/' + x.name).filter((p) => p !== keep);
      if (old.length) await db.storage.from('avatars').remove(old);
    } catch (e) {}
  } catch (e) { ui.picBusy = false; ui.picMsg = { text: authWords(e), ok: false }; renderPage(false); }
}
function pgEmail() {
  const now = (acct.user && acct.user.email) || '';
  return { title: 'Email', body: '<div class="card pad form" data-key="email">' +
    '<div class="field-l"><span class="t-label">Your email now</span><p class="fact"><b>' + esc(now) + '</b></p></div>' +
    '<div class="field-l"><label class="t-label" for="emNew">New email</label><input class="input" id="emNew" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false"></div>' +
    '<div class="field-l"><label class="t-label" for="emPw">Your account password</label><input class="input" id="emPw" type="password" autocomplete="current-password"></div>' +
    '<div class="ts-slot" id="emTs" data-own></div>' +
    '<p class="err' + (ui.emMsg && ui.emMsg.ok ? ' ok' : '') + '" role="alert">' + esc(ui.emMsg ? ui.emMsg.text : '') + '</p>' +
    btn(ui.emBusy ? 'Saving...' : 'Change my email', { act: 'em-save', cls: 'wide', busy: ui.emBusy }) + '</div>' +
    '<p class="t-caption center" style="padding:0 8px">We send a link to the new email. Your email changes once it is opened.</p>' };
}
async function saveEmail() {
  const next = ($('emNew') ? $('emNew').value.trim() : '').toLowerCase(), pw = $('emPw') ? $('emPw').value : '';
  const now = ((acct.user && acct.user.email) || '').toLowerCase();
  const e = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next) ? 'Type the new email.' : next === now ? 'This is already your email.' : !pw ? 'Type your account password.' : null;
  if (e) { ui.emMsg = { text: e, ok: false }; renderPage(false); return; }
  ui.emBusy = true; ui.emMsg = null; renderPage(false);
  try {
    const db = await sb();
    const captcha = await captchaToken($('emTs'));
    const check = await db.auth.signInWithPassword({ email: now, password: pw, options: captcha ? { captchaToken: captcha } : {} });
    if (check.error) { ui.emBusy = false; ui.emMsg = { text: check.error.code === 'invalid_credentials' ? 'Wrong password.' : authWords(check.error), ok: false }; renderPage(false); return; }
    const { error } = await db.auth.updateUser({ email: next }, { emailRedirectTo: location.origin + location.pathname.replace(/\/[^/]*$/, '/') + 'app' });
    ui.emBusy = false;
    if (error) { ui.emMsg = { text: error.code === 'email_exists' ? 'This email is used by another account.' : authWords(error), ok: false }; renderPage(false); return; }
    ui.emMsg = { text: 'Done. Open the link we sent to ' + next + ' to finish.', ok: true };
    if ($('emPw')) $('emPw').value = '';
    renderPage(false);
  } catch (x) { ui.emBusy = false; ui.emMsg = { text: authWords(x), ok: false }; renderPage(false); }
}
function pgSitePw() {
  const f = (id, label, auto) => '<div class="field-l"><label class="t-label" for="' + id + '">' + label + '</label><input class="input" id="' + id + '" type="password" autocomplete="' + auto + '"></div>';
  return { title: 'Account password', body: '<div class="card pad form" data-key="sitepw">' + f('spOld', 'Current password', 'current-password') + f('spNew', 'New password', 'new-password') + f('spNew2', 'New password again', 'new-password') +
    '<ul class="ac-rules" data-own>' + pwRules('').map(([w]) => '<li>' + esc(w) + '</li>').join('') + '</ul>' +
    '<div class="ts-slot" id="spTs" data-own></div>' +
    '<p class="err' + (ui.spMsg && ui.spMsg.ok ? ' ok' : '') + '" role="alert">' + esc(ui.spMsg ? ui.spMsg.text : '') + '</p>' +
    btn(ui.spBusy ? 'Saving...' : 'Change my password', { act: 'sp-save', cls: 'wide', busy: ui.spBusy }) + '</div>' +
    '<p class="t-caption center" style="padding:0 8px">This is the password of your RZGS-PRO account (website and app). The bot\'s App Password is changed in Change app password.</p>' };
}
async function saveSitePw() {
  const old = $('spOld') ? $('spOld').value : '', p = $('spNew') ? $('spNew').value : '', p2 = $('spNew2') ? $('spNew2').value : '';
  const e = !old ? 'Type your current password.' : !pwRules(p).every(([, ok]) => ok) ? 'The new password needs: ' + pwRules(p).filter(([, ok]) => !ok).map(([w]) => w.toLowerCase()).join(', ') + '.'
    : p === old ? 'The new password must be different.' : p2 !== p ? 'The two new passwords are not the same.' : null;
  if (e) { ui.spMsg = { text: e, ok: false }; renderPage(false); return; }
  ui.spBusy = true; ui.spMsg = null; renderPage(false);
  try {
    const db = await sb();
    const email = (acct.user && acct.user.email) || '';
    const captcha = await captchaToken($('spTs'));
    const check = await db.auth.signInWithPassword({ email, password: old, options: captcha ? { captchaToken: captcha } : {} });
    if (check.error) { ui.spBusy = false; ui.spMsg = { text: check.error.code === 'invalid_credentials' ? 'Your current password is not right.' : authWords(check.error), ok: false }; renderPage(false); return; }
    const { error } = await db.auth.updateUser({ password: p });
    ui.spBusy = false;
    ui.spMsg = error ? { text: authWords(error), ok: false } : { text: 'Password changed.', ok: true };
    if (!error) for (const id of ['spOld', 'spNew', 'spNew2']) if ($(id)) $(id).value = '';
    renderPage(false);
  } catch (x) { ui.spBusy = false; ui.spMsg = { text: authWords(x), ok: false }; renderPage(false); }
}
function pgPlan() {
  const l = acct.checkout && acct.checkout.licence, order = acct.checkout && acct.checkout.order;
  const out = [];
  if (order) {
    out.push('<div class="card pad" data-key="order"><p class="t-label">Order #' + esc(order.id) + ' · ' + esc(PLAN_INFO[order.plan] ? PLAN_INFO[order.plan].name : order.plan) + '</p>' +
      '<p class="t-caption">' + esc(order.stage === 'pay' ? 'Waiting for your payment.' : order.stage === 'review' ? 'Our team is checking it. You get a message soon.' : 'One more step to go.') + '</p>' +
      '<div class="mt12">' + btn('Continue my order', { act: 'ac-store', arg: '?resume=1', cls: 'wide' }) + '</div></div>');
  }
  if (l) {
    const info = PLAN_INFO[l.plan] || PLAN_INFO.elite, ends = Date.parse(l.expires_at), starts = Date.parse(l.starts_at);
    const left = Math.max(0, Math.ceil((ends - Date.now()) / DAY_MS)), total = Math.max(1, Math.round((ends - starts) / DAY_MS));
    out.push('<div class="card pad ac-sub ac-sub--' + esc(l.plan) + '" data-key="sub"><p class="ac-plan-top">' + tile(info.icon, l.plan === 'vip' ? 'vip' : 'accent', 44) +
      '<span class="ac-plan-name">' + esc(info.name) + ' plan</span>' + chip(left + (left === 1 ? ' day' : ' days') + ' left', left <= 3 ? 'warn' : 'good', { size: 'xs' }) + '</p>' +
      '<div class="track mt12"><i class="fill" style="--f:' + Math.min(1, left / total).toFixed(3) + ';background:var(--accent)"></i></div>' +
      '<p class="t-caption mt10">Runs until ' + esc(dateText(ends)) + ' on MT5 account ' + esc(l.mt5) + (Array.isArray(l.accounts) && l.accounts.length > 1 ? ' and ' + (l.accounts.length - 1) + ' more' : '') + '.</p>' +
      '<ul class="ac-plan-get">' + info.get.map((g) => '<li>' + ic('check', 16, 2) + '<span>' + esc(g) + '</span></li>').join('') + '</ul></div>');
    out.push(group([
      row({ icon: 'crown', label: l.plan === 'vip' ? 'See the plans' : 'Upgrade my plan', sub: l.plan === 'vip' ? 'Renew or switch to a year' : 'VIP: any broker, VIP mode, up to 5 accounts', act: 'ac-store', arg: l.plan === 'vip' ? '#plans' : '#vip' }),
      row({ icon: 'xCircle', label: 'Cancel my plan', sub: 'Asks you twice first', act: 'ac-store', arg: '?cancel=1', danger: true }),
    ], 'Your plan', 'g-plan'));
  } else if (!order) {
    out.push(empty('crown', 'No plan yet', 'Start with 7 free days, or choose Elite or VIP.'));
    out.push(btn('See the plans', { act: 'ac-store', arg: '#plans', cls: 'wide' }));
  }
  out.push('<p class="t-caption center" style="padding:0 8px">Plans are paid by KHQR. The plans and the payment open here, as on the website.</p>');
  return { title: 'Subscription', body: out.join('') };
}
function pgMyBot() {
  const l = acct.checkout && acct.checkout.licence;
  if (!l) return { title: 'My bot', body: empty('bot', 'No bot yet', 'Your bot file and passwords come here once you have a plan.') + btn('See the plans', { act: 'ac-store', arg: '#plans', cls: 'wide' }) };
  const list = Array.isArray(l.accounts) && l.accounts.length ? l.accounts : [{ mt5: l.mt5, bot_password: l.bot_password, main: true }];
  const vip = l.plan === 'vip', max = l.max_accounts || 5;
  const out = ['<div class="card pad ac-keys" data-key="keys">' + secretRow('App Password', l.app_password, 'app') +
    '<p class="t-small">The same App Password on every account. It is also how you log in to a bot in this app.</p></div>'];
  out.push('<section class="grp" data-key="accts"><h2 class="grp-title">' + (vip ? 'Your MT5 accounts · ' + list.length + ' of ' + max : 'Your MT5 account') + '</h2>' +
    list.map((a, i) => '<div class="card pad ac-acct"><p class="ac-acct-top"><b>#' + esc(a.mt5) + '</b>' + (a.main && vip ? chip('First', 'vip', { size: 'xs' }) : '') +
      (a.online != null ? '<span class="ac-acct-state' + (a.online ? ' is-on' : '') + '">' + (a.online ? 'Reporting now' : 'Not reporting') + '</span>' : '') + '</p>' +
      secretRow('Bot Password', a.bot_password, 'bot' + i) + '</div>').join('') + '</section>');
  if (vip && list.length < max) {
    out.push('<div class="card pad form" data-key="vipadd"><p class="t-label">Add an MT5 account · ' + (max - list.length) + ' left</p>' +
      '<div class="field-l"><label class="t-label" for="vaNo">MT5 login number</label><input class="input" id="vaNo" inputmode="numeric" autocomplete="off" maxlength="14"></div>' +
      '<div class="field-l"><label class="t-label" for="vaNo2">Type it again</label><input class="input" id="vaNo2" inputmode="numeric" autocomplete="off" maxlength="14"></div>' +
      '<p class="err' + (ui.vaMsg && ui.vaMsg.ok ? ' ok' : '') + '" role="alert">' + esc(ui.vaMsg ? ui.vaMsg.text : '') + '</p>' +
      btn(ui.vaBusy ? 'Adding...' : 'Add this account', { kind: 'secondary', act: 'va-add', cls: 'wide', busy: ui.vaBusy }) +
      '<p class="t-small">Any broker. It stays on your plan once added; to change one, contact us.</p></div>');
  }
  out.push(btn('Download the bot file', { act: 'ac-file', icon: 'download', cls: 'wide' }));
  out.push(row({ icon: 'notebook', label: 'Set-up guide', sub: 'Put it in MT5, step by step', act: 'page', arg: 'guide' }).replace('class="row', 'class="card row'));
  return { title: 'My bot', body: out.join('') };
}
const VA_WORDS = { mt5_bad: 'That is not an MT5 number: 5 to 12 digits.', mt5_mismatch: 'The two numbers are not the same.', mt5_already: 'This MT5 account is already on your plan.',
  mt5_taken: 'This MT5 account is used on another RZGS-PRO account. If it is yours, contact us.', vip_full: 'All 5 accounts are in use.', not_vip: 'More MT5 accounts come with VIP.',
  net: 'No connection to the server. Check your internet.', signed_out: 'Please log in to your account again.' };
async function vipAdd() {
  const a = ($('vaNo') ? $('vaNo').value : '').replace(/\s+/g, ''), b = ($('vaNo2') ? $('vaNo2').value : '').replace(/\s+/g, '');
  if (!/^[1-9]\d{4,11}$/.test(a)) { ui.vaMsg = { text: VA_WORDS.mt5_bad, ok: false }; renderPage(false); return; }
  if (a !== b) { ui.vaMsg = { text: VA_WORDS.mt5_mismatch, ok: false }; renderPage(false); return; }
  ui.vaBusy = true; ui.vaMsg = null; renderPage(false);
  const r = await checkoutCall({ action: 'vip_add', mt5: a, confirm: b });
  ui.vaBusy = false;
  if (!r.ok) { ui.vaMsg = { text: VA_WORDS[r.code] || 'Something went wrong. Please try again.', ok: false }; renderPage(false); return; }
  if (acct.checkout && r.licence) acct.checkout.licence = r.licence;
  for (const id of ['vaNo', 'vaNo2']) if ($(id)) $(id).value = '';
  ui.vaMsg = { text: 'Added #' + a + '. Its Bot Password is above.', ok: true };
  renderPage(false);
  acctLoad(true);
}
function pgGuide() {
  const l = acct.checkout && acct.checkout.licence;
  return { title: 'Set-up guide', body: '<p class="t-callout" data-key="lead" style="padding:0 4px">From your bot file to a running bot, in six steps. Do them on the computer or VPS where MT5 runs.</p>' +
    guideSteps(l, true) + (l ? row({ icon: 'key', label: 'Your passwords', sub: 'Bot Password and App Password', act: 'page', arg: 'mybot' }).replace('class="row', 'class="card row') : '') +
    '<div class="card pad" data-key="tour"><p class="t-label">New to the app?</p><p class="t-caption">A short tour of the five tabs.</p><div class="mt12">' + btn('Show me the app', { kind: 'ghost', act: 'tour', icon: 'play', cls: 'wide' }) + '</div></div>' };
}

/* ---------------------------------------------------------------- My account: the website's dashboard, in the app */
// The owner (15 Dec 2026): "the dashboard sends people to the app, and the first app page copies the dashboard: choose
// a plan, checkout, and more as in the dashboard". The same parts, data and rules as auth.js initDashboard: the profile
// with today's numbers, the plan's ring, an order under way, the bot and its passwords, the next step, the plan, the
// seven tasks and the account's activity. It is the first page for someone with no bot linked on this phone, and a page
// ("My account") inside the app for everyone else.
const SITE_PLAN = { trial: 'Free trial', elite: 'Elite', vip: 'VIP', diamond: 'Diamond' };
const SITE_PLAN_DAYS = { trial: 7, elite: 30, vip: 30, diamond: 30 };
const SITE_PAID = ['elite', 'vip', 'diamond'];
const PLAN_CHIP = { trial: 'No payment', elite: 'Most popular', vip: 'Any broker' };
const ORDER_STEPS = { trial: ['broker', 'mt5', 'bot'], elite: ['broker', 'mt5', 'pay', 'bot'], vip: ['mt5', 'pay', 'bot'], diamond: ['mt5', 'pay', 'bot'] };
const ORDER_LABEL = { broker: 'Broker account', mt5: 'MT5 account', pay: 'Payment', bot: 'Bot delivered' };
const ORDER_NOTE = { broker: 'Tell us your broker and the email you used there.', mt5: 'Tell us your MT5 account number.', pay: 'Pay with your KHQR code.' };
const AVATAR_DIR = SB_URL + '/storage/v1/object/public/avatars/';
const SOCIAL = {
  facebook: { name: 'Facebook', base: 'https://www.facebook.com/', host: /(^|\.)(facebook\.com|fb\.com)$/i },
  tiktok: { name: 'TikTok', base: 'https://www.tiktok.com/@', host: /(^|\.)tiktok\.com$/i },
  youtube: { name: 'YouTube', base: 'https://www.youtube.com/@', host: /(^|\.)(youtube\.com|youtu\.be)$/i },
  instagram: { name: 'Instagram', base: 'https://www.instagram.com/', host: /(^|\.)instagram\.com$/i },
};
/** a social link as the website keeps it: the person's name there or a link to their page; '' empty, null wrong */
function socialLink(kind, raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  const name = text.replace(/^@/, '');
  if (/^[\w.-]{1,64}$/.test(name) && !SOCIAL[kind].host.test(name)) return SOCIAL[kind].base + name;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text);
    if (SOCIAL[kind].host.test(url.hostname)) { url.protocol = 'https:'; return url.href; }
  } catch (e) { /* not an address */ }
  return null;
}
const acctStored = (k) => { const p = acct.profile || {}, m = (acct.user && acct.user.user_metadata) || {}; return p[k] || m[k] || ''; };
const acctPic = () => { const u = String(acctStored('avatar_url') || ''); return acct.user && u.startsWith(AVATAR_DIR + acct.user.id + '/') ? u : ''; };
const longDay = (v) => new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const shortWhen = (v) => new Date(v).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
/** the plan as the dashboard tells it (auth.js planState) */
function planNow() {
  const p = acct.profile || {}, plan = SITE_PLAN[p.plan] ? p.plan : null;
  if (!plan) return { plan: null, name: 'Not started', status: 'No plan', tone: 'neutral', until: '-', big: '--', sub: 'No plan', frac: 0, left: 0,
    note: 'Claim your free 7-day trial, or choose a plan. It takes a few minutes, right here, and your bot file is here at the end.' };
  const ends = p.plan_expires_at ? new Date(p.plan_expires_at) : null;
  const base = { plan, name: SITE_PLAN[plan], until: ends ? longDay(ends) : 'No end date' };
  if (!ends) return Object.assign(base, { status: 'Active', tone: 'good', big: 'ON', sub: 'Active', frac: 1, left: 0, note: 'Your plan is active.' });
  const left = Math.ceil((ends - Date.now()) / DAY_MS), what = plan === 'trial' ? 'free trial' : 'plan';
  if (left <= 0) return Object.assign(base, { status: 'Expired', tone: 'bad', big: '0', sub: 'Days left', frac: 0, left: 0,
    note: 'Your ' + what + ' ended on ' + longDay(ends) + '. ' + (plan === 'trial' ? 'Choose a plan' : 'Renew') + ' to keep the bot running.' });
  const soon = left <= 3;
  return Object.assign(base, { status: soon ? 'Ends soon' : 'Active', tone: soon ? 'warn' : 'good', big: String(left), sub: left === 1 ? 'Day left' : 'Days left', left,
    frac: Math.max(0.04, Math.min(1, left / (['vip', 'elite'].includes(plan) && left > 31 ? 365 : SITE_PLAN_DAYS[plan]))),
    note: soon ? 'Your ' + what + ' ends on ' + longDay(ends) + '. ' + (plan === 'trial' ? 'Choose a plan now to avoid a break.' : 'You can renew it once it has ended.')
      : 'Your ' + what + ' is valid until ' + longDay(ends) + '.' });
}
function acctAvatar(size) {
  const pic = acctPic(), name = String(acctStored('full_name') || acctStored('username') || 'R').trim();
  return '<span class="avatar dash-av" style="width:' + size + 'px;height:' + size + 'px">' + (pic ? '<img src="' + esc(pic) + '" alt="" width="' + size + '" height="' + size + '">'
    : '<span class="acct-initial" style="width:' + size + 'px;height:' + size + 'px">' + esc(name.charAt(0).toUpperCase() || 'R') + '</span>') + '</span>';
}
const dashKv = (label, value) => '<div class="dash-kv"><span class="t-small">' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
const dashLine = (label, value) => '<div class="dash-line"><span class="t-caption">' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
/** the seven steps to a running bot (the dashboard's Tasks, auth.js renderAwards): only what really happened */
function dashSteps() {
  const p = acct.profile || {}, u = acct.user || {}, c = acct.checkout || {}, b = acct.bot || {};
  const plan = SITE_PLAN[p.plan] ? p.plan : null, paid = SITE_PAID.includes(plan), delivered = !!(plan || c.licence);
  const missing = [!acctPic() && 'your photo', !acctStored('about') && 'a few words about you', !acctStored('country') && 'your location'].filter(Boolean);
  const join = (w) => (w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1]);
  const mt5 = p.bot_mt5_account || (c.licence && c.licence.mt5) || '';
  const order = c.order && ORDER_STEPS[c.order.plan] && c.order.stage !== 'done' ? c.order : null;
  const keys = order ? ORDER_STEPS[order.plan] : ORDER_STEPS.trial, checking = !!order && order.stage === 'review';
  const at = delivered ? keys.length : order ? keys.indexOf(checking ? order.review_from : order.stage) : -1;
  const subs = keys.map((k, i) => ({ key: k, state: i < at ? 'done' : i === at ? (checking ? 'check' : 'now') : 'todo' }));
  const connected = !!b.bot;
  const steps = [
    { key: 'account', title: 'Account created', done: true, did: 'You joined RZGS-PRO.' },
    { key: 'email', title: 'Email confirmed', done: !!(p.email_confirmed_at || u.email_confirmed_at), did: 'Your email address is confirmed.', todo: 'Open the link we sent to ' + (u.email || 'your email') + '.' },
    { key: 'profile', title: 'Profile complete', done: !missing.length, did: 'Your photo, your words and your location are in.', todo: 'Still to add: ' + join(missing) + '.' },
    { key: 'bot', title: paid ? 'Bot delivered' : 'Free bot delivered', done: delivered, did: 'You have your bot file.',
      todo: order ? (checking ? 'Our team is checking your details. The next step shows here when it is done.' : 'Pick up where you left off.') : 'A few short steps, right here in the app.' },
    { key: 'connected', title: 'Bot connected', done: connected, did: mt5 ? 'Your bot reports from MT5 account ' + mt5 + '.' : 'Your bot reports to this app.',
      todo: delivered ? 'Put the bot on a chart in MT5. It shows here as soon as it runs.' : 'Comes after your bot file is ready.' },
    { key: 'trade', title: 'First closed trade', done: !!b.traded, did: 'Your bot has closed a trade.',
      todo: connected ? 'Comes when your bot closes its first trade. Keep MT5 open and online.' : 'Comes after your bot is connected.' },
    { key: 'paid', title: 'Elite or VIP', done: paid, did: 'You are on a paid plan.', todo: 'Move up to Elite or VIP when you are ready.' },
  ];
  return { steps, subs, order, checking, delivered, mt5, done: steps.filter((s) => s.done).length };
}
function dashProfile(where) {
  const p = acct.profile || {}, u = acct.user || {}, st = planNow(), b = acct.bot || {}, known = b.ok === true;
  const name = String(acctStored('full_name') || acctStored('username') || 'RZGS-PRO member').trim();
  const handle = acctStored('username') ? '@' + acctStored('username') : (p.email || u.email || '');
  const ended = st.status === 'Expired';
  const about = acctStored('about'), joined = p.created_at || u.created_at, steps = dashSteps();
  const socials = acctStored('socials') || {}, tgName = acctStored('telegram_username');
  const links = (/^\w{1,32}$/.test(tgName) ? [['Telegram', 'https://t.me/' + tgName]] : [])
    .concat(Object.keys(SOCIAL).filter((k) => socials[k]).map((k) => [SOCIAL[k].name, socialLink(k, socials[k])])).filter(([, url]) => url);
  const n = (v) => (known ? String(v || 0) : '-');
  return '<section class="card dash-prof" data-key="d-prof">' +
    '<div class="dp-id">' + acctAvatar(64) + '<div class="dp-who"><p class="dp-name">' + esc(name) + '</p><p class="t-caption dp-handle">' + esc(handle) + '</p>' +
      chip(st.plan ? st.name + (ended ? ' ended' : '') : 'No plan', !st.plan || ended ? 'neutral' : st.plan === 'vip' ? 'vip' : 'accent', { size: 'xs' }) + '</div></div>' +
    '<dl class="dp-stats">' + [['Days left', String(st.left || 0)], ['TP hits', n(b.tp_today)], ['Baskets', n(b.baskets_today)], ['Cycles', n(b.cycles_today)]]
      .map(([l, v]) => '<div><dt>' + l + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl>' +
    '<p class="t-small dp-today">TP hits, baskets and cycles are today\'s.</p>' +
    '<div class="dp-acts">' + btn('Edit profile', { kind: 'ghost', act: 'page', arg: 'me', icon: 'user' }) +
      btn(st.plan ? 'See plans' : 'Get your bot', { kind: 'secondary', act: 'ac-store', arg: '#plans', icon: 'layers' }) + '</div>' +
    '<button type="button" class="dp-about' + (about ? '' : ' is-empty') + '" data-act="page" data-arg="me">' + esc(about || 'Tell about yourself') + '</button>' +
    '<ul class="dp-meta">' +
      '<li><button type="button" data-act="dash-tab" data-arg="tasks">' + ic('badge', 18, 1.8) + '<span>Your achievements</span><b>' + steps.done + ' of ' + steps.steps.length + '</b></button></li>' +
      '<li><button type="button" data-act="page" data-arg="me">' + ic('globe', 18, 1.8) + '<span>' + esc(acctStored('country') || 'Add your location') + '</span></button></li>' +
      '<li><span class="dp-li">' + ic('calendarDays', 18, 1.8) + '<span>' + esc(joined ? 'Member since ' + new Date(joined).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : 'Member') + '</span></span></li>' +
    '</ul>' +
    '<div class="dp-socials">' + links.map(([l, url]) => '<a class="dp-social" href="' + esc(url) + '" target="_blank" rel="noopener nofollow">' + esc(l) + '</a>').join('') +
      '<button type="button" class="dp-add" data-act="page" data-arg="me">' + ic('userPlus', 16, 2) + '<span>' + (links.length ? 'Edit links' : 'Add social links') + '</span></button></div>' +
    '</section>';
}
function dashBot(where, st) {
  const c = acct.checkout || {}, p = acct.profile || {}, lic = c.licence, b = acct.bot || {}, known = b.ok === true;
  const plan = st.plan, linkedHere = where === 'page' && !!app.token && !app.demo;
  const words = b.bot
    ? (b.online ? ['good', 'Online', 'Your bot is reporting' + (p.bot_mt5_account ? ' from MT5 account ' + p.bot_mt5_account : '') + '.']
      : ['bad', 'Offline', 'Last report: ' + (b.seen_at ? shortWhen(b.seen_at) : 'not known') + '. The bot only runs while MT5 is open and online.'])
    : !plan ? ['neutral', 'No bot yet', 'Ready to run your bot? Choose a plan and get your bot file right here.']
      : known ? ['warn', 'Waiting for your bot', 'Your bot has not reported yet. Add the file to MT5, type your passwords and turn on Algo Trading.']
        : ['neutral', 'Your bot', 'Checking your bot...'];
  const out = ['<section class="card pad dash-card" data-key="d-bot"><div class="dash-head"><h2 class="dash-h">My bot</h2>' + chip(words[1], words[0], { dot: true, pulse: words[0] === 'good' }) + '</div>',
    '<p class="t-caption">' + esc(words[2]) + '</p>'];
  if (lic) {
    const list = Array.isArray(lic.accounts) && lic.accounts.length ? lic.accounts : [{ mt5: lic.mt5, bot_password: lic.bot_password, main: true }];
    out.push('<div class="ac-keys mt12">' + secretRow('App Password', lic.app_password, 'd-app') +
      list.map((a, i) => secretRow('Bot Password · #' + a.mt5, a.bot_password, 'd-bot' + i)).join('') +
      '<p class="t-small">' + esc(PLAN_INFO[lic.plan] ? PLAN_INFO[lic.plan].name + ' plan' : 'Your plan') + ', until ' + esc(dateText(Date.parse(lic.expires_at))) +
        (list.length > 1 ? '. ' + list.length + ' MT5 accounts.' : ', on MT5 account ' + esc(lic.mt5) + '.') + '</p></div>');
    out.push('<div class="dash-row mt12">' + btn('Download the bot file', { kind: 'secondary', act: 'ac-file', icon: 'download' }) +
      btn(lic.plan === 'vip' ? 'Accounts' : 'Set-up guide', { kind: 'ghost', act: 'page', arg: lic.plan === 'vip' ? 'mybot' : 'guide', icon: lic.plan === 'vip' ? 'userPlus' : 'notebook' }) + '</div>');
  }
  // one solid button per screen (the dashboard's rule): the bot while the plan is healthy, otherwise the plan step
  const main = st.tone === 'good' ? 'primary' : 'ghost';
  if (linkedHere) out.push('<div class="mt12">' + btn('Open my bot', { kind: main, act: 'dash-open-bot', icon: 'bot', cls: 'wide' }) + '</div>');
  else if (lic) {
    out.push((where === 'acct' ? acMsg() : '') + '<div class="mt12">' + btn(acctUi.busy ? 'Linking...' : b.bot ? 'Open my bot here' : 'My bot is running: link the app',
      { kind: main, act: 'ac-link', icon: 'bot', cls: 'wide', busy: acctUi.busy }) + '</div>');
  } else if (!plan) out.push('<div class="mt12">' + btn('See plans', { kind: 'ghost', act: 'ac-store', arg: '#plans', cls: 'wide' }) + '</div>');
  out.push('</section>');
  return out.join('');
}
function dashOrder() {
  const order = acct.checkout && acct.checkout.order;
  if (!order || !ORDER_STEPS[order.plan]) return '';
  const waiting = order.stage === 'review', at = waiting ? order.review_from : order.stage, steps = ORDER_STEPS[order.plan], now = steps.indexOf(at);
  return '<section class="card pad dash-card dash-order" data-key="d-order"><h2 class="dash-h">Your order: ' + esc(SITE_PLAN[order.plan]) + '</h2>' +
    '<ol class="dash-steps">' + steps.map((k, i) => {
      const s = i < now ? 'done' : i === now ? 'now' : 'todo';
      return '<li data-state="' + s + '"' + (s === 'now' ? ' aria-current="step"' : '') + '><i aria-hidden="true">' + (s === 'done' ? ic('check', 14, 2.4) : i + 1) + '</i><span>' + esc(ORDER_LABEL[k]) + '</span>' +
        (s !== 'todo' ? '<small>' + (s === 'done' ? 'Done' : waiting ? 'Checking' : 'Now') + '</small>' : '') + '</li>';
    }).join('') + '</ol>' +
    '<p class="t-caption">' + esc(waiting ? (at === 'pay' ? 'Our team is confirming your payment. Your bot appears here as soon as it is done.' : 'Our team is checking your broker account. The next step appears here as soon as it is done.') : order.note || ORDER_NOTE[at] || '') + '</p>' +
    (waiting ? '' : '<div class="dash-row mt12">' + btn('Continue', { act: 'ac-store', arg: '?resume=1' }) + btn('Drop this order', { kind: 'ghost', act: 'dash-drop' }) + '</div>') + '</section>';
}
function dashNext(st) {
  const trialUsed = !!(acct.checkout && acct.checkout.trial_used), healthy = st.tone === 'good';
  let label = 'See plans', arg = '#plans';
  if (!st.plan) { label = trialUsed ? 'Choose a plan' : 'Claim your free trial'; arg = trialUsed ? '#plans' : '?checkout=trial'; }
  else if (st.plan === 'trial') label = 'Choose a plan';
  else if (st.status === 'Expired') { label = 'Renew plan'; arg = '?checkout=' + st.plan; }
  const also = (!st.plan && !trialUsed) || st.status === 'Expired';
  const note = !st.plan && trialUsed ? 'Choose a plan. It takes a few minutes, right here, and your bot file is here at the end.' : st.note;
  return '<section class="card pad dash-card" data-key="d-next"><h2 class="dash-h">Next step</h2><p class="t-caption">' + esc(note) + '</p>' +
    '<div class="dash-row mt12">' + btn(label, { kind: healthy ? 'ghost' : 'primary', act: 'ac-store', arg }) + (also ? btn('See plans', { kind: 'ghost', act: 'ac-store', arg: '#plans' }) : '') + '</div></section>';
}
function dashOverview(where) {
  const st = planNow(), p = acct.profile || {}, u = acct.user || {}, r = 44, c = 2 * Math.PI * r;
  const ring = '<div class="ring" role="img" aria-label="' + esc(st.plan ? st.name + ': ' + st.big + ' ' + st.sub.toLowerCase() : 'No plan yet') + '"><svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">' +
    '<circle cx="48" cy="48" r="' + r + '" fill="none" stroke-width="8" style="stroke:var(--surface2)"/>' +
    '<circle cx="48" cy="48" r="' + r + '" fill="none" stroke-width="8" stroke-linecap="round" style="stroke:' + (st.frac > 0 ? toneVar(st.tone) : 'transparent') + '" data-ring="' + st.frac.toFixed(4) + '" data-c="' + c.toFixed(2) + '" data-js="stroke-dasharray"/></svg>' +
    '<div class="ring-in"><span class="ring-big">' + esc(st.big) + '</span><span class="ring-sub">' + esc(st.sub) + '</span></div></div>';
  return [
    '<section class="card pad" data-key="d-core"><div class="ringrow">' + ring + '<div class="ringrow-main">' + chip(st.status, st.tone, { dot: true }) +
      dashKv('Plan', st.name) + dashKv('Valid until', st.until) + '</div></div></section>',
    dashOrder(),
    dashBot(where, st),
    dashNext(st),
    '<section class="card pad dash-card" data-key="d-info"><h2 class="dash-h">Account</h2><div class="dash-grid2">' +
      dashKv('Member since', (p.created_at || u.created_at) ? longDay(p.created_at || u.created_at) : '-') +
      dashKv('Email', (p.email_confirmed_at || u.email_confirmed_at) ? 'Confirmed' : 'Not confirmed') +
      dashKv('MT5 account', p.bot_mt5_account || acctStored('mt5_account') || 'Not set') +
      dashKv('Broker', p.bot_broker || acctStored('broker') || 'Not set') + '</div></section>',
  ].join('');
}
function dashPlan() {
  const st = planNow(), ended = st.status === 'Expired', pr = prices(), lic = acct.checkout && acct.checkout.licence;
  const info = PLAN_INFO[st.plan], healthy = st.tone === 'good';
  const price = st.plan === 'elite' ? '$' + pr.elite.month + ' / month' : st.plan === 'vip' ? '$' + pr.vip.month + ' / month' : st.plan === 'trial' ? '$0 / 7 days' : '';
  const paidRunning = !!st.plan && st.plan !== 'trial' && !ended;
  const accounts = lic && Array.isArray(lic.accounts) && lic.accounts.length ? lic.accounts.length : lic ? 1 : 0;
  const renew = !st.plan ? 'Choose a plan' : ended ? 'Renew your plan' : st.plan === 'trial' ? 'Upgrade your plan' : 'See plans and prices';
  return [
    '<section class="card pad dash-hero dash-hero--' + esc(st.plan && !ended ? st.plan : 'off') + '" data-key="d-hero">' +
      tile(info ? info.icon : 'layers', st.plan === 'vip' && !ended ? 'vip' : st.plan && !ended ? 'accent' : 'neutral', 56) +
      '<div class="dh-text"><p class="t-small dh-chip">' + esc(!st.plan ? 'Start here' : ended ? 'Ended' : PLAN_CHIP[st.plan] || st.status) + '</p>' +
      '<p class="dh-name">' + esc(st.plan ? st.name : 'No plan yet') + '</p>' +
      '<p class="t-caption">' + esc(!st.plan ? 'Start with 7 free days. No payment needed.' : ended ? 'Ended on ' + st.until : st.status + ' until ' + st.until) + '</p></div>' +
      (price && !ended ? '<p class="dh-price">' + esc(price) + '</p>' : '') + '</section>',
    '<section class="card pad dash-card" data-key="d-plan"><h2 class="dash-h">Your plan</h2>' + dashLine('Plan', st.name) + dashLine('Status', st.status) + dashLine('Valid until', st.until) +
      dashLine('MT5 accounts', lic && lic.plan === 'vip' ? accounts + ' of ' + (lic.max_accounts || 5) : '1') + '</section>',
    '<section class="card pad dash-card" data-key="d-renew"><h2 class="dash-h">Renew or upgrade</h2><p class="t-caption">' +
      esc(paidRunning ? 'Your ' + st.name + ' plan runs until ' + st.until + '. You can renew it or start another plan when it ends.' + (st.plan === 'elite' ? ' To move up now, choose VIP: it takes the place of Elite as soon as you pay.' : '')
        : 'Free, Elite and VIP all start right here, in a few short steps.') + '</p>' +
      '<div class="mt12">' + btn(renew, { kind: healthy ? 'ghost' : 'primary', act: 'ac-store', arg: st.plan === 'elite' && !ended ? '#vip' : '#plans', cls: 'wide' }) + '</div></section>',
    group([
      row({ icon: 'layers', label: 'Compare plans and prices', act: 'ac-store', arg: '#plans' }),
      row({ icon: 'fileText', label: 'How buying works', act: 'url', arg: 'how-to-buy' }),
      row({ icon: 'shield', label: 'License rules', act: 'url', arg: 'license' }),
      paidRunning ? row({ icon: 'xCircle', label: 'Cancel my plan', sub: 'Asks you twice first', act: 'ac-store', arg: '?cancel=1', danger: true }) : '',
    ], 'Good to know', 'd-know'),
  ].join('');
}
function dashTasks() {
  const t = dashSteps(), next = t.steps.find((s) => !s.done);
  return '<section class="card pad dash-card" data-key="d-tasks"><h2 class="dash-h">Your achievements</h2><p class="t-caption"><b>' + t.done + ' of ' + t.steps.length + '</b> reached. Each one is a step to a running bot.</p>' +
    '<ol class="jr">' + t.steps.map((s, i) => {
      const state = s.done ? 'done' : s === next ? 'now' : 'todo';
      let extra = '';
      if (!s.done && s.key === 'email') {
        extra = '<div class="ts-slot" id="dashTs" data-own></div>' + (ui.resendMsg ? '<p class="err' + (ui.resendMsg.ok ? ' ok' : '') + '" role="alert">' + esc(ui.resendMsg.text) + '</p>' : '') +
          '<div class="jr-act">' + btn(ui.resendBusy ? 'Sending...' : 'Send the email again', { kind: 'secondary', size: 'sm', act: 'dash-resend', busy: ui.resendBusy }) + '</div>';
      }
      if (!s.done && s.key === 'profile') extra = '<div class="jr-act">' + btn('Edit profile', { kind: 'secondary', size: 'sm', act: 'page', arg: 'me' }) + '</div>';
      if (!s.done && s.key === 'bot') {
        const trialUsed = !!(acct.checkout && acct.checkout.trial_used);
        extra = '<ol class="jr-subs">' + t.subs.map((x) => '<li data-state="' + x.state + '"><span>' + esc({ broker: 'Account opened with a partner broker', mt5: 'MT5 login number sent', pay: 'Payment received', bot: 'Bot file ready' }[x.key]) + '</span>' +
          (x.state !== 'todo' ? '<small>' + (x.state === 'done' ? 'Done' : x.state === 'check' ? 'Checking' : 'Now') + '</small>' : '') + '</li>').join('') + '</ol>' +
          (t.checking ? '' : '<div class="jr-act">' + btn(t.order ? 'Continue' : trialUsed ? 'See plans' : 'Claim your free bot', { kind: 'secondary', size: 'sm', act: 'ac-store', arg: t.order ? '?resume=1' : trialUsed ? '#plans' : '?checkout=trial' }) + '</div>');
      }
      if (!s.done && s.key === 'connected' && t.delivered) {
        extra = '<details class="jr-how" open><summary>On your computer</summary><ol><li>File, Open Data Folder, MQL5, Experts. Put the bot file there, then restart MT5.</li>' +
          '<li>Tools, Options, Expert Advisors: tick "Allow WebRequest for listed URL" and add <code>' + esc(BOT_SERVER) + '</code></li>' +
          '<li>Open an XAUUSD chart' + (t.mt5 ? ' on account ' + esc(t.mt5) : '') + ' and drag the bot onto it.</li><li>In the Inputs tab, type your Bot Password and App Password.</li><li>Turn on Algo Trading.</li></ol></details>' +
          '<details class="jr-how"><summary>On a VPS (MT5 virtual hosting)</summary><ol><li>Do the steps above first, so the bot runs on your chart.</li><li>In the Navigator, right-click your account, Register a Virtual Server, and choose a server.</li>' +
          '<li>When it is ready, right-click it, Synchronize Experts, Indicators. The bot then runs there, even with your computer off.</li></ol></details>' +
          '<div class="jr-act">' + btn('Your bot file and passwords', { kind: 'secondary', size: 'sm', act: 'page', arg: 'mybot' }) + '</div>';
      }
      if (!s.done && s.key === 'paid') extra = '<div class="jr-act">' + btn('See plans', { kind: 'secondary', size: 'sm', act: 'ac-store', arg: '#plans' }) + '</div>';
      return '<li class="jr-step" data-state="' + state + '"' + (state === 'now' ? ' aria-current="step"' : '') + '><span class="jr-mark" aria-hidden="true">' + (s.done ? ic('check', 16, 2.4) : i + 1) + '</span>' +
        '<div class="jr-body"><p class="jr-head"><span class="sr">Step ' + (i + 1) + ': </span><b>' + esc(s.title) + '</b><small>' + (state === 'done' ? 'Done' : state === 'now' ? 'Your next step' : 'Later') + '</small></p>' +
        '<p class="t-caption">' + esc(s.done ? s.did : s.todo) + '</p>' + extra + '</div></li>';
    }).join('') + '</ol></section>';
}
function dashLog() {
  const p = acct.profile || {}, u = acct.user || {}, st = planNow();
  const events = [
    [p.created_at || u.created_at, 'account', 'Account created'],
    [p.accepted_terms_at, 'account', 'Terms and conditions accepted'],
    [p.email_confirmed_at || u.email_confirmed_at, 'account', 'Email address confirmed'],
    [p.last_sign_in_at || u.last_sign_in_at, 'security', 'Signed in'],
    [st.plan && p.plan_expires_at, 'plan', st.plan && st.name + ' plan ' + (new Date(p.plan_expires_at) > new Date() ? 'ends' : 'ended')],
  ].filter(([when]) => when).sort((a, b) => new Date(b[0]) - new Date(a[0]));
  return '<section class="card pad dash-card" data-key="d-log"><h2 class="dash-h">Account activity</h2>' +
    (events.length ? '<ul class="dash-log">' + events.map(([when, kind, text]) => '<li><time datetime="' + esc(new Date(when).toISOString()) + '">' + esc(shortWhen(when)) + '</time>' +
      '<span>' + esc(text) + '</span><i class="dash-k" data-kind="' + kind + '">' + kind + '</i></li>').join('') + '</ul>' : '<p class="t-caption">Nothing to show yet.</p>') + '</section>';
}
/** the whole page: in the account screen (where = 'acct', no bot linked here) or as a page of the app ('page') */
function dashHtml(where) {
  if (!acct.user) {
    if (siteSession() && (acct.busy || !acct.at)) { acctLoad(); return skeleton(4, true, 'd-wait') + skeleton(3, false, 'd-wait2'); }
    return empty('user', 'Log in to your account', 'Your profile, plan, payments and bot files, here in the app.') + btn('Log in', { act: 'ac-open', cls: 'wide', key: 'd-login' });
  }
  dashWatch();
  const tab = ui.dashTab || 'home';
  const top = where === 'acct' ? '<div class="ac-top dash-top" data-key="d-top"><span class="dash-brand"><img class="ac-logo" src="assets/logo-192.png" alt="" width="36" height="36"><b>My account</b></span>' +
    '<button type="button" class="dash-more" data-act="dash-menu" aria-label="More">' + ic('ellipsis', 22, 2) + '</button></div>' : '';
  return top + dashProfile(where) +
    '<div class="dash-seg" data-key="d-seg">' + seg('dash', [{ key: 'home', label: 'Overview' }, { key: 'plan', label: 'Plan' }, { key: 'tasks', label: 'Tasks' }, { key: 'log', label: 'Activity' }], tab, true) + '</div>' +
    (tab === 'plan' ? dashPlan() : tab === 'tasks' ? dashTasks() : tab === 'log' ? dashLog() : dashOverview(where));
}
function pgDash() { return { title: 'My account', body: dashHtml('page') }; }
// while it is on screen: the plan, the order and the bot are asked again every 20 seconds (as the dashboard did)
let dashTimer = 0;
const dashOn = () => (!$('acct').hidden && acctUi.view === 'home') || !!(page && page.id === 'dash');
function dashWatch() {
  if (dashTimer) return;
  dashTimer = setInterval(() => {
    if (!dashOn()) { clearInterval(dashTimer); dashTimer = 0; return; }
    if (!document.hidden) acctLoad(true);
  }, 20000);
}
function dashRedraw() {
  if (!$('acct').hidden && acctUi.view === 'home') drawAcct(false);
  if (page) renderPage(false);
}
function dashMenu() {
  openSheet('dashmenu', () => ({ title: 'More', html: '<div class="card group">' +
    row({ icon: 'key', label: 'Log in with MT5 instead', sub: 'Your MT5 number and App Password', act: 'dm', arg: 'mt5' }) +
    row({ icon: 'play', label: 'Try the demo', sub: 'The app with made-up figures', act: 'dm', arg: 'demo' }) +
    row({ icon: 'settings', label: 'Manage account', sub: 'Sessions, usage and the affiliate program, on the website', act: 'dm', arg: 'manage' }) +
    row({ icon: 'home', label: 'Website', sub: 'rzgspro.com', act: 'dm', arg: 'site' }) +
    row({ icon: 'logout', label: 'Log out', act: 'dm', arg: 'logout', danger: true, chevron: false }) + '</div>' }));
}
async function dashResend() {
  const email = acct.user && acct.user.email;
  if (!email || ui.resendBusy) return;
  ui.resendBusy = true; ui.resendMsg = null; dashRedraw();
  try {
    const db = await sb();
    const captcha = await captchaToken($('dashTs'));
    const { error } = await db.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + location.pathname.replace(/\/[^/]*$/, '/') + 'app', ...(captcha ? { captchaToken: captcha } : {}) } });
    ui.resendMsg = error ? { text: authWords(error), ok: false } : { text: 'Sent. Open the link in the email to confirm it.', ok: true };
  } catch (e) { ui.resendMsg = { text: authWords(e), ok: false }; }
  ui.resendBusy = false; dashRedraw();
}
/** "#account", "#account-plan" ...: the dashboard's old addresses and the app's own links (from dashboard.html) */
function routeHash() {
  const h = location.hash;
  const m = /^#account(?:-(plan|tasks|activity|profile))?$/.exec(h), shop = /^#(plans|vip)$/.exec(h);
  if (!m && !shop) return false;
  history.replaceState(null, '', location.pathname + location.search);
  if (!acctIn()) { showAcct('choose'); openAuth('login'); return true; }
  if (m) ui.dashTab = { plan: 'plan', tasks: 'tasks', activity: 'log' }[m[1]] || 'home';
  const open = () => {
    if (m && m[1] === 'profile') openPage('me');
    else if (shop) openStore('#' + shop[1]);
  };
  if (!$('main').hidden) { if (m) openPage('dash'); open(); }
  else if (!$('acct').hidden && acctUi.view === 'home') { drawAcct(false); open(); }
  else acctStart().then(() => { if (!$('main').hidden && m) openPage('dash'); open(); });
  return true;
}

/* ---------------------------------------------------------------- the first tour of the app */
const TOUR = [
  { sel: '#tab-home .avatar-btn', title: 'Your accounts', text: 'Tap here to switch between your MT5 accounts or add one.' },
  { sel: '#navIn [data-arg="home"]', title: 'Home', text: 'Your balance, the bot and the gold session now.' },
  { sel: '#navIn [data-arg="chart"]', title: 'Chart', text: 'Live gold with the bot\'s trades and levels.' },
  { sel: '#navIn [data-arg="trade"]', title: 'Trade', text: 'Equity and every open trade. Close one, a side or all.' },
  { sel: '#navIn [data-arg="history"]', title: 'History', text: 'Closed trades by day, and your P/L report.' },
  { sel: '#navIn [data-arg="settings"]', title: 'Settings', text: 'The bot\'s strategy and shields, your profile, plan and passwords.' },
];
let tourAt = -1;
function startTour() {
  if (!$('main') || $('main').hidden) return;
  if (page) closePage();
  if (tab !== 'home') showTab('home');
  tourAt = 0;
  let el = $('tour');
  if (!el) {
    el = document.createElement('div');
    el.id = 'tour';
    el.className = 'tour';
    el.innerHTML = '<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tourT"><p class="tour-n"></p><h2 class="tour-t" id="tourT"></h2><p class="tour-x"></p>' +
      '<div class="btns"><button type="button" class="btn ghost" data-tour="skip"><span>Skip</span></button><button type="button" class="btn primary" data-tour="next"><span>Next</span></button></div></div>';
    document.body.append(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tour]');
      if (!b) return;
      if (b.dataset.tour === 'skip') endTour(); else { tourAt++; if (tourAt >= TOUR.length) endTour(); else placeTour(); }
    });
    addEventListener('resize', () => { if (tourAt >= 0) placeTour(); });
  }
  el.hidden = false;
  placeTour();
}
function placeTour() {
  const el = $('tour'), step = TOUR[tourAt], target = document.querySelector(step.sel);
  if (!target) { tourAt++; if (tourAt >= TOUR.length) endTour(); else placeTour(); return; }
  const r = target.getBoundingClientRect(), pad = 6, hole = el.querySelector('.tour-hole'), card = el.querySelector('.tour-card');
  Object.assign(hole.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
  el.querySelector('.tour-n').textContent = (tourAt + 1) + ' of ' + TOUR.length;
  el.querySelector('.tour-t').textContent = step.title;
  el.querySelector('.tour-x').textContent = step.text;
  el.querySelector('[data-tour="next"] span').textContent = tourAt === TOUR.length - 1 ? 'Done' : 'Next';
  const below = r.top < innerHeight / 2;
  card.style.top = below ? Math.min(innerHeight - 200, r.bottom + 16) + 'px' : '';
  card.style.bottom = below ? '' : (innerHeight - r.top + 16) + 'px';
  card.querySelector('[data-tour="next"]').focus({ preventScroll: true });
}
function endTour() {
  tourAt = -1;
  store.set('rz_tour_done', '1');
  if ($('tour')) $('tour').hidden = true;
}

$('welNext').addEventListener('click', () => (welAt >= welN - 1 ? welcomeDone() : welcomeGo(1)));
$('welSkip').addEventListener('click', welcomeDone);
$('lnOther').addEventListener('click', () => { $('login').hidden = true; adding = false; showAcct('choose'); });

/* ================================================================ start */
buildFrame();
$('lnSite').setAttribute('href', siteIn ? '#account' : siteBack);
$('lnSiteText').textContent = siteIn ? 'My account' : 'Home';
$('lnEye').innerHTML = ic('eye', 20, 1.8);
$('lnSiteIcon').innerHTML = ic(siteIn ? 'dashboard' : 'home', 16, 2);
$('pageBack').innerHTML = ic('arrowLeft', 26, 2);
applyTheme(false);
if (tg) { try { tg.ready(); tg.expand(); } catch (e) {} }
// Where the app opens (the owner, 15 Dec 2026): a bot already linked on this phone goes straight in; someone logged in
// on the website (or arriving from its email link) gets their bot linked by itself; someone who used the app before
// gets its log in; anyone new gets the logo, the welcome and then logging in or signing up.
const fromEmailLink = /access_token=|type=(signup|recovery|magiclink|email_change)/.test(location.hash);
addEventListener('hashchange', routeHash);
if (/^#(account(-\w+)?|plans|vip)$/.test(location.hash) && (app.token || store.get(AUTH_KEY))) {
  if (app.token) enter();
  routeHash();
}
else if (/^#(account(-\w+)?|plans|vip)$/.test(location.hash)) {      // not logged in: the start, without the address part
  history.replaceState(null, '', location.pathname + location.search);
  showAcct('choose'); openAuth('login');                         // they came for their account: log in
}
else if (app.token) enter();
else if (store.get(AUTH_KEY) || fromEmailLink) acctStart();
else if (waitingCode()) { showAcct('choose'); openAuth('signup'); }   // a sign-up waiting for its email code (the page opens on it)
else if (store.get('rz_accounts') || store.get('rz_account')) showLogin('');
else if (!store.get('rz_intro_seen')) showIntro();
else showAcct('choose');
})();
