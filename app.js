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

// The way back to the website (the owner, 3 Nov 2026): the dashboard for someone logged in on the website, the home
// page for anyone else, who would only meet the log in page there.
const siteIn = !!store.get('sb-zaziizzsbytkdlatoutv-auth-token');
const siteBack = siteIn ? 'dashboard' : './';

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
  zap: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
  hexagon: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16"/>',
  gridView: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  rowView: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  gift: '<path d="M12 7v14"/><path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"/><rect x="3" y="7" width="18" height="4" rx="1"/>',
  calendarCheck: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="m9 15 2 2 4-4"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  menu: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
  crosshair: '<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/>',
};


/** a line icon (Lucide, as in the phone app) */
function ic(name, size = 22, sw = 1.75, cls = '') {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

/* ================================================================ this phone's own choices (kept here, never sent) */
// The keys of the web app before (rz_chart, rz_hist, rz_range, rz_logtab, rz_show, rzgs_app_theme) are kept, so nobody
// loses a choice. Light or dark: as chosen, or as the phone (or Telegram) is set.
const prefs = (() => {
  const p = {
    theme: ['light', 'dark'].includes(store.get('rzgs_app_theme')) ? store.get('rzgs_app_theme') : 'system',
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
    logTab: ['all', 'tp', 'basket', 'risk'].includes(store.get('rz_logtab')) ? store.get('rz_logtab') : 'all',
    toolsView: store.get('rz_tools') === 'grid' ? 'grid' : 'row',
  };
  try { Object.assign(p.logShow, JSON.parse(store.get('rz_show') || '{}')); } catch (e) {}
  try { Object.assign(p.chartColors, JSON.parse(store.get('rz_chart_colors') || '{}')); } catch (e) {}
  return p;
})();
function setPref(k, v) {
  prefs[k] = v;
  if (k === 'theme') store.set('rzgs_app_theme', v === 'system' ? null : v);
  else if (k === 'chartType') store.set('rz_chart', v);
  else if (k === 'chartTf') store.set('rz_tf', v);
  else if (k === 'chartHist') store.set('rz_hist', v ? null : 'off');
  else if (k === 'chartPositions') store.set('rz_c_pos', v ? 'on' : 'off');
  else if (k === 'chartBasket') store.set('rz_c_basket', v ? 'on' : 'off');
  else if (k === 'chartGrid') store.set('rz_c_grid', v ? 'on' : 'off');
  else if (k === 'chartColors') store.set('rz_chart_colors', JSON.stringify(v));
  else if (k === 'logShow') store.set('rz_show', JSON.stringify(v));
  else if (k === 'range') store.set('rz_range', v);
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
  dark: { bg: '#0e1730', grid: 'rgba(255,255,255,0.05)', text: '#8090b2', ink: '#eaf0fc', up: '#3ccb8f', down: '#ff6b78', cross: '#5d6b8c', accent: '#4da3ff', muted: '#a9b6d0',
          buy: '#5aa9ff', sell: '#ff9d5c', warn: '#f2a33a', subtle: '#8090b2', good: '#3ccb8f', bad: '#ff6b78' },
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
  const bars = demoBars(4121.35);
  const now = Math.floor(Date.now() / 1000), day0 = Math.floor(now / DAY) * DAY, wd = (new Date(day0 * 1000).getUTCDay() + 6) % 7, bid = 4121.35;
  const byWeekday = [8.2, 12.5, 6.4, -3.1, 15.4, 0, 0];                 // Monday .. Sunday; gold is closed at the weekend
  const d14 = Array.from({ length: 14 }, (v, k) => rnd(byWeekday[(((wd - (13 - k)) % 7) + 7) % 7] * (k < 7 ? 0.9 : 1.1), 2));
  const thisWeek = rnd(d14.slice(13 - wd).reduce((a, v) => a + v, 0), 2);
  const wk = [21.4, 38.9, 12.6, -8.3, 44.2, 51.7, 29.8, 46.3, 33.1, 57.6, 41.2, thisWeek];
  const state = withDefaults({
    status: 'RUNNING', tone: 'good', paused: false, finish: false, cooldown: 0, cooldownSec: 20, risk: 0,
    balance: 1842.56, equity: 1825.56, dayProfit: d14[13], floating: -17, drawdown: 0.92, trades: 14, cycles: 6, tpHits: 9, baskets: 2, maxDD: 2.41,
    mode: 'smart', cMode: 'smart', smart: false, sSteps: 0, sMax: 3, level: 2, maxLevels: 15, nextLot: 0.02, nextUp: 4125.4, nextDn: 4117.3,
    bid, ask: rnd(bid + 0.32), basketTarget: 0.1, bars, barTf: 'M1', license: '23 days left', licTone: 'good',
    positions: [
      { side: 'buy', tag: 'L1', lot: 0.01, open: 4126.4, profit: 0, tp: 4127.4, bar: 34 },
      { side: 'buy', tag: 'L2', lot: 0.02, open: 4123.9, profit: 0, tp: null, bar: 48 },
      { side: 'sell', tag: 'L1', lot: 0.01, open: 4120.1, profit: 0, tp: 4119.1, bar: 55 },
    ],
    days: d14.slice(7), rep: { d14, wk, wk0: day0 - wd * DAY - (wk.length - 1) * 7 * DAY, day0 },
    hist: demoHist(bars),
    sgrid: { ses: 1, asia: 1500, london: 2000, ny: 2500, now: 2000 }, dig: 2,
    cfg: { tpPts: 1000, gridPts: 2000, pt: 0.001, basket: 0.1, cooldown: 20, maxLevels: 15,
           lots: [0.01, 0.01, 0.02, 0.02, 0.03, 0.04, 0.05, 0.07, 0.09, 0.12, 0.16, 0.21, 0.28, 0.37, 0.49],
           highStart: 0.01, highMult: 1.5, asym: true, reset: true, maxLots: 1.2, eqStop: 30, target: 20, pv: 100, tpMode: 'points',
           setApp: true, basketApp: true, basketMax: 1, tpApp: true, tpUsd: 1, tpMax: 5,
           vip: true, vipSec: 5, vipGrid: 1500, vipProfit: 0.1, vipLots: [0.01, 0.02, 0.03, 0.05, 0.08, 0.13, 0.21] },
  });
  demoPrice(state);
  const t = Date.now();
  const events = [
    { t: t - 40e3, kind: 'tp', text: 'TP hit SELL L1 0.01 +1.00$' },
    { t: t - 6 * 60e3, kind: 'tp', text: 'TP hit BUY L1 0.01 +1.00$' },
    { t: t - 19 * 60e3, kind: 'basket', text: 'Basket closed BUY 3 trades +0.42$' },
    { t: t - 47 * 60e3, kind: 'cmd', text: 'Mode set to Smart (from the app)' },
    { t: t - 2.2 * 3600e3, kind: 'risk', text: 'Spread 48 points is over the max. No new pairs until it drops.' },
    { t: t - 3.1 * 3600e3, kind: 'tp', text: 'TP hit BUY L2 0.02 +2.00$' },
    { t: t - 5.4 * 3600e3, kind: 'basket', text: 'Basket closed SELL 2 trades +0.18$' },
    { t: t - 26 * 3600e3, kind: 'tp', text: 'TP hit SELL L1 0.01 +1.00$' },
  ];
  return { state, events };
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
    case 'closebuy': case 'closesell': case 'closeall': {
      const keep = s.positions.filter((p) => (cmd === 'closebuy' ? p.side !== 'buy' : cmd === 'closesell' ? p.side !== 'sell' : false));
      Object.assign(s, { positions: keep });
      if (cmd === 'closeall') Object.assign(s, { paused: true, status: 'PAUSED', tone: 'hold' });
      demoPrice(s);
      return s;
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
      const [k, v] = String(arg).split('=');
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
  const inApp = !$('main').hidden, root = !inApp || isRoot();
  if (!root && !trapped) { history.pushState({ rz: 1 }, ''); trapped = true; }
  else if (root && trapped) { trapped = false; ignorePop = true; history.back(); }
  if (tg && tg.BackButton && tgAtLeast('6.1')) { try { if (root) tg.BackButton.hide(); else tg.BackButton.show(); } catch (e) {} }
}
function stepBack() {
  if (sheet) closeSheet('dismiss');
  else if (page) closePage();
  else if (tab !== 'home') showTab('home');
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
  const w = window.open(abs, '_blank', 'noopener');
  if (!w) location.href = abs;
}


/* ================================================================ the five menu screens */
const TABS = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'chart', label: 'Chart', icon: 'candles' },
  { key: 'bot', label: 'Bot', icon: 'bot' },
  { key: 'history', label: 'History', icon: 'history' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
];
const SESSIONS = ['Asia', 'London', 'New York'];
let tab = 'home', page = null;
const ui = { slide: 0, planOpen: false, planPick: 'all', filter: 'all', openPos: null, barPick: null, journalQ: '', faq: null, modePick: null, lastBid: 0, bidDir: 0, playN: {}, eyes: {}, pwMsg: null, signingOut: false };
const licTone = (s) => (s.licTone === 'bad' ? 'bad' : s.licTone === 'warn' ? 'warn' : 'good');

/* ---------------------------------------------------------------- Balance: the account, the bot, every open trade */
// (the owner, 9 Dec 2026: "in balance there is balance and equity and also the position it holding"), like MT5's Trade
// screen. Until the first figures come the cards are empty frames with a scan line; then they fill in and the balance
// counts up. A trade's details open smoothly and the rows below slide down to make room.
const posKey = (p, i) => String(p.id != null ? p.id : p.side + p.tag + i);
function posRow(p, key, d, s) {
  const open = ui.openPos === key, note = positionNote(p, s.cfg, d), now = s.bid ? (p.side === 'sell' && s.ask ? s.ask : s.bid) : 0;
  const pl = p.profit >= -0.004 ? 'tone-good' : 'tone-bad';
  const det = (l, v, cls) => '<div class="detail"><span>' + esc(l) + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(v) + '</b></div>';
  return '<div class="pos-wrap' + (open ? ' open' : '') + '" data-key="' + esc(key) + '">' +
    '<button type="button" class="pos" data-act="pos" data-arg="' + esc(key) + '" aria-expanded="' + open + '" aria-label="' + esc(p.side + ' ' + p.tag + ' ' + lots(p.lot) + ' lot, ' + signedUsd(p.profit)) + '">' +
      '<span class="pos-main"><span class="pos-top"><b class="pos-side ' + esc(p.side) + '">' + esc(String(p.side).toUpperCase()) + ' ' + lots(p.lot) + '</b>' + chip(String(p.tag), 'neutral', { size: 'xs' }) + '</span>' +
      '<span class="t-mono pos-px">' + price(p.open, d) + ' → ' + (now ? price(now, d) : '—') + '</span>' +
      '<span class="t-small' + (note.good ? ' tone-good' : '') + '">' + esc(note.text) + '</span></span>' +
      '<span class="pos-end"><b class="pos-pl ' + pl + '">' + signedUsd(p.profit) + '</b>' + ic('chevDown', 18, 2, 'pos-chev') + '</span></button>' +
    '<div class="pos-more" aria-hidden="' + !open + '"><div><div class="details">' +
      det('Ticket', p.id != null ? '#' + p.id : '—') + det('Type', (p.side === 'buy' ? 'Buy' : 'Sell') + ' · ' + p.tag) + det('Volume', lots(p.lot) + ' lot') +
      det('Open price', price(p.open, d)) + det('Price now', now ? price(now, d) : '—') +
      det('Take profit', p.tp ? price(p.tp, d) : typeof p.vip === 'number' ? 'VIP countdown' : 'With the basket') + det('Profit', signedUsd(p.profit), pl) +
    '</div></div></div></div>';
}
function basketSide(name, side, b, target) {
  const frac = b.count >= 2 && target > 0 ? Math.max(0, Math.min(1, b.profit / target)) : 0;
  return '<div class="bk"><span class="bk-name" style="color:var(--' + side + ')">' + name + '</span>' +
    '<b class="pos-pl ' + (b.profit >= -0.004 ? 'tone-good' : 'tone-bad') + '">' + signedUsd(b.profit) + '</b>' +
    '<span class="t-small">' + b.count + (b.count === 1 ? ' trade' : ' trades') + ' · ' + lots(b.lots) + ' lots</span>' +
    '<div class="track" role="img" aria-label="' + (b.count >= 2 ? Math.round(frac * 100) + '% of the basket target' : 'No basket') + '">' +
    '<div class="fill" style="background:var(--' + side + ');--f:' + Math.max(0.001, frac).toFixed(3) + '"></div></div></div>';
}
function scrBalance() {
  const S = app.S, s = view(), st = statusView(), d = s.dig != null ? s.dig : 2;
  const head = titleBar('Balance', '#' + (app.account || '—') + (app.symbol ? ' · ' + app.symbol : ''));
  if (!S && !app.polled && !app.demo) return { head, body: skeleton(2, true, 'sk-account') + skeleton(4, false, 'sk-positions') };
  const out = [];
  out.push('<div class="card pad" data-key="account"><p class="t-label">Balance</p>' +
    (S ? '<p class="t-display bal" data-count="' + s.balance + '" data-fmt="usd" aria-label="' + esc(usd(s.balance)) + '">' + esc(usd(s.balance)) + '</p>' : '<p class="t-display bal">—</p>') +
    '<div class="stats mt">' + stat('Equity', usd(s.equity)) + stat('Floating P/L', signedUsd(s.floating), { tone: s.floating >= -0.004 ? 'good' : 'bad' }) +
      stat('Today', signedUsd(s.dayProfit), { tone: s.dayProfit >= -0.004 ? 'good' : 'bad', align: 'right' }) + '</div>' +
    '<div class="divider"></div>' +
    '<div class="botrow"><i class="dot10" style="background:' + toneVar(st.tone) + '"></i>' +
      '<div class="botrow-main"><p class="t-headline">' + esc(st.status) + '</p><p class="t-caption">' + esc(st.meta || st.next) + '</p></div>' +
      '<button type="button" class="pillbtn' + (s.paused ? ' on' : '') + '" data-act="cmd" data-arg="' + (s.paused ? 'activate' : 'pause') + '"' + (S ? '' : ' disabled') +
        ' aria-label="' + (s.paused ? 'Activate the bot' : 'Pause the bot') + '">' + ic(s.paused ? 'play' : 'pause', 16, 2.2) + '<span>' + (s.paused ? 'Activate' : 'Pause') + '</span></button>' +
    '</div></div>');
  const n = s.positions.length, list = s.positions.filter((p) => ui.filter === 'all' || p.side === ui.filter);
  out.push('<div class="stack" data-key="positions">' + secHead('Positions' + (n ? ' (' + n + ')' : '')) +
    (n ? seg('posFilter', [{ key: 'all', label: 'All' }, { key: 'buy', label: 'Buy ' + s.buy.count }, { key: 'sell', label: 'Sell ' + s.sell.count }], ui.filter, true) : '') +
    '<div class="card">' + (list.length ? list.map((p, i) => posRow(p, posKey(p, i), d, s)).join('')
      : empty('inbox', n ? 'No ' + ui.filter + ' trades' : 'No open positions', n ? '' : 'The bot opens a pair when a cycle starts. ' + (st.next && st.next !== '-' ? 'Next: ' + st.next + '.' : ''))) +
    '</div></div>');
  if (n) {
    out.push('<div class="stack" data-key="baskets">' + secHead('Baskets') + '<div class="card pad"><div class="baskets">' +
      basketSide('Buy side', 'buy', s.buy, s.basketTarget) + '<i class="vline"></i>' + basketSide('Sell side', 'sell', s.sell, s.basketTarget) + '</div>' +
      '<p class="t-small mt12">A side with 2 or more trades closes together when its total reaches ' + signedUsd(s.basketTarget) + '.</p>' +
      (!st.flat ? '<p class="t-small strong">Next entry: ' + esc(st.next) + '</p>' : '') + '</div></div>');
  }
  out.push(group([
    row({ icon: 'xCircle', danger: true, label: 'Close all buy trades', sub: s.buy.count + ' trades · ' + signedUsd(s.buy.profit), act: 'close', arg: 'closebuy', disabled: !app.online || !s.buy.count }),
    row({ icon: 'xCircle', danger: true, label: 'Close all sell trades', sub: s.sell.count + ' trades · ' + signedUsd(s.sell.profit), act: 'close', arg: 'closesell', disabled: !app.online || !s.sell.count }),
    row({ icon: 'layers', danger: true, label: 'Close all and pause', sub: 'Every trade closes and the bot stops opening new ones', act: 'close', arg: 'closeall', disabled: !app.online || !n }),
  ], 'Close trades', 'close'));
  if (app.demo) out.push('<p class="t-small center" data-key="demo">Demo figures. Nothing here is a real account.</p>');
  return { head, body: out.join('') };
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
    tool('pref', 'chartHist', ic('history', 21, 1.9), 'Closed trades on the chart', !!prefs.chartHist) + '</div>';
  const ready = !!S && Array.isArray(s.bars) && s.bars.length >= 2 && !ch.failed;
  const area = '<div class="ct-area' + (ui.pointer ? ' pointing' : '') + '" data-key="area" style="--cbg:' + pal.bg + ';--ctext:' + pal.ink + ';--cmuted:' + pal.muted + '">' +
    '<div class="chart-host" id="chartHost" data-key="host" data-own role="img" aria-label="Gold price chart with your trades"></div>' +
    '<div class="chart-legend" id="chartLegend" data-key="legend" data-own aria-hidden="true"></div>' +
    (ready ? '<button type="button" class="chart-now" data-key="now" data-act="chart-now" aria-label="Go to the price now">' + ic('chevsRight', 18, 2) + '</button>'
           : '<div class="chart-empty" data-key="empty">' + ic('candles', 28, 1.6) + '<p>' + (ch.failed ? 'The chart could not load. Check your internet and open this screen again.'
             : S ? 'The chart appears when your bot sends its price.' : 'Waiting for your bot.') + '</p></div>') + '</div>';
  const n = s.positions.length;
  const strip = '<div class="ct-strip" data-key="strip">' +
    (prefs.chartBasket ? basketMini('Buy basket', 'buy', s.buy, s.basketTarget) + basketMini('Sell basket', 'sell', s.sell, s.basketTarget)
      : '<p class="t-small ct-hint">' + (n ? n + ' open ' + (n === 1 ? 'trade' : 'trades') + ' · ' + signedUsd(s.floating) : 'No open trades') + '</p>') +
    '<button type="button" class="ct-gear" data-act="chart-settings" aria-label="Chart settings">' + ic('settings', 22, 1.8) + '</button></div>';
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
const SCROLL_ON = { vertTouchDrag: false, mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true };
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
  let down = null, hold = 0, lastAim = null;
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
  host.addEventListener('pointerdown', (e) => {
    if (!ch.api) return;
    const d = down = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), moved: false, held: false };
    clearTimeout(hold);
    if (ui.pointer) { if (e.pointerType !== 'mouse') aim(e.clientX, e.clientY); return; }
    if (e.pointerType === 'mouse') return;
    hold = setTimeout(() => {                            // a finger held still: the pointer comes on, right there
      if (down !== d || d.moved || ui.pointer) return;
      d.held = true; ui.pointer = true; renderAll(); aim(d.x, d.y);
    }, 450);
  });
  host.addEventListener('pointermove', (e) => {
    const mine = !!down && down.id === e.pointerId;
    if (mine && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down.moved = true; if (!ui.pointer) clearTimeout(hold); }
    if (ui.pointer && (e.pointerType === 'mouse' || mine)) aim(e.clientX, e.clientY);
  });
  const release = (e) => {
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
const MENU_ITEMS = [['tab:home', 'home', 'Home'], ['page:balance', 'wallet', 'Balance'], ['tab:chart', 'candles', 'Chart'], ['tab:bot', 'bot', 'Bot'], ['tab:history', 'history', 'History'],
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
function groupByDay(list) {
  const out = [], today = new Date(), yest = new Date(Date.now() - 86400000);
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  for (const e of list) {
    const d = new Date(e.t), label = same(d, today) ? 'Today' : same(d, yest) ? 'Yesterday' : d.getDate() + ' ' + MONTHS[d.getMonth()], last = out[out.length - 1];
    if (last && last.label === label) last.items.push(e); else out.push({ label, items: [e] });
  }
  return out;
}
const evKey = (e) => e.t + ':' + e.kind + ':' + String(e.text).length;
function closedRow(e) {
  const money = messageMoney(e.text), text = String(e.text).replace(/\s*[+-]\d[\d,]*(?:\.\d+)?\$/, '').replace(/[:\s]+$/, '');
  const d = new Date(e.t);
  return row({ icon: e.kind === 'basket' ? 'layers' : 'check', label: text, sub: (e.kind === 'basket' ? 'Basket' : 'Take profit') + ' · ' + two(d.getHours()) + ':' + two(d.getMinutes()),
               value: money ? money.value : null, tone: money ? (money.good ? 'good' : 'bad') : null, key: evKey(e) });
}
function scrHistory() {
  const s = view(), ser = reportSeries(s, prefs.range), stats = seriesStats(ser), unit = ser.unit, out = [];
  out.push(seg('range', RANGES, prefs.range, true));
  out.push('<div class="card pad" data-key="total"><p class="t-label">' + esc(ser.title) + '</p>' +
    (ser.empty ? '<p class="t-display total">—</p>'
      : '<p class="t-display total' + (stats.total < -0.004 ? ' tone-bad' : '') + '" data-count="' + stats.total.toFixed(2) + '" data-fmt="signed" aria-label="' + esc(signedUsd(stats.total)) + '">' + esc(signedUsd(stats.total)) + '</p>') +
    '<div class="stats mt10">' + stat('Average a ' + unit, ser.empty ? '—' : signedUsd(stats.average)) + stat('Best ' + unit, ser.empty ? '—' : signedUsd(stats.best), { tone: 'good' }) +
      stat('Worst ' + unit, ser.empty ? '—' : signedUsd(stats.worst), { tone: stats.worst < -0.004 ? 'bad' : 'neutral', align: 'right' }) + '</div>' +
    '<div class="mt16">' + barsHtml(ser) + '</div>' +
    (ser.old ? '<p class="t-small mt10">This bot sends only the last 7 days. Update it to see last week, the month and all time.</p>' : '') + '</div>');
  out.push('<div class="stack" data-key="today">' + secHead('Today') + '<div class="card pad"><div class="stats">' +
      stat('Closed profit', signedUsd(s.dayProfit), { tone: s.dayProfit < -0.004 ? 'bad' : 'good' }) +
      stat('Max drawdown', s.maxDD > 0.004 ? percent(-s.maxDD) : '0.00%', { tone: s.maxDD > 0.004 ? 'bad' : 'neutral', align: 'right' }) + '</div>' +
    '<div class="stats mt14">' + stat('TP hits', String(s.tpHits)) + stat('Baskets', String(s.baskets)) + stat('Cycles', String(s.cycles)) + stat('Trades', String(s.trades), { align: 'right' }) +
    '</div></div></div>');
  // closed results: the newest from the live report, then the server's lists; each once, newest first
  const seen = new Set();
  const closed = app.events.filter((e) => e.kind === 'tp' || e.kind === 'basket').concat(app.kindEvents.tp || [], app.kindEvents.basket || [])
    .filter((e) => { const k = e.t + '|' + e.text; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => b.t - a.t).slice(0, 60);
  const days = groupByDay(closed);
  out.push('<div class="stack" data-key="closed">' + secHead('Closed trades', 'Journal', 'journal') +
    (days.length ? days.map((d) => group(d.items.map(closedRow), d.label, 'day-' + d.label)).join('')
      : '<div class="card">' + empty('history', 'No closed trades yet', 'TP hits and closed baskets show here with their profit.') + '</div>') + '</div>');
  return { head: titleBar('History'), body: out.join('') };
}

/* ---------------------------------------------------------------- Settings: every setting in one place */
// (the owner, 9 Dec 2026: "the setting is in all the setting not in tools or trade anymore, like theme dark or light,
// enable history chart or not"): the account at the top, then grouped rows (Bot, Chart, App, Security, Support), Log out.
const THEMES = [
  { key: 'system', label: 'Phone setting', sub: 'Light or dark, as your phone is set', icon: 'phone' },
  { key: 'light', label: 'Light', sub: 'White and soft blue, like the website', icon: 'sun' },
  { key: 'dark', label: 'Dark', sub: 'Easy on the eyes at night', icon: 'moon' },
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
  out.push(group([
    row({ icon: 'sliders', label: 'Strategy', sub: 'Take profit, grid, basket, levels', act: 'page', arg: 'strategy' }),
    row({ icon: 'shield', label: 'Protection', sub: 'Max lots, equity stop, daily target', act: 'page', arg: 'protection' }),
    s.cfg.vip ? row({ icon: 'crown', label: 'VIP mode', sub: 'Countdown, VIP grid', act: 'page', arg: 'vip' }) : '',
    row({ icon: 'calc', label: 'Risk calculator', sub: 'If gold keeps moving one way', act: 'page', arg: 'risk' }),
  ], 'Bot', 'g-bot'));
  out.push(group([
    row({ icon: 'palette', label: 'Appearance', value: { system: 'Phone setting', light: 'Light', dark: 'Dark' }[prefs.theme], act: 'page', arg: 'appearance' }),
    row({ icon: 'bell', label: 'Journal alerts', sub: 'TP hits, baskets, risk warnings', act: 'page', arg: 'alerts' }),
  ], 'App', 'g-app'));
  out.push(group([
    row({ icon: 'lock', label: 'Change app password', act: 'page', arg: 'password' }),
    row({ icon: 'phone', label: 'Manage devices', value: app.devices == null ? null : app.devices + (app.devices === 1 ? ' device' : ' devices'), act: 'page', arg: 'devices' }),
  ], 'Security', 'g-sec'));
  out.push(group([
    row({ icon: siteIn ? 'dashboard' : 'home', label: siteIn ? 'Your dashboard' : 'Website', sub: siteIn ? 'Plans, payments and your profile' : 'rzgspro.com', act: 'site' }),
    row({ icon: 'help', label: 'Help', act: 'page', arg: 'help' }),
    row({ icon: 'info', label: 'About', act: 'page', arg: 'about' }),
  ], 'Support', 'g-sup'));
  out.push(group([row({ icon: 'logout', danger: true, label: app.demo ? 'Leave the demo' : 'Log out', act: 'signout-ask', chevron: false })], '', 'g-out'));
  out.push('<p class="app-foot" data-key="foot">' + APP_NAME + (app.demo ? ' · Demo mode' : '') + '</p>');
  return { head: titleBar('Settings'), body: out.join('') };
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

/* the gold session now: the one that opened last, and how far through it is (UTC hours, as the Bot screen) */
const SESSION_HOURS = [{ name: 'Asia', from: 23, to: 8 }, { name: 'London', from: 7, to: 16 }, { name: 'New York', from: 12, to: 21 }];
function sessionGauge() {
  const now = new Date(), day = now.getUTCDay(), h = now.getUTCHours() + now.getUTCMinutes() / 60;
  const hm = (x) => { const m = Math.max(1, Math.round(x * 60)); return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm'; };
  const nextOpen = () => {                                   // the next 23:00 UTC that opens a trading day (not Friday or Saturday night)
    const d = new Date(now); d.setUTCHours(23, 0, 0, 0);
    if (d <= now) d.setUTCDate(d.getUTCDate() + 1);
    while (d.getUTCDay() === 5 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
    return d.toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  };
  if (day === 6 || (day === 0 && h < 23) || (day === 5 && h >= 22)) return { name: 'Closed', sub: 'Opens ' + nextOpen(), frac: 0, label: 'Gold market closed, it opens ' + nextOpen() };
  let best = null;
  for (const s of SESSION_HOURS) {
    const len = (s.to - s.from + 24) % 24, since = (h - s.from + 24) % 24;
    if (since < len && (!best || since < best.since)) best = { s, since, len };
  }
  if (!best) return { name: 'Break', sub: 'Asia at ' + nextOpen().slice(-5), frac: 0, label: 'Between sessions, Asia opens ' + nextOpen() };
  const left = hm(best.len - best.since);
  return { name: best.s.name, sub: left + ' left', frac: best.since / best.len, label: best.s.name + ' session, ' + left + ' left' };
}

/* the bell: alerts from the bot that came after the journal was last opened */
const seenAt = () => Number(store.get('rz_seen') || 0);
const newAlerts = () => app.events.filter((e) => e.t > seenAt() && e.kind !== 'cool' && e.kind !== 'cmd' && prefs.logShow[e.kind] !== false).length;
function markSeen() { store.set('rz_seen', String(Date.now())); }

/* the slides: the owner's own backgrounds (9 Marketing), the words written here so they stay sharp. To add one: copy a
   line, give it a picture in assets/banners and a link (./#vip, ./#plans, dashboard#awards, a t.me link) or none. */
function slideList() {
  const pr = prices();
  return [
    { key: 'vip', chip: 'VIP plan', title: 'VIP mode, at any broker you like', text: 'From ' + cash(pr.vip.month) + ' a month', go: 'Go VIP', url: './#vip' },
    { key: 'elite', chip: 'Elite plan', title: 'A year of Elite, ' + (pr.elite.months_free || 3) + ' months free', text: cash(pr.elite.year) + ' for 12 months', go: 'See plans', url: './#plans' },
    { key: 'invite', chip: 'Invite friends', title: 'Invite 5 friends, get 1 month of Elite free', text: 'It counts when each friend gets their bot', go: 'Invite friends', url: 'dashboard#awards' },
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
  t.parentElement.querySelectorAll('.slides-dots button').forEach((b, j) => b.setAttribute('aria-current', String(j === k)));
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
  else if (k === 'invite') openUrl('dashboard#awards');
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
    '<button type="button" class="avatar-btn" data-act="page" data-arg="account" aria-label="Your account">' + (pic ? '<img src="' + esc(pic) + '" alt="" width="48" height="48">' : ic('user', 24, 1.8)) +
      '<i style="background:' + dot + '"></i></button>' +
    '<div class="hello-main"><p class="hello-hi" data-letters="' + esc(hello) + '" data-own></p><p class="t-caption">#' + esc(app.account || '—') + (app.symbol ? ' · ' + esc(app.symbol) : '') + '</p></div>' +
    '<button type="button" class="bell" data-act="bell" aria-label="' + (fresh ? fresh + ' new alerts from the bot' : 'Alerts from the bot') + '">' + ic('bell', 22, 1.8) + (fresh ? '<i></i>' : '') + '</button></div>';
  const out = [];

  // the Balance card: the balance, the bot with its one button, the gold session now, and three ways on
  if (!S && !app.polled && !app.demo) out.push(skeleton(3, true, 'sk-hero'));
  else {
    const g = sessionGauge(), running = S && app.online && /^running$/i.test(String(s.status));
    const said = !S ? 'Waiting for bot' : !app.online ? 'Bot offline' : running ? 'Bot running' : st.status;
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
      '<div class="hero-bot"><div class="hero-bot-l"><p class="t-headline">' + esc(said) + '</p><p class="t-small">' + esc(st.meta || st.next) + '</p>' +
        '<button type="button" class="pillbtn' + (s.paused ? ' on' : '') + '" data-act="cmd" data-arg="' + (s.paused ? 'activate' : 'pause') + '"' + (S ? '' : ' disabled') +
          ' aria-label="' + (s.paused ? 'Activate the bot' : 'Pause the bot') + '">' + ic(s.paused ? 'play' : 'pause', 16, 2.2) + '<span>' + (s.paused ? 'Activate' : 'Pause') + '</span></button></div>' +
        '<div class="gauge" role="img" aria-label="' + esc(g.label) + '"><svg viewBox="0 0 100 56" aria-hidden="true"><path class="g-track" d="M10 50 A40 40 0 0 1 90 50"/>' +
          '<path class="g-fill" d="M10 50 A40 40 0 0 1 90 50" pathLength="100" data-ring="' + g.frac.toFixed(4) + '" data-c="100" data-js="stroke-dasharray"/></svg>' +
          '<span class="gauge-name">' + esc(g.name) + '</span><span class="gauge-sub">' + esc(g.sub) + '</span></div></div>' +
      '<div class="hero-links">' +
        '<button type="button" class="hl" data-act="page" data-arg="balance">' + ic('wallet', 18, 1.8) + '<span>Balance</span></button>' +
        '<button type="button" class="hl" data-act="tab" data-arg="bot"><img src="assets/logo-192.png" alt="" width="22" height="22"><span>Bot</span></button>' +
        '<button type="button" class="hl" data-act="tab" data-arg="history">' + ic('history', 18, 1.8) + '<span>History</span></button></div></div>');
  }

  // posters, banners and news
  const list = slideList(), at = Math.min(ui.slide, list.length - 1);
  out.push('<div class="slides" data-key="slides" aria-roledescription="carousel" aria-label="News and offers"><div class="slides-track">' +
    list.map((x, i) => (x.url ? '<button type="button" data-act="url" data-arg="' + esc(x.url) + '"' : '<div') + ' class="slide ' + x.key + '" style="background-image:url(assets/banners/' + x.key + '.webp)" aria-roledescription="slide" aria-label="' + (i + 1) + ' of ' + list.length + ': ' + esc(x.title) + '">' +
      '<span class="slide-chip">' + esc(x.chip) + '</span><b class="slide-t">' + esc(x.title) + '</b><span class="slide-x">' + esc(x.text) + '</span>' +
      (x.go ? '<span class="slide-go">' + esc(x.go) + ic('arrowRight', 15, 2.2) + '</span>' : '') + (x.url ? '</button>' : '</div>')).join('') + '</div>' +
    '<div class="slides-dots">' + list.map((x, i) => '<button type="button" data-act="slide" data-arg="' + i + '" aria-label="Show ' + esc(x.chip) + '" aria-current="' + (i === at) + '"></button>').join('') + '</div></div>');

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
        (p.id !== 'trial' && !p.ended ? '<div class="detail"><span>Cancel any time</span><button type="button" class="link tone-bad" data-act="' + (app.demo ? 'demo-cancel' : 'url') + '" data-arg="dashboard#plan">Cancel plan</button></div>' : '')
      : '<p class="t-caption">Log in on the website on this device to see your plan’s price and dates here.</p>' + btn('Open your dashboard', { kind: 'secondary', size: 'md', act: 'url', arg: 'dashboard', cls: 'wide' });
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

const SCREENS = { home: scrHome, chart: scrChart, bot: scrBot, history: scrHistory, settings: scrSettings };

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
  return { title: 'Protection', body:
    group([
      row({ icon: 'gauge', label: 'Max total lots', sub: c.maxLots > 0 ? 'The bot opens no pair past this total (' + reach(c.maxLots) + ')' : 'Off: no limit up to the max grid levels',
            value: c.maxLots > 0 ? Number(c.maxLots).toFixed(2) : 'Off', tone: c.maxLots > 0 ? null : 'warn', act: 'set', arg: 'maxlots', disabled: !can }),
      row({ icon: 'shieldAlert', label: 'Equity stop', sub: 'Closes everything when the floating loss reaches this % of the balance', value: c.eqStop > 0 ? c.eqStop + '%' : 'Off', act: 'set', arg: 'eqstop', disabled: !can }),
      row({ icon: 'target', label: 'Daily profit target', sub: 'The bot stops for the day once it has closed this much', value: c.target > 0 ? usd(c.target) : 'Off', act: 'set', arg: 'target', disabled: !can }),
      c.maxSpread != null ? row({ icon: 'waves', label: 'Max spread', sub: 'No new pair while the spread is wider (set in MT5)', value: c.maxSpread + ' points' }) : '',
    ], 'Limits', 'g1') + settingsNote() };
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
    ], 'VIP settings', 'g1') + settingsNote() };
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
  return { title: 'Journal alerts', body: group([sw('tp', 'TP hits', 'A trade closed at its take profit', 'check'), sw('basket', 'Baskets closed', 'A side closed together', 'layers'),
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
  { label: 'Your dashboard', icon: 'dashboard', url: 'dashboard' },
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
  return { title: 'Journal', body: '<label class="search" data-key="search">' + ic('search', 20, 1.8) +
      '<input id="journalQ" type="search" placeholder="Search the journal" aria-label="Search the journal" autocomplete="off" enterkeyhint="search"></label>' +
    seg('journal', [{ key: 'all', label: 'All' }, { key: 'tp', label: 'TP' }, { key: 'basket', label: 'Basket' }, { key: 'risk', label: 'Risk' }], kind, true) +
    '<div class="card" data-key="list">' + list + '</div>' };
}
// Balance (since 11 Dec 2026 a page, opened from the Balance card on Home): every open trade, the baskets, closing
function pgBalance() { return { title: 'Balance', right: linkChip(), body: scrBalance().body }; }
const PAGES = { balance: pgBalance, chartColors: pgChartColors, strategy: pgStrategy, protection: pgProtection, vip: pgVip, risk: pgRisk, appearance: pgAppearance, alerts: pgAlerts, password: pgPassword,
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
    const on = t.key === tab, state = t.key === 'bot' && S ? (app.online ? (S.paused ? ', paused' : ', running') : ', offline') : '';
    return '<button type="button" role="tab" aria-selected="' + on + '" data-act="tab" data-arg="' + t.key + '" aria-label="' + esc(t.label + state) + '">' +
      '<span class="ni-box"><span class="ni">' + ic(t.icon, 22, on ? 2.1 : 1.75) + '</span>' + (t.key === 'bot' && (S || app.demo) ? '<i class="ni-dot" style="background:' + dot + '"></i>' : '') + '</span>' +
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
  ui.barPick = null; ui.tfOpen = false;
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
  ui.faq = null; ui.pwMsg = null; ui.eyes = {}; ui.journalQ = ''; ui.colorDraft = null;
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
  renderTab(tab, false);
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
  if (sheet) renderSheet();
  if (!$('login').hidden) renderLoginChip();
}
/** what the open screen asks the server for, now and then */
function background() {
  if (app.demo || !app.token) return;
  if (!page && tab === 'home') loadSite(false);
  if (!page && tab === 'history') { loadKind('tp'); loadKind('basket'); }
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
    '<p class="sheet-text">' + (app.demo ? 'The demo closes. You can open it again from the log in page.' : 'This device will be signed out of the control app. The bot keeps running in MT5.') + '</p>' +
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
  slide: (i) => { slideHold = Date.now() + 8000; slideTo(i); },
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
  'demo-cancel': () => toast('Demo: a plan is cancelled on your dashboard, with one more question first.'),
  site: () => { location.href = siteBack; },
  url: (u) => openUrl(u),
  seg: (k, el) => {
    const name = el.getAttribute('data-seg');
    if (name === 'posFilter') { ui.filter = k; ui.openPos = null; }
    else if (name === 'chartTf') setPref('chartTf', k);
    else if (name === 'range') { setPref('range', k); ui.barPick = null; }
    else if (name === 'journal') setPref('logTab', k);
    else if (name === 'toolsView') setPref('toolsView', k);
    else if (name === 'planPick') ui.planPick = k;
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
  close: (c) => askClose(c),
  'close-yes': () => { const c = closeAsk && closeAsk.cmd; closeAsk = null; closeSheet('done'); if (c) send(c); },
  pos: (k) => { ui.openPos = ui.openPos === k ? null : k; renderAll(); },
  bar: (i) => { const n = Number(i); ui.barPick = ui.barPick === n ? null : n; renderAll(); },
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
  signout: () => { ui.signingOut = true; renderSheet(); logout(); },
  'devices-out': () => askLogoutOthers(),
  'others-yes': () => { closeSheet('done'); logoutOthers(); },
  'pw-check': () => checkPassword(),
  eye: (id) => { ui.eyes[id] = !ui.eyes[id]; renderPage(false); },
  faq: (i) => { const n = Number(i); ui.faq = ui.faq === n ? null : n; renderPage(false); },
};
document.addEventListener('click', (e) => {
  if (ui.tfOpen && !(e.target.closest && e.target.closest('.ct-tfw'))) { ui.tfOpen = false; renderAll(); }    // a tap outside closes the timeframe list
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || el.closest('[hidden]')) return;
  const fn = ACTIONS[el.getAttribute('data-act')];
  if (fn) fn(el.getAttribute('data-arg'), el, e);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'edInput') renderSheet();
  else if (e.target.id === 'journalQ') { ui.journalQ = e.target.value; renderPage(false); }
  else if (e.target.dataset && e.target.dataset.color && ui.colorDraft) { ui.colorDraft[e.target.dataset.color] = e.target.value.toLowerCase(); renderPage(false); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (ui.tfOpen) { ui.tfOpen = false; renderAll(); } else if (sheet) closeSheet('dismiss'); else if (page) goBack(); }
  else if (e.key === 'Enter' && e.target.id === 'edInput') { e.preventDefault(); editorSave(); }
  else if (e.key === 'Enter' && e.target.closest && e.target.closest('#pwForm')) { e.preventDefault(); checkPassword(); }
});
document.addEventListener('submit', (e) => { if (e.target.id === 'pwForm') { e.preventDefault(); checkPassword(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
addEventListener('resize', () => { placePills(document); });

/* ================================================================ Link your bot */
// The MT5 account number and the App Password from the bot's inputs. A wrong entry shakes and is picked again;
// "Try the demo" opens the app with made-up figures.
const LINK = { off: ['Not linked', 'neutral'], ready: ['Ready to link', 'accent'], busy: ['Linking...', 'warn'], bad: ['Not linked', 'bad'], ok: ['Linked', 'good'] };
let linkState = 'off';
function renderLoginChip() {
  const ready = $('acc').value.replace(/\D/g, '') && $('pw').value;
  const state = linkState === 'busy' || linkState === 'ok' || linkState === 'bad' ? linkState : ready ? 'ready' : 'off';
  morph($('lnChip'), chip(LINK[state][0], LINK[state][1], { dot: true }));
}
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
  linkState = 'busy'; renderLoginChip(); loginButton('Linking...', true);
  try {
    const r = await rpc('app_login', { p_account: Number(acc), p_password: $('pw').value });
    if (r.ok) {
      resetWorking();
      Object.assign(app, { token: r.token, account: String(r.account), symbol: r.symbol || '', demo: false, S: null, age: null, online: false, netErr: false,
                           events: [], kindEvents: {}, oldBars: [], devices: null, polled: false });
      savedAccount = app.account;
      store.set('rz_token', app.token); store.set('rz_account', app.account);
      linkState = 'ok'; renderLoginChip(); loginButton('Linked', true);
      setTimeout(enter, reduced() ? 0 : 640);
      return;
    }
    err.textContent = loginError(r.err, r.wait);
    linkState = 'bad'; renderLoginChip();
    refuse($(r.err === 'unknown' ? 'acc' : 'pw'));
  } catch (x) {
    err.textContent = 'No connection to the server. Check your internet.';
    linkState = 'bad'; renderLoginChip();
  }
  loginButton('Connect to bot', false);
});
for (const id of ['acc', 'pw']) {
  $(id).addEventListener('input', () => { $(id).classList.remove('wrong'); $('loginErr').textContent = ''; if (linkState === 'bad') linkState = 'off'; renderLoginChip(); });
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
  $('login').hidden = false;
  document.body.classList.add('no-nav');
  $('loginErr').textContent = message || '';
  $('acc').value = app.account || '';
  $('pw').value = ''; $('pw').type = 'password';
  $('acc').classList.remove('wrong'); $('pw').classList.remove('wrong');
  $('lnEye').setAttribute('aria-pressed', 'false'); $('lnEye').setAttribute('aria-label', 'Show password'); $('lnEye').innerHTML = ic('eye', 20, 1.8);
  linkState = 'off';
  renderLoginChip();
  loginButton('Connect to bot', false);
  const login = $('login');
  rise(login.querySelector('.content'));
  lettersSync(login, true);
}

/* ================================================================ in and out */
function enter() {
  $('login').hidden = true;
  $('main').hidden = false;
  document.body.classList.remove('no-nav');
  tab = 'home'; page = null;
  Object.assign(ui, { filter: 'all', openPos: null, barPick: null, modePick: null, lastBid: 0, bidDir: 0, lastEq: 0, eqDir: 0, pointer: false, tfOpen: false });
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
  resetWorking();
  Object.assign(site, { licence: null, trialUsed: false, at: 0 });
  if (!wasDemo) store.set('rz_token', null);
  Object.assign(app, { token: null, demo: false, account: savedAccount, symbol: '', S: null, age: null, online: false, netErr: false, events: [], kindEvents: {},
                       oldBars: [], devices: null, polled: false });
  chReset();
  for (const t of TABS) { const el = $('tab-' + t.key); el.querySelector('.bar').innerHTML = ''; el.querySelector('.content').innerHTML = ''; }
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
  app.token = null; store.set('rz_token', null);
  try { await Promise.race([rpc('app_logout', { p_token: t }), new Promise((done) => setTimeout(done, 1500))]); } catch (e) {}
  location.replace(siteBack);
}

/* ================================================================ light or dark */
// As chosen in Settings > Appearance, or as the phone (inside Telegram: Telegram) is set. Inside Telegram its bar takes
// the colour too, and the chart is drawn again in the new colours.
const MODE_BG = { dark: '#060b1c', light: '#f5f8fd' };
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

/* ================================================================ start */
buildFrame();
$('lnSite').setAttribute('href', siteBack);
$('lnSiteText').textContent = siteIn ? 'Dashboard' : 'Home';
$('lnEye').innerHTML = ic('eye', 20, 1.8);
$('lnSiteIcon').innerHTML = ic(siteIn ? 'dashboard' : 'home', 16, 2);
$('pageBack').innerHTML = ic('arrowLeft', 26, 2);
applyTheme(false);
if (tg) { try { tg.ready(); tg.expand(); } catch (e) {} }
if (app.token) enter(); else showLogin('');
})();
