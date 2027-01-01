/* The person card and the full-size image viewer. */
/* ---------- modal ---------- */
var modal=document.getElementById("modal"),lastFocus=null;
function openCard(key){
 var p=PE[key];if(!p)return;
 lastFocus=document.activeElement;
 var mr=document.getElementById("m-rel");mr.textContent=tx(p.r);mr.hidden=!tx(p.r);
 document.getElementById("m-name").textContent=tx(p.n);
 var ru=document.getElementById("m-ru");
 ru.textContent=(FT.L==="ru"?"":(p.n.ru||""));ru.hidden=!ru.textContent;
 var y=document.getElementById("m-yr");y.textContent=p.y||"";y.hidden=!p.y;
 document.getElementById("m-badges").innerHTML=badgeEl(p)+(p.hyp?'<span class="badge b-pr">'+esc(t("hyp"))+"</span>":"");
 var body=document.getElementById("m-body");body.textContent="";
 if(p.live){body.appendChild(el("p",null,"<em>"+esc(t("livingnote"))+"</em>"))}
 (p.b||[]).forEach(function(o){body.appendChild(el("p",null,tx(o)))});
 var ig=document.getElementById("m-imgs");ig.textContent="";
 (p.im||[]).forEach(function(pair){
  var f=el("figure"),im=el("img");
  im.src="assets/img/"+pair[0]+".jpg";im.alt=tx(pair[1]);im.loading="lazy";
  var cap=el("figcaption");cap.textContent=tx(pair[1]);
  f.appendChild(im);f.appendChild(cap);ig.appendChild(f);
 });
 var q=document.getElementById("m-q");
 if(p.q){q.innerHTML="<b>"+esc(t("openq"))+":</b> "+tx(p.q);q.hidden=false}else q.hidden=true;
 var s=document.getElementById("m-src");
 if(p.src){s.innerHTML=esc(t("src"))+": <a href=\"https://"+p.src+"\" rel=\"noopener nofollow\">"+esc(p.src)+"</a>";s.hidden=false}else s.hidden=true;
 modal.hidden=false;document.body.style.overflow="hidden";
 modal.querySelector(".sheet").scrollTop=0;
 requestAnimationFrame(function(){modal.classList.add("open")});
 modal.querySelector(".x").focus();
}
var closeT=null;
function closeCard(){
 modal.classList.remove("open");document.body.style.overflow="";
 clearTimeout(closeT);closeT=setTimeout(function(){modal.hidden=true},220);
 if(lastFocus)try{lastFocus.focus()}catch(e){}
}
modal.addEventListener("click",function(e){if(e.target.closest("[data-close]"))closeCard()});
document.addEventListener("keydown",function(e){
 if(e.key==="Escape"){if(!document.getElementById("lb").hidden)closeLb();else if(!modal.hidden)closeCard()}
 if(e.key==="Tab"&&!modal.hidden){
  var f=modal.querySelectorAll("button,a[href]"),a=f[0],z=f[f.length-1];
  if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}
  else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}
 }
});
document.addEventListener("click",function(e){
 var n=e.target.closest(".tn");if(n){if(n.dataset.drag)return;openCard(n.dataset.k);return}
 var ph=e.target.closest("button.ph");if(ph){openLb(ph.dataset.src,ph.dataset.alt)}
});

/* ---------- lightbox ---------- */
var lb=el("div");lb.id="lb";lb.hidden=true;
lb.innerHTML='<button type="button" aria-label="close">&times;</button><img alt="">';
document.body.appendChild(lb);
var lbT=null;
function openLb(src,alt){var i=lb.querySelector("img");i.src=src;i.alt=alt||"";
 clearTimeout(lbT);lb.hidden=false;requestAnimationFrame(function(){lb.classList.add("open")});
 lb.querySelector("button").focus()}
function closeLb(){lb.classList.remove("open");clearTimeout(lbT);lbT=setTimeout(function(){lb.hidden=true},180)}
lb.addEventListener("click",closeLb);
