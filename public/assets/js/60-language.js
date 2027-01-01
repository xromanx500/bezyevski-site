/* Switching between Hebrew, Russian and English. */
/* ---------- language ---------- */
function applyLang(code){
 FT.L=code;var c=U[FT.L];
 document.documentElement.lang=c.lang;document.documentElement.dir=c.dir;
 document.querySelectorAll("[data-t]").forEach(function(e){e.textContent=t(e.dataset.t)});
 document.querySelectorAll("[data-tp]").forEach(function(e){e.placeholder=t(e.dataset.tp)});
 document.querySelectorAll("[data-ta]").forEach(function(e){e.setAttribute("aria-label",t(e.dataset.ta))});
 document.querySelectorAll(".langbar button").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.lang===FT.L))});
 buildTree();buildGallery();buildLists();
 if(!modal.hidden){modal.classList.remove("open");modal.hidden=true;document.body.style.overflow=""}
 qi.value="";res.textContent="";if(fmsg)fmsg.textContent="";if(ff&&ff.files.length)showFiles();
 try{localStorage.setItem("lang",FT.L)}catch(e){}
 /* Keep the address in step, so whatever is on screen can be copied and shared
    and will open in the same language for whoever receives it. */
 try{
  var u=new URL(location.href);
  if(FT.L==="he") u.searchParams.delete("lang"); else u.searchParams.set("lang",FT.L);
  history.replaceState(null,"",u.pathname+(u.search||"")+u.hash);
 }catch(e){}
}
document.querySelector(".langbar").addEventListener("click",function(e){
 var b=e.target.closest("button[data-lang]");if(b)applyLang(b.dataset.lang);
});
