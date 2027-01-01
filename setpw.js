// usage: node setpw.js            (asks for the password; it is never echoed or stored in history)
//        node setpw.js <password> (works too, but the password stays in the shell history)
const fs=require('fs'),path=require('path'),crypto=require('crypto');

function save(pw){
  pw=String(pw||'').trim();
  if(pw.length<6){console.error('\nPassword must be at least 6 characters. Nothing was changed.');process.exit(1)}
  const DATA=path.join(__dirname,'data');fs.mkdirSync(DATA,{recursive:true});
  const salt=crypto.randomBytes(16).toString('hex');
  const adminHash=crypto.scryptSync(pw,salt,32).toString('hex');
  const f=path.join(DATA,'config.json');
  let c={};try{c=JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){}
  fs.writeFileSync(f,JSON.stringify(Object.assign(c,{salt,adminHash}),null,1),{mode:0o600});
  try{fs.chmodSync(f,0o600)}catch(e){}
  console.log('\nAdmin password set. Only a hash is stored, never the password itself.');
  process.exit(0);
}

if(process.argv[2]){ save(process.argv[2]); }
else {
  const si=process.stdin;
  process.stdout.write('Choose an admin password (at least 6 characters): ');
  let pw='';
  if(si.isTTY) si.setRawMode(true);
  si.setEncoding('utf8');
  si.resume();
  si.on('data',ch=>{
    for(const c of ch){
      if(c==='\r'||c==='\n'||c==='\u0004'){
        if(si.isTTY) si.setRawMode(false);
        si.pause(); save(pw); return;
      }
      if(c==='\u0003'){ if(si.isTTY) si.setRawMode(false); console.log('\ncancelled'); process.exit(1) }
      if(c==='\u007f'||c==='\b'){ if(pw){pw=pw.slice(0,-1); process.stdout.write('\b \b')} continue }
      pw+=c; process.stdout.write('*');
    }
  });
  si.on('end',()=>save(pw));
}
