'use strict';
// Bezyevski family roots — home server (zero npm dependencies)
const http = require('http');
const fs   = require('fs');
const path = require('path');
const crypto = require('crypto');
const os   = require('os');
const { mailNote, mailConf } = require('./mailer');
const stats = require('./stats');
const { zipStore } = require('./zipper');

const ROOT    = __dirname;
const PUBLIC  = path.join(ROOT, 'public');
const DATA    = path.join(ROOT, 'data');
// Read once, at startup, so it reflects the code this process is actually running.
const BUILD   = (() => {
  try { return fs.readFileSync(path.join(ROOT, 'data', 'version.txt'), 'utf8').trim() || 'unknown'; }
  catch { return 'unknown'; }
})();
const UPLOADS = path.join(ROOT, 'uploads');
const NOTES   = path.join(DATA, 'notes.json');
const CONF    = path.join(DATA, 'config.json');
const PORT    = Number(process.env.PORT || 8080);

for (const d of [DATA, UPLOADS]) fs.mkdirSync(d, { recursive: true });
if (!fs.existsSync(NOTES)) fs.writeFileSync(NOTES, '[]');

function conf() {
  try { return JSON.parse(fs.readFileSync(CONF, 'utf8')); } catch { return {}; }
}
function readNotes() {
  try { return JSON.parse(fs.readFileSync(NOTES, 'utf8')); } catch { return []; }
}
function writeNotes(a) {
  const tmp = NOTES + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(a, null, 1));
  fs.renameSync(tmp, NOTES);
}

const TYPES = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png',
  '.webp':'image/webp', '.gif':'image/gif', '.svg':'image/svg+xml',
  '.pdf':'application/pdf', '.ico':'image/x-icon', '.txt':'text/plain; charset=utf-8',
  '.xml':'application/xml; charset=utf-8', '.woff2':'font/woff2', '.woff':'font/woff'
};
const ALLOWED_UPLOAD = new Set(['.jpg','.jpeg','.png','.webp','.gif','.pdf','.heic','.txt']);
const MAX_BODY = 30 * 1024 * 1024;   // 30 MB per submission
const MAX_NOTES = 5000;
const MAX_UPLOAD_DIR = 1536 * 1024 * 1024;   // 1.5 GB of attachments in total

// kept in memory and refreshed at start, so we don't stat the folder on every request
let uploadBytes = 0;
function measureUploads() {
  uploadBytes = fs.readdirSync(UPLOADS).reduce((n, f) => {
    try { return n + fs.statSync(path.join(UPLOADS, f)).size; } catch { return n; }
  }, 0);
}
measureUploads();
stats.load(DATA);

// --- simple per-IP rate limit -------------------------------------------
const hits = new Map();
function rateLimited(ip, max, windowMs) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < windowMs);
  if (list.length >= max) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list); return false;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) {
    const keep = v.filter(t => now - t < 3600e3);
    if (keep.length) hits.set(k, keep); else hits.delete(k);
  }
}, 600e3).unref();

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "form-action 'none'",
  "frame-ancestors 'self'",
  "base-uri 'none'",
  "object-src 'none'"
].join('; ');

const FROZEN = new Set(['.jpg','.jpeg','.png','.webp','.gif','.ico','.woff2','.woff','.ttf']);
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': CSP,
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin'
};

function send(res, code, body, headers = {}) {
  res.writeHead(code, Object.assign({}, SECURITY_HEADERS, headers));
  res.end(body);
}
function json(res, code, obj, headers = {}) {
  send(res, code, JSON.stringify(obj),
    Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, headers));
}

// Photographs carry EXIF, which often includes the GPS position where they were
// taken - a relative's home address. Strip the metadata segments from JPEGs before
// storing. Pure parsing, no dependencies: walk the segment headers and drop APPn.
function stripJpegMetadata(buf) {
  if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return buf;   // not a JPEG
  const keep = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xFF) break;
    const marker = buf[i + 1];
    if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { i += 2; continue; }
    if (marker === 0xDA) { keep.push(buf.subarray(i)); i = buf.length; break; }  // image data: copy the rest
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) break;
    const isMeta = (marker >= 0xE0 && marker <= 0xEF) || marker === 0xFE;  // APPn + comment
    if (!isMeta) keep.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  if (i < buf.length && keep.length === 1) return buf;   // parse went wrong: keep the original
  return Buffer.concat(keep);
}

function safeJoin(base, target) {
  const p = path.normalize(path.join(base, target));
  return p.startsWith(base) ? p : null;
}

function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = safeJoin(PUBLIC, rel);
  if (!file) return send(res, 400, 'bad path');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found');
    const ext = path.extname(file).toLowerCase();
    const etag = '"' + st.size + '-' + Math.floor(st.mtimeMs) + '"';
    if (req.headers['if-none-match'] === etag) return send(res, 304, '');
    res.writeHead(200, Object.assign({}, SECURITY_HEADERS, {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'ETag': etag,
      // Pictures and fonts never change in place, so they may be kept for a week.
      // Everything else (html, js, css, json) must be re-checked on every visit, or
      // an update stays invisible for a day and a stale script meets a fresh page.
      // The ETag above makes that check a tiny 304, not a re-download.
      'Cache-Control': FROZEN.has(ext) ? 'public, max-age=604800, immutable' : 'no-cache'
    }));
    fs.createReadStream(file).pipe(res);
  });
}

function body(req, limit, cb) {
  let size = 0; const chunks = [];
  let done = false;
  req.on('data', c => {
    if (done) return;
    size += c.length;
    if (size > limit) { done = true; cb(new Error('too large')); req.pause(); return; }
    chunks.push(c);
  });
  req.on('end', () => cb(null, Buffer.concat(chunks)));
  req.on('error', e => cb(e));
}

// The tunnel sets CF-Connecting-IP and strips any the client sent. If the server is
// ever exposed directly, that header becomes attacker-controlled and rate limiting
// could be bypassed, so it is only trusted when TRUST_PROXY is on (the default,
// because the phone serves through the tunnel) AND the socket is local.
const TRUST_PROXY = process.env.TRUST_PROXY !== '0';
function clientIp(req) {
  const socketIp = (req.socket.remoteAddress || '?').toString();
  const local = /^(::1|::ffff:127\.|127\.)/.test(socketIp);
  if (TRUST_PROXY && local && req.headers['cf-connecting-ip'])
    return String(req.headers['cf-connecting-ip']).slice(0, 45);
  return socketIp;
}

function adminOk(req) {
  const c = conf();
  if (!c.adminHash) return false;
  const m = /(?:^|;\s*)sess=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return false;
  try {
    const [ts, sig] = Buffer.from(m[1], 'base64url').toString().split('.');
    if (Date.now() - Number(ts) > 14 * 864e5) return false;
    const want = crypto.createHmac('sha256', c.adminHash).update(ts).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want));
  } catch { return false; }
}
function mkSession(c) {
  const ts = String(Date.now());
  const sig = crypto.createHmac('sha256', c.adminHash).update(ts).digest('hex');
  return Buffer.from(ts + '.' + sig).toString('base64url');
}
function hashPw(pw, salt) {
  return crypto.scryptSync(pw, salt, 32).toString('hex');
}

const server = http.createServer((req, res) => {
  const ip = clientIp(req);
  const url = req.url || '/';

  // ---- submit a note ---------------------------------------------------
  if (req.method === 'POST' && url === '/api/note') {
    if (rateLimited(ip, 5, 3600e3)) return json(res, 429, { error: 'rate' });
    return body(req, MAX_BODY, (err, buf) => {
      if (err) { json(res, 413, { error: 'too_large' }); res.on('finish', () => req.destroy()); return; }
      let d; try { d = JSON.parse(buf.toString('utf8')); } catch { return json(res, 400, { error: 'bad_json' }); }
      if (d.website) return json(res, 200, { ok: true });            // honeypot
      const msg = String(d.message || '').slice(0, 20000).trim();
      if (!msg) return json(res, 400, { error: 'empty' });
      const id = crypto.randomUUID();
      const files = [];
      let diskFull = false;
      for (const f of (Array.isArray(d.files) ? d.files : []).slice(0, 10)) {
        const ext = path.extname(String(f.name || '')).toLowerCase();
        if (!ALLOWED_UPLOAD.has(ext)) continue;
        let bin; try { bin = Buffer.from(String(f.data || ''), 'base64'); } catch { continue; }
        if (!bin.length || bin.length > 12 * 1024 * 1024) continue;
        // refuse once the attachments folder is full, so nobody can fill the phone
        if (uploadBytes + bin.length > MAX_UPLOAD_DIR) { diskFull = true; continue; }
        if (ext === '.jpg' || ext === '.jpeg') {
          try { bin = stripJpegMetadata(bin); } catch { /* keep the original on any parse error */ }
        }
        const stored = id + '-' + files.length + ext;
        fs.writeFileSync(path.join(UPLOADS, stored), bin);
        uploadBytes += bin.length;
        files.push({ stored, name: String(f.name).slice(0, 120), bytes: bin.length });
      }
      const notes = readNotes();
      notes.unshift({
        id, at: new Date().toISOString(),
        name: String(d.name || '').slice(0, 120),
        contact: String(d.contact || '').slice(0, 200),
        lang: String(d.lang || '').slice(0, 5),
        message: msg, files, ip: ip.slice(0, 45), read: false
      });
      writeNotes(notes.slice(0, MAX_NOTES));
      console.log('[note] ' + new Date().toISOString() + ' files=' + files.length +
                  (diskFull ? ' (storage full, some attachments dropped)' : ''));
      // send a backup copy to the owner's mailbox; failures never affect the reply
      mailNote(notes[0], UPLOADS, m => console.log(m));
      json(res, 200, { ok: true, storageFull: diskFull });
    });
  }

  // ---- admin -----------------------------------------------------------
  if (url.startsWith('/admin')) {
    // the login page's own stylesheet and script must load before anyone is signed in
    if (url === '/admin.css' || url === '/admin.js') return serveStatic(req, res, url);
    if (url === '/admin/logout' && req.method !== 'POST') return send(res, 405, 'Method not allowed');
    const c = conf();
    if (req.method === 'POST' && url === '/admin/login') {
      if (rateLimited('login:' + ip, 10, 900e3)) return json(res, 429, { error: 'rate' });
      return body(req, 4096, (e, b) => {
        if (e) return json(res, 400, { error: 'bad' });
        let d; try { d = JSON.parse(b.toString()); } catch { return json(res, 400, { error: 'bad' }); }
        // constant-time compare: a plain !== leaks how much of the hash matched
        let ok = false;
        if (c.adminHash) {
          const got = Buffer.from(hashPw(String(d.pw || ''), c.salt), 'hex');
          const want = Buffer.from(c.adminHash, 'hex');
          ok = got.length === want.length && crypto.timingSafeEqual(got, want);
        }
        if (!ok) return json(res, 401, { error: 'wrong' });
        json(res, 200, { ok: true }, {
          'Set-Cookie': 'sess=' + mkSession(c) + '; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=1209600'
        });
      });
    }
    if (url === '/admin' || url === '/admin/' || url === '/admin.html') {
      return serveStatic(req, res, '/admin.html');
    }
    if (!adminOk(req)) return json(res, 401, { error: 'auth' });

    if (url === '/admin/notes') return json(res, 200, readNotes(), { 'Cache-Control': 'no-store' });
    if (url === '/admin/stats') return json(res, 200, stats.report() || {}, { 'Cache-Control': 'no-store' });
    if (url === '/admin/log') {
      // The tail of the updater's log, so a problem on the phone can be read
      // from here instead of from a keyboard on the phone itself.
      const out = {};
      for (const [k, p] of [['pull', path.join(__dirname, 'pull.log')],
                            ['watch', path.join(__dirname, 'logs', 'watch.log')]]) {
        try {
          const st = fs.statSync(p);
          const from = Math.max(0, st.size - 20000);
          const fd = fs.openSync(p, 'r');
          const buf = Buffer.alloc(st.size - from);
          fs.readSync(fd, buf, 0, buf.length, from);
          fs.closeSync(fd);
          out[k] = buf.toString('utf8');
        } catch (e) { out[k] = '(' + e.code + ')'; }
      }
      try { out.version = fs.readFileSync(path.join(DATA, 'version.txt'), 'utf8').trim(); } catch { }
      try { out.lastBackup = fs.readFileSync(path.join(DATA, 'last-backup.txt'), 'utf8').trim(); } catch { }

      // Enough to judge how long this phone can go on holding the site.
      const dirSize = d => {
        let n = 0, c = 0;
        try {
          for (const f of fs.readdirSync(d)) {
            try { const st = fs.statSync(path.join(d, f)); if (st.isFile()) { n += st.size; c++; } } catch { }
          }
        } catch { }
        return { bytes: n, files: c };
      };
      out.disk = {
        uploads: dirSize(UPLOADS),
        public: dirSize(path.join(PUBLIC, 'assets', 'img')),
        notes: (() => { try { return fs.statSync(path.join(DATA, 'notes.json')).size; } catch { return 0; } })(),
        uptimeSec: Math.round(process.uptime()),
        node: process.version,
        kernel: os.release(),
        totalMem: os.totalmem(),
        freeMem: os.freemem(),
        loadavg: os.loadavg()
      };
      try {
        out.disk.df = require('child_process').execSync('df -k ' + JSON.stringify(ROOT), { timeout: 5000 }).toString().trim();
      } catch (e) { out.disk.df = '(' + (e.code || 'failed') + ')'; }
      return json(res, 200, out, { 'Cache-Control': 'no-store' });
    }

    // ---- download everything as one zip ---------------------------------
    if (url === '/admin/export') {
      const notes = readNotes();
      const entries = [];
      let total = 0;
      const lines = ['\ufeff' + ['מתי', 'שם', 'דרך ליצירת קשר', 'שפה', 'קבצים', 'ההודעה'].join('\t')];
      for (const n of notes) {
        lines.push([
          n.at || '', n.name || '', n.contact || '', n.lang || '',
          (n.files || []).map(f => f.name || f.stored).join(' | '),
          String(n.message || '').replace(/[\t\r\n]+/g, ' ')
        ].join('\t'));
        for (const f of (n.files || [])) {
          const p = safeJoin(UPLOADS, '/' + path.basename(f.stored || ''));
          if (!p || !fs.existsSync(p)) continue;
          try {
            const st = fs.statSync(p);
            if (total + st.size > 400 * 1024 * 1024) continue;
            total += st.size;
            // שם הקובץ המקורי כפי שהמבקר שלח, עם קידומת ייחודית כדי שלא יידרסו זה על זה
            const orig = String(f.name || path.basename(f.stored)).replace(/[\\/:*?"<>|]/g, '_');
            entries.push({ name: 'קבצים/' + path.basename(f.stored).slice(0, 8) + '-' + orig, data: fs.readFileSync(p), mtime: st.mtime });
          } catch (e) { /* קובץ בודד שלא נקרא לא מפיל את ההורדה */ }
        }
      }
      entries.push({ name: 'הערות.txt', data: Buffer.from(lines.join('\r\n'), 'utf8'), mtime: new Date() });
      entries.push({ name: 'הערות.json', data: Buffer.from(JSON.stringify(notes, null, 1), 'utf8'), mtime: new Date() });
      const rep = stats.report();
      if (rep) entries.push({ name: 'מבקרים.json', data: Buffer.from(JSON.stringify(rep, null, 1), 'utf8'), mtime: new Date() });
      let zip;
      try { zip = zipStore(entries); } catch (e) { return json(res, 500, { error: 'zip' }); }
      const stamp = new Date().toISOString().slice(0, 10);
      res.writeHead(200, Object.assign({}, SECURITY_HEADERS, {
        'Content-Type': 'application/zip',
        'Content-Length': zip.length,
        'Content-Disposition': "attachment; filename=\"bezyevski-" + stamp + '.zip"',
        'Cache-Control': 'no-store'
      }));
      return res.end(zip);
    }
    if (req.method === 'POST' && url === '/admin/logout')
      return json(res, 200, { ok: true }, { 'Set-Cookie': 'sess=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0' });
    if (url.startsWith('/admin/file/')) {
      const f = safeJoin(UPLOADS, '/' + path.basename(decodeURIComponent(url.slice(12))));
      if (!f || !fs.existsSync(f)) return send(res, 404, 'no file');
      const ext = path.extname(f).toLowerCase();
      res.writeHead(200, Object.assign({}, SECURITY_HEADERS, {
        'Content-Type': TYPES[ext] || 'application/octet-stream',
        'Content-Disposition': 'inline; filename="' + path.basename(f).replace(/[^\w.-]/g, '_') + '"',
        'Cache-Control': 'no-store'
      }));
      return fs.createReadStream(f).pipe(res);
    }
    // Mail settings, so an app password can be pasted from a computer instead
    // of typed into the phone. The password itself is never sent back out.
    if (url === '/admin/mail' && req.method === 'GET') {
      let c = null;
      try { c = JSON.parse(fs.readFileSync(path.join(DATA, 'mail.json'), 'utf8')); } catch { }
      return json(res, 200, {
        set: !!(c && c.user && c.pass && c.to),
        user: (c && c.user) || '',
        to: (c && c.to) || ''
      }, { 'Cache-Control': 'no-store' });
    }
    if (url === '/admin/mail' && req.method === 'POST') {
      return body(req, 4096, (e, b) => {
        if (e) return json(res, 413, { error: 'too_large' });
        let d; try { d = JSON.parse(b.toString()); } catch { return json(res, 400, { error: 'bad_json' }); }
        const user = String(d.user || '').trim();
        const pass = String(d.pass || '').replace(/\s+/g, '');
        const to = String(d.to || '').trim() || user;
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(user)) return json(res, 400, { error: 'bad_user' });
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return json(res, 400, { error: 'bad_to' });
        if (pass.length < 12) return json(res, 400, { error: 'short_pass' });
        const conf = { user, pass, to, host: 'smtp.gmail.com', port: 465 };
        const mailer = require('./mailer');
        const note = {
          id: 'settings-test', at: new Date().toISOString(), name: 'בדיקה',
          contact: '', lang: 'he', files: [],
          message: 'הגדרות הדואר נשמרו מדף הניהול. אם קיבלת את זה, הן עובדות.'
        };
        mailer.smtpSend(conf, mailer.buildMessage(conf, note, UPLOADS), conf.to)
          .then(() => {
            fs.writeFileSync(path.join(DATA, 'mail.json'), JSON.stringify(conf, null, 1), { mode: 0o600 });
            console.log('[mail] settings saved from the admin page');   // never logs the password
            json(res, 200, { ok: true });
          })
          .catch(err => json(res, 400, { error: 'send_failed', detail: String(err.message || err).slice(0, 200) }));
      });
    }
    // Run the backup now instead of waiting for its turn.
    if (url === '/admin/backup-now' && req.method === 'POST') {
      const { execFile } = require('child_process');
      return execFile(process.execPath, [path.join(__dirname, 'backup.js'), '--force'],
        { timeout: 180000, maxBuffer: 1 << 20 },
        (err, out, errOut) => {
          const text = String(out || '').trim() || String(errOut || '').trim();
          json(res, err ? 500 : 200, { ok: !err, output: text.slice(0, 500) });
        });
    }
    if (req.method === 'POST' && url === '/admin/read') {
      return body(req, 2048, (e, b) => {
        let d; try { d = JSON.parse(b.toString()); } catch { return json(res, 400, {}); }
        const notes = readNotes();
        const n = notes.find(x => x.id === d.id);
        if (n) { n.read = !!d.read; writeNotes(notes); }
        json(res, 200, { ok: true });
      });
    }
    return send(res, 404, 'Not found');
  }

  // The build this process actually started with. pull.sh compares it with the
  // version it just installed, so a restart that silently did not happen is
  // caught instead of passing as healthy.
  if (url === '/healthz') return send(res, 200, 'ok ' + BUILD);
  if (url === '/favicon.ico') {   // avoid a 404 in every visitor's console
    const f = path.join(PUBLIC, 'favicon.svg');
    if (fs.existsSync(f)) return serveStatic(req, res, '/favicon.svg');
    return send(res, 204, '');
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
  if (req.method === 'GET' && (url === '/' || url === '/index.html' || url.startsWith('/?')) && !adminOk(req))
    stats.countVisit(req, ip);
  serveStatic(req, res, url);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('bezyevski server listening on 127.0.0.1:' + PORT);
  console.log('admin password: ' + (conf().adminHash ? 'set' : 'NOT SET - run: node setpw.js <password>'));
  console.log('email backup:   ' + (mailConf() ? 'on' : 'off - run: node setmail.js'));
  console.log('attachments:    ' + (uploadBytes / 1048576).toFixed(1) + ' MB stored');
  const r = stats.report();
  console.log('visitors:       ' + (r ? r.total.u + ' since ' + r.since : 'n/a'));
});
