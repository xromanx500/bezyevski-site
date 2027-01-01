/* The written sections: the opening, the story, the open questions and the
   notes on method. Each is redrawn when the language changes. */

function fillProse(id,items){
 var box=document.getElementById(id);if(!box)return;
 box.textContent="";
 (items||[]).forEach(function(s){box.appendChild(el("p",null,s))});
}

/* Every open question gets a button of its own. A reader who knows the answer
   to one of them should not have to scroll on and work out where to write:
   the button carries the question itself into the message box. */
function fillAsks(items){
 var ul=document.getElementById("unknownlist");if(!ul)return;
 ul.textContent="";
 (items||[]).forEach(function(s,i){
  var li=el("li");
  li.appendChild(el("div","ask-t",s));
  var b=el("button","ask-b");
  b.type="button";b.dataset.ask=String(i);
  b.textContent=t("iknow");
  li.appendChild(b);
  ul.appendChild(li);
 });
}

/* Carry the question into the note box and put the cursor after it, so the
   reader starts writing their answer rather than retyping the question. */
document.addEventListener("click",function(e){
 var b=e.target.closest(".ask-b");if(!b)return;
 var i=+b.dataset.ask;
 var q=(SE.unknown[FT.L]||[])[i]||"";
 var plain=q.replace(/<[^>]+>/g,"").trim();
 var box=document.getElementById("f-msg");
 var sec=document.getElementById("contact");
 if(sec)sec.scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"start"});
 if(box){
  box.value=plain+"\n\n";
  setTimeout(function(){box.focus();
   try{box.setSelectionRange(box.value.length,box.value.length)}catch(err){}
  },reducedMotion()?0:420);
 }
});
function reducedMotion(){
 try{return window.matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){return false}
}

function buildLists(){
 fillProse("introlist",SE.intro&&SE.intro[FT.L]);
 fillProse("storylist",SE.story&&SE.story[FT.L]);
 fillProse("aboutlist",SE.about[FT.L]);
 fillAsks(SE.unknown[FT.L]);
 document.getElementById("legaltext").textContent=window.LEGAL[FT.L];
}
