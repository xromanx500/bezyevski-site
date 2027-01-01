/* core.js — shared helpers. Loads after the content files, before everything else.
   FT.L holds the current language code ("he" | "ru" | "en"). */
var FT = { L: "he" };
function t(k){ return (window.UI[FT.L] && window.UI[FT.L][k]) || k; }
function tx(o){ return o ? (o[FT.L] || o.he) : ""; }
function el(tag, cls, html){
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
function esc(s){
  return String(s).replace(/[<>&"]/g, function(c){
    return { "<":"&lt;", ">":"&gt;", "&":"&amp;", '"':"&quot;" }[c];
  });
}
var PE = window.PEOPLE, U = window.UI, SE = window.SECTIONS;
