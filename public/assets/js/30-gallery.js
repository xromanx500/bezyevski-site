/* Documents and photographs grid. */
/* ---------- gallery ---------- */
function buildGallery(){
 var g=document.getElementById("gallery");g.textContent="";
 Object.keys(PE).forEach(function(k){
  var p=PE[k];(p.im||[]).forEach(function(pair){
   var f=el("figure"),b=el("button","ph");b.type="button";
   b.dataset.src="assets/img/"+pair[0]+".jpg";b.dataset.alt=tx(pair[1]);
   b.setAttribute("aria-label",tx(pair[1]));
   var im=el("img");im.src=b.dataset.src;im.alt=tx(pair[1]);im.loading="lazy";
   b.appendChild(im);f.appendChild(b);
   var cap=el("figcaption");cap.innerHTML="<b>"+esc(tx(p.n))+"</b><br>"+esc(tx(pair[1]));
   f.appendChild(cap);g.appendChild(f);
  });
 });
}
