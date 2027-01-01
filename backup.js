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
   Past this we send the text of the notes alone and say so. The size is checked
   before anything is read, so an old phone never has to hold a huge archive in
   memory just to find out it is too big. */
const MAX_FILES_BYTES = 12 * 1024 * 1024;

const MARK = path.join(DATA, 'last-backup.json');

/* Exit codes, read by pull.sh:
     0  sent
     1  tried and failed - worth another go soon
     2  mail is not set up on this phone
     3  (no longer used - a short note goes out instead)   */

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

/* Every upload referenced by a note, as {path, name, size} - without reading
   the contents, so the total can be judged first. */
function listFiles(notes) {
  const out = [];
  for (const n of notes) {
    for (const f of (n.files || [])) {
      const base = path.basename(String(f.stored || ''));
      if (!base) continue;
      const p = path.join(UPLOADS, base);
      if (!p.startsWith(UPLOADS + path.sep)) continue;
      let size;
      try { size = fs.statSync(p).size; } catch { continue; }
      const orig = String(f.name || base).replace(/[\\/:*?"<>|]/g, '_');
      out.push({ p, size, name: 'קבצים/' + base.slice(0, 8) + '-' + orig });
    }
  }
  return out;
}

function readFileEntries(list) {
  const out = [];
  for (const f of list) {
    let data;
    try { data = fs.readFileSync(f.p); } catch { continue; }
    out.push({ name: f.name, data, mtime: new Date() });
  }
  return out;
}

/* What the data looked like when it was last backed up. If nothing has moved
   there is no point mailing the same archive again. */
function fingerprint(notes, files) {
  return {
    notes: notes.length,
    files: files.length,
    bytes: files.reduce((a, f) => a + f.size, 0),
    last: notes.length ? String(notes[notes.length - 1].at || '') : ''
  };
}

function sameAsLast(fp) {
  try {
    const prev = JSON.parse(fs.readFileSync(MARK, 'utf8'));
    return prev && prev.notes === fp.notes && prev.files === fp.files &&
           prev.bytes === fp.bytes && prev.last === fp.last;
  } catch { return false; }
}

/* ---- the mail -------------------------------------------------------- */

function buildMail(conf, zip, filename, body) {
  const b = 'b' + crypto.randomBytes(12).toString('hex');
  const enc = s => '=?UTF-8?B?' + Buffer.from(String(s)).toString('base64') + '?=';
  const head = [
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
  ].join('\r\n') + '\r\n';

  if (!zip) return head + '--' + b + '--\r\n';

  return head +
    '--' + b + '\r\n' +
    'Content-Type: application/zip; name="' + enc(filename) + '"\r\n' +
    'Content-Transfer-Encoding: base64\r\n' +
    'Content-Disposition: attachment; filename="' + enc(filename) + '"\r\n\r\n' +
    zip.toString('base64').replace(/(.{76})/g, '$1\r\n') + '\r\n' +
    '--' + b + '--\r\n';
}

/* ---- entry point ----------------------------------------------------- */

async function run() {
  const force = process.argv.includes('--force');

  const conf = mailConf();
  if (!conf) { console.log('backup: mail is not set up on this phone - run: node setmail.js'); process.exit(2); }

  const notes = readNotes();
  const files = listFiles(notes);
  const fp = fingerprint(notes, files);

  const stamp = new Date().toISOString().slice(0, 10);

  /* Nothing new: still write, so that silence means something is wrong rather
     than nothing happened. A short note, with no archive attached. */
  if (!force && sameAsLast(fp)) {
    const body =
      'הכל עובד. אין הודעות חדשות באתר bezyevski.com מאז הגיבוי הקודם.\r\n\r\n' +
      'תאריך:   ' + stamp + '\r\n' +
      'הודעות:  ' + notes.length + '\r\n' +
      'קבצים:   ' + files.length + '\r\n\r\n' +
      'לא צורף קובץ כי שום דבר לא השתנה - הגיבוי האחרון עם התוכן עדיין תקף.\r\n' +
      'ההודעה הזו נשלחת אוטומטית כל יומיים. אם היא מפסיקה להגיע, משהו בשרת לא בסדר.\r\n';
    await smtpSend(conf, buildMail(conf, null, 'bezyevski-' + stamp, body), conf.to);
    console.log('backup: nothing new - sent the short note instead');
    process.exit(0);
  }

  const base = notesEntries(notes);
  const totalFiles = fp.bytes;
  const withFiles = totalFiles <= MAX_FILES_BYTES;

  const zip = withFiles ? zipStore(base.concat(readFileEntries(files))) : zipStore(base);

  let body =
    'גיבוי אוטומטי של אתר bezyevski.com\r\n\r\n' +
    'תאריך:   ' + stamp + '\r\n' +
    'הודעות:  ' + notes.length + '\r\n' +
    'קבצים:   ' + files.length + '\r\n\r\n';

  if (!withFiles) {
    body +=
      'הקבצים שאנשים צירפו לא נכנסו לגיבוי הזה: יחד הם ' +
      (totalFiles / 1048576).toFixed(1) + ' MB, יותר מדי למייל.\r\n' +
      'ההודעות עצמן נמצאות כאן במלואן. את הקבצים אפשר להוריד מדף הניהול:\r\n' +
      'https://bezyevski.com/admin\r\n\r\n';
  }

  body += 'הגיבוי נשלח מהטלפון עצמו, אוטומטית. אין צורך לענות להודעה הזו.\r\n';

  await smtpSend(conf, buildMail(conf, zip, 'bezyevski-' + stamp + '.zip', body), conf.to);
  try { fs.writeFileSync(MARK, JSON.stringify(fp)); } catch { }
  console.log('backup: sent ' + (zip.length / 1048576).toFixed(2) + ' MB to ' + conf.to +
              (withFiles ? '' : ' (messages only)'));
}

run().catch(e => { console.error('backup failed: ' + e.message); process.exit(1); });
