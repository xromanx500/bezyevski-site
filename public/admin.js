const $=i=>document.getElementById(i);
function esc(s){return String(s).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]))}
function when(iso){const d=new Date(iso);return d.toLocaleString('he-IL',{dateStyle:'short',timeStyle:'short'})}
const IMG=/\.(jpg|jpeg|png|webp|gif)$/i;

async function load(){
 const r=await fetch('/admin/notes');
 if(r.status===401){$('login').hidden=false;$('logoutrow').hidden=true;$('toolsrow').hidden=true;$('stats').hidden=true;$('list').innerHTML='';$('pw').focus();return}
 $('login').hidden=true;$('logoutrow').hidden=false;$('toolsrow').hidden=false;loadStats();
 const notes=await r.json();
 const unread=notes.filter(n=>!n.read).length;
 $('sub').innerHTML=notes.length+' הערות'+(unread?' · <span class="badge">'+unread+' חדשות</span>':'');
 if(!notes.length){$('list').innerHTML='<p class="empty">עדיין לא הגיעו הערות.</p>';return}
 $('list').innerHTML=notes.map(n=>`
  <div class="card ${n.read?'':'unread'}">
   <div class="meta">
    <b>${esc(n.name||'ללא שם')}</b>
    <span>${when(n.at)}</span>
    ${n.contact?'<span>'+esc(n.contact)+'</span>':''}
    ${n.lang?'<span>'+esc(n.lang)+'</span>':''}
   </div>
   <p class="msg">${esc(n.message)}</p>
   ${n.files.length?'<div class="files">'+n.files.map(f=>
     '<a href="/admin/file/'+encodeURIComponent(f.stored)+'" target="_blank" rel="noopener">'+
     (IMG.test(f.stored)?'<img src="/admin/file/'+encodeURIComponent(f.stored)+'" alt="">':'')+
     '<span>'+esc(f.name)+'</span></a>').join('')+'</div>':''}
   <div class="row rowtop">
    <button data-id="${n.id}" data-read="${n.read?0:1}">${n.read?'סמן כלא נקרא':'סמן כנקרא'}</button>
   </div>
  </div>`).join('');
}
$('list').addEventListener('click',async e=>{
 const b=e.target.closest('button[data-id]');if(!b)return;
 await fetch('/admin/read',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({id:b.dataset.id,read:b.dataset.read==='1'})});
 load();
});
async function login(){
 $('err').textContent='';
 const r=await fetch('/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({pw:$('pw').value})});
 if(r.ok){$('pw').value='';load()}
 else $('err').textContent=r.status===429?'יותר מדי ניסיונות, המתן רבע שעה.':'סיסמה שגויה.';
}
$('go').addEventListener('click',login);
$('pw').addEventListener('keydown',e=>{if(e.key==='Enter')login()});
load();

$('logout').addEventListener('click',async function(){
 await fetch('/admin/logout',{method:'POST'});
 location.reload();
});


/* ---- מונה מבקרים ---- */
function tile(big,small){return '<div class="tile"><b>'+big+'</b><span>'+small+'</span></div>'}
const FLAG=c=>c.replace(/./g,ch=>String.fromCodePoint(127397+ch.charCodeAt(0)));
const CNAME={IL:'ישראל',US:'ארה"ב',RU:'רוסיה',BY:'בלארוס',UA:'אוקראינה',DE:'גרמניה',CA:'קנדה',GB:'בריטניה',AU:'אוסטרליה',FR:'צרפת',PL:'פולין',IT:'איטליה',ES:'ספרד',BR:'ברזיל',AR:'ארגנטינה',TH:'תאילנד',CY:'קפריסין',GE:'גאורגיה',KZ:'קזחסטן',NL:'הולנד',SE:'שוודיה',AT:'אוסטריה',CZ:'צ\'כיה',CH:'שוויץ',BE:'בלגיה',TR:'טורקיה',IN:'הודו',CN:'סין',JP:'יפן',ZA:'דרום אפריקה',MX:'מקסיקו'};
async function loadStats(){
 let s;try{const r=await fetch('/admin/stats');if(!r.ok)return;s=await r.json()}catch(e){return}
 if(!s||!s.total)return;
 $('stats').hidden=false;
 $('tiles').innerHTML=
   tile(s.total.u,'מבקרים בסך הכל')+
   tile(s.total.v,'צפיות בעמוד')+
   tile(s.today.u,'מבקרים היום')+
   tile(s.d7.u,'ב-7 הימים האחרונים')+
   tile(s.d30.u,'ב-30 הימים האחרונים');
 const max=Math.max(1,...s.series.map(x=>x.v));
 $('chart').innerHTML=s.series.length?s.series.map(x=>{
   const h=Math.round(x.v/max*100);
   const d=new Date(x.d+'T00:00:00');
   const lbl=d.toLocaleDateString('he-IL',{day:'numeric',month:'numeric'});
   return '<div class="bar" data-h="'+Math.max(h,2)+'" title="'+lbl+': '+x.v+' צפיות, '+x.u+' מבקרים">'+
          '<i></i><u>'+lbl+'</u></div>'
 }).join(''):'<p class="empty">אין עדיין נתונים.</p>';
 for(const b of $('chart').querySelectorAll('.bar')) b.firstChild.style.height=b.dataset.h+'%';
 $('countries').innerHTML=s.countries.length?s.countries.map(c=>
   '<span class="pill">'+FLAG(c.k)+' '+(CNAME[c.k]||c.k)+' <b>'+c.c+'</b></span>').join(''):
   '<span class="dim">עוד לא נרשמו מדינות.</span>';
 $('refs').innerHTML=s.refs.length?s.refs.map(c=>
   '<span class="pill">'+esc(c.k)+' <b>'+c.c+'</b></span>').join(''):
   '<span class="dim">כולם הגיעו ישירות לכתובת.</span>';
 const bots=s.total.b||0;
 $('statnote').textContent='נספר מאז '+s.since+'. '+(bots?'בנוסף '+bots+' כניסות של מנועי חיפוש וסורקים, שלא נספרו כמבקרים. ':'')+
   'הספירה לא משתמשת בעוגיות ולא שומרת אף כתובת IP.';
}

/* ---- הורדת הכל ---- */
$('dl').addEventListener('click',async()=>{
 const b=$('dl'),n=$('dlnote');
 b.disabled=true;n.textContent='מכין את הקובץ…';
 try{
  const r=await fetch('/admin/export');
  if(!r.ok)throw new Error('status '+r.status);
  const blob=await r.blob();
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='bezyevski-'+new Date().toISOString().slice(0,10)+'.zip';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  n.textContent='ירד ('+(blob.size/1048576).toFixed(1)+' MB).';
 }catch(e){n.textContent='ההורדה נכשלה. נסה שוב.'}
 b.disabled=false;
 setTimeout(()=>{n.textContent=''},8000);
});

/* ---- יומן השרת ---- */
$('showlog').addEventListener('click',async()=>{
 const box=$('logbox');
 if(!box.hidden){box.hidden=true;return}
 box.hidden=false;box.textContent='טוען…';
 try{
  const r=await fetch('/admin/log',{cache:'no-store'});
  if(!r.ok)throw new Error('status '+r.status);
  const d=await r.json();
  box.textContent=
   'גרסה: '+(d.version||'?')+'\n\n'+
   '=== עדכונים וגיבויים ===\n'+(d.pull||'(ריק)')+'\n\n'+
   '=== שומר הראש ===\n'+(d.watch||'(ריק)');
 }catch(e){box.textContent='לא הצלחתי לטעון את היומן: '+e.message}
});

/* ---- גיבוי עכשיו ---- */
$('bknow').addEventListener('click',async()=>{
 const b=$('bknow'),n=$('dlnote');
 b.disabled=true;n.textContent='מגבה ושולח…';
 try{
  const r=await fetch('/admin/backup-now',{method:'POST'});
  const d=await r.json().catch(()=>({}));
  n.textContent=(d.output||(r.ok?'נשלח.':'נכשל.'));
 }catch(e){n.textContent='הגיבוי נכשל: '+e.message}
 b.disabled=false;
 setTimeout(()=>{n.textContent=''},12000);
});

/* ---- הגדרות דואר ---- */
$('showmail').addEventListener('click',async()=>{
 const box=$('mailbox');
 if(!box.hidden){box.hidden=true;return}
 box.hidden=false;
 try{
  const d=await (await fetch('/admin/mail',{cache:'no-store'})).json();
  $('mailstate').textContent=d.set?('מוגדר כרגע: '+d.user+' → '+d.to):'עדיין לא מוגדר.';
  if(d.user)$('m_user').value=d.user;
  if(d.to)$('m_to').value=d.to;
 }catch(e){$('mailstate').textContent='לא הצלחתי לקרוא את ההגדרות.'}
});

$('m_save').addEventListener('click',async()=>{
 const b=$('m_save'),n=$('m_note');
 const user=$('m_user').value.trim(), pass=$('m_pass').value, to=$('m_to').value.trim()||user;
 if(!user||!pass){n.textContent='צריך כתובת וסיסמת אפליקציה.';return}
 b.disabled=true;n.textContent='שומר ושולח בדיקה…';
 try{
  const r=await fetch('/admin/mail',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({user,pass,to})});
  const d=await r.json().catch(()=>({}));
  if(r.ok){ $('m_pass').value=''; n.textContent='נשמר. מייל בדיקה נשלח אל '+to+'.';
            $('mailstate').textContent='מוגדר כרגע: '+user+' → '+to; }
  else if(d.error==='send_failed') n.textContent='גוגל לא קיבל את זה. בדרך כלל הסיסמה שגויה. ('+(d.detail||'')+')';
  else if(d.error==='short_pass')  n.textContent='סיסמת האפליקציה קצרה מדי.';
  else n.textContent='לא נשמר: '+(d.error||r.status);
 }catch(e){n.textContent='נכשל: '+e.message}
 b.disabled=false;
});
