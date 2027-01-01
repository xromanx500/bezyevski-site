/* THE FAMILY TREE
   A real chart: ancestors along the top, Roman at the bottom, and lines
   showing who came from whom. Built from window.TREE in
   content/tree-structure.js.

   Five generations do not fit across a phone, so the chart lives on a surface
   you drag with a finger or the mouse, with a "fit to screen" button - the
   same thing the genealogy sites do. Cramming it into the width instead would
   make the boxes unreadable.

   Each person keeps their own box, so each has a card of their own, and
   brothers and sisters are boxes too rather than small grey text.

   Right-to-left: positions are worked out left to right, then mirrored when
   the page direction is rtl, so the chart reads the way the language does. */

var BOX_W=212, BOX_H=94, GAP_X=18, GAP_Y=62, PAD=26;

function badgeOf(p){return p.live?"live":(p.badge||"v")}
/* the verified / probable / hypothesis chip. The person card uses it too. */
function badgeEl(p){var k=badgeOf(p);return '<span class="badge b-'+k+'">'+esc(t(k==="live"?"living":k))+'</span>'}

/* a person and their brothers and sisters stand side by side in one row */
function groupOf(key){
 var sibs=(window.TREE.sibs||{})[key]||[];
 return [key].concat(sibs.filter(function(k){return !!PE[k]}));
}
function parentsOf(key){
 var p=(window.TREE.par||{})[key];
 if(!p)return [];
 return p.filter(function(k){return k&&PE[k]});
}

/* ---- step 1: how wide is the block above and including this person ---- */
function measure(key,seen,cache){
 if(cache[key])return cache[key];
 var own=groupOf(key).length*BOX_W+(groupOf(key).length-1)*GAP_X;
 var par=seen.indexOf(key)<0?parentsOf(key):[];
 var above=0;
 par.forEach(function(k,i){
  above+=measure(k,seen.concat(key),cache).w+(i?GAP_X*2:0);
 });
 var w=Math.max(own,above);
 cache[key]={w:w,own:own,above:above,par:par};
 return cache[key];
}

/* ---- step 2: give every box an x and a y ---- */
function assign(key,left,depth,seen,cache,out){
 var m=cache[key];
 var group=groupOf(key);

 // the parents go up first: where they land decides where this row belongs
 var kids=[];
 if(m.par.length){
  var cur=left+(m.w-m.above)/2;
  m.par.forEach(function(k,i){
   if(i)cur+=GAP_X*2;
   var cm=cache[k]||measure(k,seen.concat(key),cache);
   kids.push(assign(k,cur,depth+1,seen.concat(key),cache,out).boxes[0]);
   cur+=cm.w;
  });
 }

 /* Sit the row under the midpoint BETWEEN the two parent boxes, not under the
    middle of everything standing above them. One parent often carries a much
    wider family than the other, and centring on the block instead leaves the
    connecting line running a long way sideways to reach the child. */
 var ownLeft;
 if(kids.length){
  var mid=kids.reduce(function(a,b){return a+b.x+BOX_W/2},0)/kids.length;
  ownLeft=Math.max(left,Math.min(left+m.w-m.own,mid-m.own/2));
 }else{
  ownLeft=left+(m.w-m.own)/2;
 }

 var boxes=group.map(function(k,i){
  var b={key:k,x:ownLeft+i*(BOX_W+GAP_X),d:depth,y:0,main:i===0};
  out.nodes.push(b);return b;
 });

 if(kids.length)out.links.push({parents:kids,children:boxes});
 return {boxes:boxes};
}

/* a box standing on its own, outside the chart: search hits, the list of
   families we have not connected */
function node(key){
 var p=PE[key];if(!p)return document.createComment("missing "+key);
 var b=el("button","tn flat "+(p.side==="me"?"me-node":p.side+"-side")+(p.hyp?" hyp":""));
 b.type="button";b.dataset.k=key;
 var nm=el("span","tn-n");nm.textContent=tx(p.n);b.appendChild(nm);
 if(p.y){var y=el("span","tn-y");y.textContent=p.y;b.appendChild(y)}
 var rel=tx(p.r);
 if(rel){var r=el("span","tn-r");r.textContent=rel;b.appendChild(r)}
 var a=el("span","vh");a.textContent=" "+t("open");b.appendChild(a);
 return b;
}

function nodeBox(b){
 var p=PE[b.key];
 var el2=el("button","tn "+(p.side==="me"?"me-node":p.side+"-side")+(p.hyp?" hyp":"")+(b.main?"":" sib"));
 el2.type="button";el2.dataset.k=b.key;
 el2.style.left=b.x+"px";
 var nm=el("span","tn-n");nm.textContent=tx(p.n);el2.appendChild(nm);
 if(p.y){var y=el("span","tn-y");y.textContent=p.y;el2.appendChild(y)}
 var rel=tx(p.r);
 if(rel){var r=el("span","tn-r");r.textContent=rel;el2.appendChild(r)}
 var a=el("span","vh");a.textContent=" "+t("open");el2.appendChild(a);
 return el2;
}

function buildTree(){
 var host=document.getElementById("canvas");host.textContent="";
 var T=window.TREE;
 if(!T||!T.root||!PE[T.root])return;

 var cache={}, m=measure(T.root,[],cache);
 var out={nodes:[],links:[]};
 assign(T.root,0,0,[],cache,out);

 var maxD=0;out.nodes.forEach(function(n){if(n.d>maxD)maxD=n.d});
 var W=m.w+PAD*2;

 out.nodes.forEach(function(n){n.x=n.x+PAD});
 var rtl=(document.documentElement.getAttribute("dir")==="rtl");
 if(rtl)out.nodes.forEach(function(n){n.x=W-n.x-BOX_W});

 var frame=el("div","tree-frame");
 frame.tabIndex=0;
 frame.setAttribute("role","group");
 frame.setAttribute("aria-label",t("tchart")+" \u2014 "+t("tdrag"));
 var surface=el("div","tree-surface");
 surface.style.width=W+"px";

 /* The boxes go in with their heights left to the content, so nothing is
    ever cut off. Then the tallest one sets the spacing between rows and the
    lines are drawn to match.

    This runs again whenever the boxes change height - when the web fonts
    finish loading, or when the reader enlarges the text - because a row
    spacing measured once would leave the lines pointing at thin air. */
 out.nodes.forEach(function(b){ b.el=nodeBox(b); surface.appendChild(b.el) });

 var svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("class","tree-lines");svg.setAttribute("aria-hidden","true");
 var el3=document.createElementNS("http://www.w3.org/2000/svg","path");
 el3.setAttribute("class","tl");svg.appendChild(el3);
 surface.insertBefore(svg,surface.firstChild);

 function cx(b){return b.x+BOX_W/2}
 function placeRows(){
  var rowH=0;
  out.nodes.forEach(function(b){ b.el.style.height="auto"; });
  out.nodes.forEach(function(b){ var h=b.el.offsetHeight; if(h>rowH)rowH=h });
  if(rowH<BOX_H)rowH=BOX_H;
  var H=(maxD+1)*rowH+maxD*GAP_Y+PAD*2;
  out.nodes.forEach(function(b){
   b.y=(maxD-b.d)*(rowH+GAP_Y)+PAD;
   b.el.style.top=b.y+"px";
   b.el.style.height=rowH+"px";
  });
  surface.style.height=H+"px";
  svg.setAttribute("width",W);svg.setAttribute("height",H);

  var path="";
  out.links.forEach(function(L){
   var ps=L.parents,ks=L.children;
   var pBot=ps[0].y+rowH;                        // parents' row, lower edge
   var kTop=ks[0].y;                             // children's row, upper edge
   var barY=pBot+(kTop-pBot)/2;                  // the joining bar between them
   var mid=ps.reduce(function(s,b){return s+cx(b)},0)/ps.length;
   ps.forEach(function(b){ path+="M"+cx(b)+" "+pBot+"V"+barY })   // down from each parent
   if(ps.length>1){
    var xs=ps.map(cx);
    path+="M"+Math.min.apply(null,xs)+" "+barY+"H"+Math.max.apply(null,xs);
   }
   var sibBarY=barY+(kTop-barY)/2, kxs=ks.map(cx);
   path+="M"+mid+" "+barY+"V"+sibBarY;                            // down to the sibling bar
   if(ks.length>1)path+="M"+Math.min.apply(null,kxs)+" "+sibBarY+"H"+Math.max.apply(null,kxs);
   ks.forEach(function(b){ path+="M"+cx(b)+" "+sibBarY+"V"+kTop });// down into each child
  });
  el3.setAttribute("d",path);
  TV.H=H;
 }
 placeRows();
 window.__placeRows=placeRows;

 frame.appendChild(surface);
 host.appendChild(makeControls());
 host.appendChild(frame);

 if(T.hypo&&T.hypo.length){
  var box=el("section","hypo");
  box.appendChild(el("h3",null,esc(t("thypo"))));
  var ul=el("ul","hypo-list");
  T.hypo.forEach(function(k){
   if(!PE[k])return;
   var li=el("li");li.appendChild(node(k));ul.appendChild(li);
  });
  box.appendChild(ul);host.appendChild(box);
 }

 document.getElementById("pcount").textContent=Object.keys(PE).length;
 setupPan(frame,surface,W);
 placeRows();
 fitOrHome();

 if(document.fonts&&document.fonts.ready){
  document.fonts.ready.then(function(){placeRows();clampView();applyView()});
 }
 /* A box cannot be watched for this: placeRows locks its height, so it would
    never report a change. This probe carries the same text styling with its
    height left free, so it grows the moment the reader enlarges the text. */
 if(window.ResizeObserver){
  var probe=el("span","tn-probe");probe.textContent="M";
  surface.appendChild(probe);
  var rt2;
  new ResizeObserver(function(){
   clearTimeout(rt2);
   rt2=setTimeout(function(){placeRows();clampView();applyView()},120);
  }).observe(probe);
 }
}

/* ---------- moving around the chart ---------- */
var TV={x:0,y:0,z:1,W:0,H:0,frame:null,surface:null};

function applyView(){
 TV.surface.style.transform="translate("+TV.x+"px,"+TV.y+"px) scale("+TV.z+")";
}
function clampView(){
 var r=TV.frame.getBoundingClientRect();
 var w=TV.W*TV.z, h=TV.H*TV.z;
 // always leave part of the chart on screen, whichever way it is dragged
 var minX=Math.min(0,r.width-w), minY=Math.min(0,r.height-h);
 TV.x=Math.max(minX,Math.min(w>r.width?0:(r.width-w)/2,TV.x));
 TV.y=Math.max(minY,Math.min(h>r.height?0:(r.height-h)/2,TV.y));
}
/* The first thing a visitor sees: the youngest generation, readable, with
   the chart scrolled to it. Fitting all five generations into the frame
   makes the names too small to read - that is what the fit button is for. */
function homeView(){
 var r=TV.frame.getBoundingClientRect();
 TV.z=Math.min(1,Math.max(Math.min(r.width/TV.W,.85),.5));
 var root=TV.surface.querySelector(".tn.me-node")||TV.surface.querySelector(".tn");
 var rx=parseFloat(root.style.left||0)+BOX_W/2, ry=parseFloat(root.style.top||0)+BOX_H;
 TV.x=r.width/2-rx*TV.z;
 TV.y=r.height-40-ry*TV.z;
 clampView();applyView();
}
function fitView(){
 var r=TV.frame.getBoundingClientRect();
 TV.z=Math.min(1,Math.max(.22,Math.min(r.width/TV.W,r.height/TV.H)));
 TV.x=(r.width-TV.W*TV.z)/2;
 TV.y=(r.height-TV.H*TV.z)/2;
 applyView();
}
function zoomBy(f){
 var r=TV.frame.getBoundingClientRect(), z2=Math.max(.22,Math.min(1.8,TV.z*f));
 // keep whatever is in the middle of the frame in the middle
 var cx=r.width/2,cy=r.height/2;
 TV.x=cx-(cx-TV.x)*(z2/TV.z); TV.y=cy-(cy-TV.y)*(z2/TV.z);
 TV.z=z2; clampView(); applyView();
}

function makeControls(){
 var bar=el("div","tree-ctl");
 function mk(cls,label,fn){
  var b=el("button","tc "+cls);b.type="button";
  b.setAttribute("aria-label",t(label));b.title=t(label);
  b.textContent=(cls==="zin"?"+":cls==="zout"?"\u2212":"\u25A3");
  b.addEventListener("click",fn);bar.appendChild(b);return b;
 }
 mk("zin","tzin",function(){zoomBy(1.25)});
 mk("zout","tzout",function(){zoomBy(.8)});
 mk("fit","tfit",function(){fitView()});
 var hint=el("span","tree-hint");hint.textContent=t("tdrag");bar.appendChild(hint);
 return bar;
}

function fitOrHome(){homeView()}

function setupPan(frame,surface,W){
 TV.frame=frame;TV.surface=surface;TV.W=W;

 var drag=null, moved=0;
 frame.addEventListener("pointerdown",function(e){
  if(e.button!==0&&e.pointerType==="mouse")return;
  drag={px:e.clientX,py:e.clientY,x:TV.x,y:TV.y,id:e.pointerId};moved=0;
  frame.classList.add("grabbing");
 });
 frame.addEventListener("pointermove",function(e){
  if(!drag||e.pointerId!==drag.id)return;
  var dx=e.clientX-drag.px, dy=e.clientY-drag.py;
  moved=Math.max(moved,Math.abs(dx)+Math.abs(dy));
  TV.x=drag.x+dx;TV.y=drag.y+dy;clampView();applyView();
 });
 function end(e){
  if(!drag)return;
  // a drag must not also count as opening the card it started on
  if(moved>6){var k=e&&e.target&&e.target.closest&&e.target.closest(".tn");if(k)k.dataset.drag="1";setTimeout(function(){if(k)delete k.dataset.drag},0)}
  drag=null;frame.classList.remove("grabbing");
 }
 frame.addEventListener("pointerup",end);
 frame.addEventListener("pointercancel",end);
 frame.addEventListener("pointerleave",end);

 // a keyboard user tabs through the boxes; bring each one into view
 frame.addEventListener("focusin",function(e){
  var n=e.target.closest(".tn");if(!n)return;
  var fr=frame.getBoundingClientRect(), nr=n.getBoundingClientRect();
  var dx=0,dy=0, m=24;
  if(nr.left<fr.left+m)dx=fr.left+m-nr.left;
  if(nr.right>fr.right-m)dx=fr.right-m-nr.right;
  if(nr.top<fr.top+m)dy=fr.top+m-nr.top;
  if(nr.bottom>fr.bottom-m)dy=fr.bottom-m-nr.bottom;
  if(dx||dy){TV.x+=dx;TV.y+=dy;clampView();applyView()}
 });

 // arrow keys move the chart when the frame itself has focus
 frame.addEventListener("keydown",function(e){
  if(e.target!==frame)return;
  var s=60,h={ArrowLeft:[s,0],ArrowRight:[-s,0],ArrowUp:[0,s],ArrowDown:[0,-s]}[e.key];
  if(!h)return;
  e.preventDefault();TV.x+=h[0];TV.y+=h[1];clampView();applyView();
 });

 var rt;
 window.addEventListener("resize",function(){clearTimeout(rt);rt=setTimeout(function(){clampView();applyView()},150)});
}
