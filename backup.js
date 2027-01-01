'use strict';
/* Weekly backup of everything visitors sent through the site.
   Builds the same archive the admin page offers and mails it to the owner,
   reusing the SMTP settings already stored in data/mail.json.
   Reads only; never changes or deletes anything in data/ or uploads/. */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { zipStore } = require('./zipper');
const { mailConf, smtpSend } = require('./mailer');

const DATA = path.join(__dirname, 'data');
const UPLOADS = path.join(__dirname, 'uploads');
const NOTES = path.join(DATA, 'notes.json');

/* Gmail refuses anything much over 25 MB once base64 adds a third.
   Past this we send the text of the notes alone and say so. */
const MAX_ZIP = 16 * 1024 * 1024;

function readNotes() {
  try {
    const v = JSON.parse(fs.readFileSync(NOTES, 'utf8'));
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}

function statsReport() {
  try {
    const s = require('./stats');
    if (typeof s.load === 'function') s.load(DATA);   // report() is empty until the file is read
    return s.report() || null;
  } catch { return null; }
}

/* ---- the archive ----------------------------------------------------- */

function notesEntries(notes) {
  const lines = ['\ufeff' + ['מתי', 'שם', 'דרך ליצירת קשר', 'שפה', 'קבצים', 'ההודעה'].join('\t')];
  for (const n of notes) {
    lines.push([
      n.at || '', n.name || '', n.contact || '', n.lang || '',
      (n.files || []).map(f => f.name || f.stored).join(' | '),
      String(n.message || '').replace(/[\t\r\n]+/g, ' ')
    ].join('\t'));
  }
  const out = [
    { name: 'הערות.txt', data: Buffer.from(lines.join('\r\n'), 'utf8'), mtime: new Date() },
    { name: 'הערות.json', data: Buffer.from(JSON.stringify(notes, null, 1), 'utf8'), mtime: new Date() }
  ];
  const rep = statsReport();
  if (rep) out.push({ name: 'מבקרים.json', data: Buffer.from(JSON.stringify(rep, null, 1), 'utf8'), mtime: new Date() });
  return out;
}

function fileEntries(notes) {
  const out = [];
  for (const n of notes) {
    for (const f of (n.files || [])) {
      const base = path.basename(String(f.stored || ''));
      if (!base) continue;
      const p = path.join(UPLOADS, base);
      if (!p.startsWith(UPLOADS + path.sep)) continue;
      let data;
      try { data = fs.readFileSync(p); } catch { continue; }
      const orig = String(f.name || base).replace(/[\\/:*?"<>|]/g, '_');
      out.push({ name: 'קבצים/' + base.slice(0, 8) + '-' + orig, data, mtime: new Date() });
    }
  }
  return out;
}

/* ---- the mail -------------------------------------------------------- */

function buildMail(conf, zip, filename, body) {
  const b = 'b' + crypto.randomBytes(12).toString('hex');
  const enc = s => '=?UTF-8?B?' + Buffer.from(String(s)).toString('base64') + '?=';
  return [
    'From: ' + enc('גיבוי אתר שורשי המשפחה') + ' <' + conf.user + '>',
    'To: <' + conf.to + '>',
    'Subject: ' + enc(filename.replace(/\.zip$/, '')),
    'Date: ' + new Date().toUTCString(),
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="' + b + '"',
    '',
    '--' + b,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(body, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n'),
    ''
  ].join('\r\n') + '\r\n' +
    '--' + b + '\r\n' +
    'Content-Type: application/zip; name="' + enc(filename) + '"\r\n' +
    'Content-Transfer-Encoding: base64\r\n' +
    'Content-Disposition: attachment; filename="' + enc(filename) + '"\r\n\r\n' +
    zip.toString('base64').replace(/(.{76})/g, '$1\r\n') + '\r\n' +
    '--' + b + '--\r\n';
}

/* ---- entry point ----------------------------------------------------- */

async function run() {
  const conf = mailConf();
  if (!conf) { console.log('backup: mail is not set up yet - run: node setmail.js'); process.exit(0); }

  const notes = readNotes();
  const stamp = new Date().toISOString().slice(0, 10);
  const base = notesEntries(notes);
  const files = fileEntries(notes);

  let zip = zipStore(base.concat(files));
  let body =
    'גיבוי שבועי של אתר bezyevski.com\r\n\r\n' +
    'תאריך:   ' + stamp + '\r\n' +
    'הודעות:  ' + notes.length + '\r\n' +
    'קבצים:   ' + files.length + '\r\n\r\n';

  if (zip.length > MAX_ZIP) {
    zip = zipStore(base);
    body +=
      'הקבצים שאנשים צירפו לא נכנסו לגיבוי הזה כי הם גדולים מדי למייל.\r\n' +
      'ההודעות עצמן נמצאות כאן במלואן. את הקבצים אפשר להוריד מדף הניהול:\r\n' +
      'https://bezyevski.com/admin\r\n\r\n';
  }

  body += 'הגיבוי נשלח מהטלפון עצמו, אוטומטית. אין צורך לענות להודעה הזו.\r\n';

  await smtpSend(conf, buildMail(conf, zip, 'bezyevski-' + stamp + '.zip', body), conf.to);
  console.log('backup: sent ' + (zip.length / 1048576).toFixed(1) + ' MB to ' + conf.to);
}

run().catch(e => { console.error('backup failed: ' + e.message); process.exit(1); });
