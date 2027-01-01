/* Starts everything. Must load last. */
/* ---------- boot ---------- */
/* Language comes from the address first, so a link can open in a chosen language:
     bezyevski.com/?lang=ru   bezyevski.com/?lang=en   bezyevski.com/?lang=he
   Otherwise whatever the visitor chose last time, otherwise Hebrew. */
var fromUrl=null;
try{
  var m=location.search.match(/[?&]lang=(he|ru|en)\b/i);
  if(m) fromUrl=m[1].toLowerCase();
}catch(e){}
var saved=null;try{saved=localStorage.getItem("lang")}catch(e){}
applyLang(U[fromUrl]?fromUrl:(U[saved]?saved:"he"));
a11yInit();
