'use strict';
/* Sends each incoming note to the owner's mailbox, as a backup copy.
   Written against the SMTP protocol directly so the phone needs no npm packages.
   Credentials live in data/mail.json, which is never served to the web. */

const tls = require('tls');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CONF = path.join(__dirname, 'data', 'mail.json');
const MAX_ATTACH = 6 * 1024 * 1024;      // skip anything bigger, to keep the mail deliverable
const MAX_TOTAL  = 18 * 1024 * 1024;

function mailConf() {
  try {
    const c = JSON.parse(fs.readFileSync(CONF, 'utf8'));
    return (c.user && c.pass && c.to) ? c : null;
  } catch { return null; }
}

/* --- minimal SMTP conversation --------------------------------------- */
function smtpSend(conf, message, envelopeTo) {
  return new Promise((resolve, reject) => {
    const host = conf.host || 'smtp.gmail.com';
    const port = conf.port || 465;
    const sock = tls.connect({ host, port, servername: host }, () => {});
    let buf = '';
    let step = 0;
    const script = [
      { expect: 220, send: 'EHLO bezyevski.com' },
      { expect: 250, send: 'AUTH LOGIN' },
      { expect: 334, send: Buffer.from(conf.user).toString('base64') },
      { expect: 334, send: Buffer.from(conf.pass).toString('base64') },
      { expect: 235, send: 'MAIL FROM:<' + conf.user + '>' },
      { expect: 250, send: 'RCPT TO:<' + envelopeTo + '>' },
      { expect: 250, send: 'DATA' },
      { expect: 354, send: null },      // the message body goes here
      { expect: 250, send: 'QUIT' }
    ];
    const done = (err) => {
      sock.removeAllListeners();
      try { sock.end(); } catch {}
      err ? reject(err) : resolve();
    };
    const timer = setTimeout(() => done(new Error('smtp timeout')), 45000);
    sock.setEncoding('utf8');
    sock.on('error', e => { clearTimeout(timer); done(e); });
    sock.on('data', chunk => {
      buf += chunk;
      // a reply is complete when a line reads "250 ..." rather than "250-..."
      let m;
      while ((m = /^(\d{3})(?:[ ](.*))?\r?\n/m.exec(lastLine(buf))) !== null) {
        const code = Number(m[1]);
        buf = '';
        const stepDef = script[step];
        if (!stepDef) { clearTimeout(timer); return done(null); }
        if (code !== stepDef.expect) {
          clearTimeout(timer);
          return done(new Error('smtp step ' + step + ' expected ' + stepDef.expect + ' got ' + code));
        }
        step++;
        if (step === 8) { sock.write(message + '\r\n.\r\n'); return; }   // after 354
        const next = script[step - 1].send;
        if (next === null) return;
        sock.write(next + '\r\n');
        if (step >= script.length) { clearTimeout(timer); return done(null); }
        return;
      }
    });
    function lastLine(s) {
      const lines = s.split(/\r?\n/).filter(Boolean);
      if (!lines.length) return '';
      const l = lines[lines.length - 1];
      return /^\d{3} /.test(l) ? l + '\n' : '';
    }
  });
}

/* --- build the MIME message ------------------------------------------ */
function buildMessage(conf, note, uploadsDir) {
  const b = 'b' + crypto.randomBytes(12).toString('hex');
  const enc = s => '=?UTF-8?B?' + Buffer.from(String(s)).toString('base64') + '?=';
  const when = new Date(note.at).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' });
  const subject = enc('הערה חדשה מהאתר' + (note.name ? ' — ' + note.name : ''));

  let text =
    'הערה חדשה התקבלה באתר bezyevski.com\r\n\r\n' +
    'שם:      ' + (note.name || '(לא נמסר)') + '\r\n' +
    'קשר:     ' + (note.contact || '(לא נמסר)') + '\r\n' +
    'שפה:     ' + (note.lang || '?') + '\r\n' +
    'התקבל:   ' + when + '\r\n' +
    'מזהה:    ' + note.id + '\r\n' +
    '\r\n--------------------------------------------\r\n\r\n' +
    note.message + '\r\n\r\n' +
    '--------------------------------------------\r\n' +
    'קבצים מצורפים: ' + (note.files.length || 0) + '\r\n';

  const parts = [];
  let total = 0;
  for (const f of note.files) {
    const p = path.join(uploadsDir, f.stored);
    let data = null;
    try { data = fs.readFileSync(p); } catch { }
    if (!data) continue;
    if (data.length > MAX_ATTACH || total + data.length > MAX_TOTAL) {
      text += 'קובץ שלא צורף כי הוא גדול מדי: ' + f.name + '\r\n';
      continue;
    }
    total += data.length;
    parts.push(
      '--' + b + '\r\n' +
      'Content-Type: application/octet-stream; name="' + enc(f.name) + '"\r\n' +
      'Content-Transfer-Encoding: base64\r\n' +
      'Content-Disposition: attachment; filename="' + enc(f.name) + '"\r\n\r\n' +
      data.toString('base64').replace(/(.{76})/g, '$1\r\n') + '\r\n'
    );
  }

  return [
    'From: ' + enc('אתר שורשי המשפחה') + ' <' + conf.user + '>',
    'To: <' + conf.to + '>',
    'Subject: ' + subject,
    'Date: ' + new Date().toUTCString(),
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="' + b + '"',
    '',
    '--' + b,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(text).toString('base64').replace(/(.{76})/g, '$1\r\n'),
    ''
  ].join('\r\n') + '\r\n' + parts.join('') + '--' + b + '--\r\n';
}

/* --- public entry point: never throws, never blocks the request ------- */
function mailNote(note, uploadsDir, log) {
  const conf = mailConf();
  if (!conf) return;                       // backup not configured yet
  setImmediate(async () => {
    try {
      await smtpSend(conf, buildMessage(conf, note, uploadsDir), conf.to);
      log('[mail] backup sent for ' + note.id);
    } catch (e) {
      log('[mail] FAILED for ' + note.id + ': ' + e.message);
    }
  });
}

module.exports = { mailNote, mailConf, buildMessage, smtpSend };
