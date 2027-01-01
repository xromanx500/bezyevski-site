/* THE FAMILY TREE
   Drawn from window.TREE in content/tree-structure.js: start at one person and
   climb. Every person may have a father and a mother, and each of them may
   have their own, as deep as the research goes.

   Each pair of parents sits in its own box with their child's name on it -
   "Parents of Arkady" - so the link is stated, not left to the indentation.
   Boxes inside boxes is one drawing for every screen: it never runs out of
   width the way a fanned-out tree does by the fifth generation.
   Real <ul>/<li>, so a screen reader announces the nesting too. */

function badgeOf(p){return p.live?"live":(p.badge||"v")}
/* the verified / probable / hypothesis chip. The person card uses it too. */
function badgeEl(p){var k=badgeOf(p);return '<span class="badge b-'+k+'">'+esc(t(k==="live"?"living":k))+'</span>'}

/* "ארקדי (אברהם) אפשטיין" -> "ארקדי" : enough to label a box without wrapping */
function shortName(key){
 var p=PE[key];if(!p)return "";
 return String(tx(p.n)).split(/[\s(]/)[0];
}

function node(key,role,extraCls){
 var p=PE[key];if(!p)return document.createComment("missing "+key);
 var b=el("button","node "+(p.side==="me"?"me-node":p.side+"-side")+(p.hyp?" hyp":"")+(extraCls?" "+extraCls:""));
 b.type="button";b.dataset.k=key;
 if(role){var r=el("span","role");r.textContent=t(role);b.appendChild(r)}
 var nm=el("span","nm");nm.textContent=tx(p.n);b.appendChild(nm);
 var rel=tx(p.r);
 var sub=p.y?(rel?p.y+" · "+rel:p.y):rel;
 if(sub){var y=el("span","yr");y.textContent=sub;b.appendChild(y)}
 // the visible text is the button's name; this only adds the action for screen readers
 var a=el("span","vh");a.textContent=" "+t("open");b.appendChild(a);
 return b;
}

/* a parent not found yet - shown so the gap is visible, with nothing to open */
function unknownNode(role){
 var d=el("div","node unknown");
 var r=el("span","role");r.textContent=t(role);d.appendChild(r);
 var nm=el("span","nm");nm.textContent=t("tunk");d.appendChild(nm);
 return d;
}

/* the brothers and sisters of one person */
function sibsOf(key){
 var list=(window.TREE.sibs||{})[key];
 if(!list||!list.length)return null;
 var wrap=el("div","sibs");
 var h=el("span","sibs-l");h.textContent=t("tsibs");wrap.appendChild(h);
 var row=el("div","sibs-row");
 list.forEach(function(k){row.appendChild(node(k,null,"small"))});
 wrap.appendChild(row);
 return wrap;
}

/* One person, then the box holding their parents. Climbs until nothing
   further is known. `seen` stops a bad edit from looping for ever. */
function personLi(key,role,depth,seen){
 var li=el("li","pnode");
 li.appendChild(node(key,role));
 var s=sibsOf(key);if(s)li.appendChild(s);

 var par=(window.TREE.par||{})[key];
 if(par&&depth<12&&seen.indexOf(key)<0&&(par[0]||par[1])){
  // depth tint stops at 4 so the deepest generations stay readable
  var box=el("div","pbox d"+Math.min(depth+1,4));
  var lab=el("p","pbox-l");
  lab.textContent=t("tparof")+" "+shortName(key);
  box.appendChild(lab);
  var sub=el("ul","gen");
  sub.appendChild(par[0]?personLi(par[0],"tfather",depth+1,seen.concat(key)):wrapUnknown("tfather"));
  sub.appendChild(par[1]?personLi(par[1],"tmother",depth+1,seen.concat(key)):wrapUnknown("tmother"));
  box.appendChild(sub);
  li.appendChild(box);
 }
 return li;
}
function wrapUnknown(role){var li=el("li","pnode");li.appendChild(unknownNode(role));return li}

function buildTree(){
 var c=document.getElementById("canvas");c.textContent="";
 var T=window.TREE;
 if(!T||!T.root||!PE[T.root])return;

 var root=el("ul","gen root-gen");
 root.appendChild(personLi(T.root,null,0,[]));
 // the person the whole tree is drawn from, marked apart from their siblings
 var firstNode=root.querySelector(".node");
 if(firstNode)firstNode.classList.add("root-node");
 c.appendChild(root);

 if(T.hypo&&T.hypo.length){
  var box=el("section","hypo");
  box.appendChild(el("h3",null,esc(t("thypo"))));
  var ul=el("ul","hypo-list");
  T.hypo.forEach(function(k){var li=el("li");li.appendChild(node(k));ul.appendChild(li)});
  box.appendChild(ul);
  c.appendChild(box);
 }

 document.getElementById("pcount").textContent=Object.keys(PE).length;
}
