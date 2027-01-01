'use strict';
/* מונה מבקרים פרטי. אין עוגיות, אין צד שלישי, ולא נשמרת אף כתובת IP.
   כל כתובת מומרת לטביעה חד-כיוונית עם מלח אקראי שנוצר פעם אחת בהתקנה,
   כך שאי אפשר לחזור ממנה לכתובת. הטביעות נמחקות אחרי יומיים. */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const KEEP_DAYS = 400;      // כמה ימים להחזיק בהיסטוריה
const KEEP_HASH_DAYS = 2;   // כמה ימים להחזיק טביעות (רק כדי לזהות חוזרים)
const MAX_HASHES = 20000;   // תקרת בטיחות ליום אחד

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|monitor|curl|wget|python-requests|headless|lighthouse|pingdom|uptime/i;

let file = null;
let S = null;
let dirty = false;
let timer = null;

function today() {
  // תאריך לפי שעון ישראל, לא UTC — אחרת היום "מתחלף" בשתיים בלילה
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem' }).format(new Date());
}

function blank() {
  return { salt: crypto.randomBytes(16).toString('hex'), first: today(), days: {}, hashes: {}, countries: {}, refs: {} };
}

function load(dataDir) {
  file = path.join(dataDir, 'stats.json');
  try {
    S = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!S || typeof S !== 'object' || !S.salt) S = blank();
    for (const k of ['days', 'hashes', 'countries', 'refs']) if (!S[k] || typeof S[k] !== 'object') S[k] = {};
    if (!S.first) S.first = today();
  } catch (e) {
    S = blank();
  }
  prune();
  save();
  return S;
}

function prune() {
  const days = Object.keys(S.days).sort();
  if (days.length > KEEP_DAYS) for (const d of days.slice(0, days.length - KEEP_DAYS)) delete S.days[d];
  const keep = Object.keys(S.days).sort().slice(-KEEP_HASH_DAYS);
  for (const d of Object.keys(S.hashes)) if (!keep.includes(d)) delete S.hashes[d];
}

function save() {
  if (!file) return;
  try {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(S), { mode: 0o600 });
    fs.renameSync(tmp, file);
    try { fs.chmodSync(file, 0o600); } catch (e) { /* מערכת קבצים בלי הרשאות — לא קריטי */ }
    dirty = false;
  } catch (e) { /* הסטטיסטיקה לעולם לא מפילה את השרת */ }
}

/* נכתב לדיסק לכל היותר פעם ב-20 שניות, כדי לא לשחוק את הזיכרון של הטלפון */
function scheduleSave() {
  dirty = true;
  if (timer) return;
  timer = setTimeout(() => { timer = null; if (dirty) save(); }, 20000);
  if (timer.unref) timer.unref();
}

function fingerprint(ip, ua, day) {
  return crypto.createHash('sha256').update(S.salt + '|' + day + '|' + ip + '|' + (ua || '')).digest('hex').slice(0, 16);
}

/* נקרא על כל צפייה בעמוד הראשי בלבד (לא על תמונות, לא על עמוד הניהול) */
function countVisit(req, ip) {
  if (!S) return;
  const ua = String(req.headers['user-agent'] || '');
  const day = today();
  const d = S.days[day] || (S.days[day] = { v: 0, u: 0, b: 0 });

  if (BOT.test(ua)) { d.b++; scheduleSave(); return; }

  d.v++;
  const fp = fingerprint(ip, ua, day);
  const list = S.hashes[day] || (S.hashes[day] = []);
  if (!list.includes(fp)) {
    if (list.length < MAX_HASHES) list.push(fp);
    d.u++;
    const c = String(req.headers['cf-ipcountry'] || '').toUpperCase();
    if (/^[A-Z]{2}$/.test(c)) S.countries[c] = (S.countries[c] || 0) + 1;
    let ref = String(req.headers['referer'] || '');
    if (ref) {
      try {
        const h = new URL(ref).hostname.replace(/^www\./, '');
        if (h && !/bezyevski\.com$/i.test(h)) S.refs[h] = (S.refs[h] || 0) + 1;
      } catch (e) { /* כתובת הפניה שבורה — מתעלמים */ }
    }
  }
  prune();
  scheduleSave();
}

function sum(days, n) {
  const keys = Object.keys(days).sort().slice(-n);
  let v = 0, u = 0, b = 0;
  for (const k of keys) { v += days[k].v || 0; u += days[k].u || 0; b += days[k].b || 0; }
  return { v, u, b };
}

function top(obj, n) {
  return Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => ({ k, c }));
}

function report() {
  if (!S) return null;
  const days = S.days;
  const all = sum(days, 10000);
  const keys = Object.keys(days).sort();
  const series = keys.slice(-30).map(d => ({ d, v: days[d].v || 0, u: days[d].u || 0 }));
  return {
    since: S.first,
    total: all,
    today: days[today()] || { v: 0, u: 0, b: 0 },
    d7: sum(days, 7),
    d30: sum(days, 30),
    series,
    countries: top(S.countries, 12),
    refs: top(S.refs, 8)
  };
}

module.exports = { load, countVisit, report, save };
