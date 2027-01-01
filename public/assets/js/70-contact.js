/* The contact form: WhatsApp, email, and direct upload on the live site. */
/* ---------- contact form ---------- */
var WA="972523055407", MAIL="XROMANX500@gmail.com";
var SUBJ={he:"הערה לאתר שורשי משפחת בזוייבסקי",ru:"Сообщение для сайта «Корни семьи Безуевских»",en:"A note for the Bezuevsky Family Roots page"};
var fn=document.getElementById("f-name"),fm=document.getElementById("f-msg"),fmsg=document.getElementById("formmsg");
function compose(){
 var n=fn.value.trim(),m=fm.value.trim();
 if(!m){
  // the error is text, not just a colour, and the field is marked invalid
  // so a screen reader announces it when focus lands there
  fm.setAttribute("aria-invalid","true");
  fmsg.style.color="var(--red)";
  fmsg.textContent=t("fempty");
  fm.focus();
  return null;
 }
 fm.removeAttribute("aria-invalid");
 fmsg.style.color="var(--green)";
 return (n?n+":\n":"")+m;
}
// typing clears the error state
fm.addEventListener("input",function(){
 if(fm.getAttribute("aria-invalid")==="true"){fm.removeAttribute("aria-invalid");fmsg.textContent=""}
});
var goBusy=false;
function go(url){
 if(goBusy)return;            // a fast double click would otherwise open two windows
 goBusy=true;setTimeout(function(){goBusy=false},1200);
 var a=document.createElement("a");a.href=url;a.rel="noopener";a.target="_blank";
 document.body.appendChild(a);a.click();a.remove();
}
document.getElementById("send-wa").addEventListener("click",function(){
 var b=compose();if(b===null)return;
 go("https://wa.me/"+WA+"?text="+encodeURIComponent(b));
 fmsg.textContent=t("wopen");
});
document.getElementById("send-mail").addEventListener("click",function(){
 var b=compose();if(b===null)return;
 go("mailto:"+MAIL+"?subject="+encodeURIComponent(SUBJ[FT.L])+"&body="+encodeURIComponent(b));
 fmsg.textContent=t("mopen");
});
/* ---------- live server mode (upload + direct send) ---------- */
var LIVE=/(^|\.)bezyevski\.com$/i.test(location.hostname)||/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
var fc=document.getElementById("f-contact"),ff=document.getElementById("f-files"),
    fl=document.getElementById("filelist"),drop=document.getElementById("drop"),
    ss=document.getElementById("send-site");
var nofiles=document.getElementById("nofiles");
if(LIVE){
 document.getElementById("wrap-contact").hidden=false;
 ss.hidden=false;
 nofiles.hidden=true;
}else{
 drop.setAttribute("aria-disabled","true");
 ff.disabled=true;
}
function showFiles(){fl.textContent=ff.files.length?ff.files.length+" "+t("nfiles"):""}
if(ff){
 ff.addEventListener("change",showFiles);
 ["dragenter","dragover"].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.add("over")})});
 ["dragleave","drop"].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.remove("over")})});
 drop.addEventListener("drop",function(ev){if(ev.dataTransfer&&ev.dataTransfer.files.length){ff.files=ev.dataTransfer.files;showFiles()}});
}
function readFile(f){return new Promise(function(res,rej){
 var r=new FileReader();
 r.onload=function(){res({name:f.name,data:String(r.result).split(",")[1]})};
 r.onerror=rej;r.readAsDataURL(f);
});}
if(ss)ss.addEventListener("click",async function(){
 var b=compose();if(b===null)return;
 ss.disabled=true;fmsg.style.color="var(--ink2)";fmsg.textContent=t("sending");
 try{
  var files=[];
  for(var i=0;i<Math.min(ff?ff.files.length:0,10);i++)files.push(await readFile(ff.files[i]));
  var r=await fetch("/api/note",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({name:fn.value.trim(),contact:fc?fc.value.trim():"",message:fm.value.trim(),
    lang:FT.L,files:files,website:document.getElementById("f-hp").value})});
  var body=null; try{ body=await r.json(); }catch(e){}
  if(r.ok){fmsg.style.color="var(--green)";
   fmsg.textContent=t("sent")+(body&&body.storageFull?" "+t("storagefull"):"");
   fn.value="";fm.value="";if(fc)fc.value="";if(ff){ff.value="";fl.textContent=""}}
  else{fmsg.style.color="var(--red)";
   fmsg.textContent=r.status===429?t("ratelim"):(r.status===413?t("toobig"):t("failed"))}
 }catch(e){fmsg.style.color="var(--red)";fmsg.textContent=t("failed")}
 ss.disabled=false;
});
