/* 'Still unknown' and 'About the research' lists, plus the footer note. */
/* ---------- lists ---------- */
function buildLists(){
 var ul=document.getElementById("unknownlist");ul.textContent="";
 SE.unknown[FT.L].forEach(function(s){ul.appendChild(el("li",null,s))});
 var ab=document.getElementById("aboutlist");ab.textContent="";
 SE.about[FT.L].forEach(function(s){ab.appendChild(el("p",null,s))});
 document.getElementById("legaltext").textContent=window.LEGAL[FT.L];
}
