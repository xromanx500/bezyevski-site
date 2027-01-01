/* Name search. */
/* ---------- search ---------- */
var qi=document.getElementById("q"),res=document.getElementById("results");
qi.addEventListener("input",function(){
 var v=qi.value.trim().toLowerCase();res.textContent="";
 if(v.length<2)return;
 var hits=Object.keys(PE).filter(function(k){
  var p=PE[k];
  return [p.n.he,p.n.ru,p.n.en,tx(p.r)].join(" ").toLowerCase().indexOf(v)>-1;
 });
 if(!hits.length){res.appendChild(el("p","nores",esc(t("nores"))));return}
 var d=el("div","hitlist");hits.forEach(function(k){d.appendChild(node(k))});res.appendChild(d);
});
