/* Turns on the email backup. On the phone run:   node setmail.js
   Asks for the Gmail address and the 16-character App Password and stores them
   in data/mail.json, readable only by the owner. Nothing is printed back. */
const fs = require('fs'), path = require('path'), readline = require('readline');
const DATA = path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true });
const F = path.join(DATA, 'mail.json');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = q => new Promise(r => rl.question(q, a => r(a.trim())));

(async () => {
  console.log('\n--- email backup setup ---');
  console.log('You need a Google App password (16 letters), not your normal password.\n');
  const user = await ask('Your Gmail address: ');
  if (!/^[^@\s]+@[^@\s]+$/.test(user)) { console.log('That is not an email address.'); rl.close(); return; }
  const pass = (await ask('App password (16 letters, spaces are fine): ')).replace(/\s+/g, '');
  if (pass.length < 12) { console.log('That looks too short for an app password.'); rl.close(); return; }
  const to = (await ask('Send backups to [' + user + ']: ')) || user;
  fs.writeFileSync(F, JSON.stringify({ user, pass, to, host: 'smtp.gmail.com', port: 465 }, null, 1), { mode: 0o600 });
  try { fs.chmodSync(F, 0o600); } catch {}
  console.log('\nSaved. Sending a test message...');
  rl.close();
  const { smtpSend, buildMessage, mailConf } = require('./mailer');
  const conf = mailConf();
  const note = { id: 'setup-test', at: new Date().toISOString(), name: 'בדיקה',
                 contact: '', lang: 'he', files: [],
                 message: 'אם קיבלת את ההודעה הזאת, הגיבוי למייל עובד.' };
  try {
    await smtpSend(conf, buildMessage(conf, note, path.join(__dirname, 'uploads')), conf.to);
    console.log('Test message sent. Check your inbox.');
  } catch (e) {
    console.log('FAILED: ' + e.message);
    console.log('Usually this means the app password is wrong, or 2-step verification is off.');
  }
})();
