/* The family tree: who sits where, and drawing the balloons.
   To move a person between branches, edit the window.TREE object below. */
/* ---------- tree ---------- */
function badgeOf(p){return p.live?"live":(p.badge||"v")}
function badgeEl(p){var k=badgeOf(p);return '<span class="badge b-'+k+'">'+esc(t(k==="live"?"living":k))+'</span>'}

function node(key,extraCls){
 var p=PE[key];if(!p)return document.createComment("missing "+key);
 var b=el("button","node "+(p.side==="me"?"me-node":p.side+"-side")+(p.hyp?" hyp":"")+(extraCls?" "+extraCls:""));
 b.type="button";b.dataset.k=key;
 var rel=tx(p.r);
 var nm=el("span","nm");nm.textContent=tx(p.n);b.appendChild(nm);
 var sub=p.y?(rel?p.y+" · "+rel:p.y):rel;
 if(sub){var y=el("span","yr");y.textContent=sub;b.appendChild(y)}
 // the visible text is the button's name; this only adds the action for screen readers
 var a=el("span","vh");a.textContent=" "+t("open");b.appendChild(a);
 return b;
}
function conn(){return el("div","conn")}

function coupleRow(keys,cls){
 var r=el("div","couple"+(cls?" "+cls:""));
 keys.forEach(function(k,i){ if(i) r.appendChild(el("span","amp","")); r.appendChild(node(k)) });
 return r;
}

function buildTree(){
 var c=document.getElementById("canvas");c.textContent="";
 var T=window.TREE;

 /* The family as it actually runs: the children, the couple they were born to,
    and above that each grandparent couple with its own line going back. */
 var top=el("div","stack top");
 top.appendChild(coupleRow(T.kids,"kids"));
 top.appendChild(conn());
 top.appendChild(coupleRow(T.parents));
 c.appendChild(top);
 c.appendChild(conn());

 var sides=el("div","sides");
 T.sides.forEach(function(d){
  var br=el("section","branch "+d.s);
  br.appendChild(el("h3",null,esc(t(d.t))));

  var gs=el("div","stack");
  gs.appendChild(coupleRow(d.couple));
  br.appendChild(gs);
  br.appendChild(conn());

  var legs=el("div","legs");
  d.legs.forEach(function(lg){
   var box=el("div","leg");
   box.appendChild(el("h4",null,esc(t(lg.t))));
   var st=el("div","stack");
   lg.rows.forEach(function(row,i){
    if(i)st.appendChild(conn());
    if(row.length>1){
     /* two separate couples in one generation - his parents and her parents */
     var pair=el("div","pairs");
     row.forEach(function(g){pair.appendChild(coupleRow(g))});
     st.appendChild(pair);
    } else st.appendChild(coupleRow(row[0]));
   });
   box.appendChild(st);
   if(lg.extra.length){
    var ex=el("div","leg extras");
    ex.appendChild(el("h4",null,esc(window.EXTRA[FT.L])));
    var es=el("div","stack gap");
    lg.extra.forEach(function(k){es.appendChild(node(k))});
    ex.appendChild(es);box.appendChild(ex);
   }
   legs.appendChild(box);
  });
  br.appendChild(legs);

  if(d.hypo.length){
   var h=el("div","hypo");h.appendChild(el("h4",null,esc(t("bg"))));
   var hs=el("div","stack gap");
   d.hypo.forEach(function(k){hs.appendChild(node(k))});
   h.appendChild(hs);br.appendChild(h);
  }
  sides.appendChild(br);
 });
 c.appendChild(sides);
 document.getElementById("pcount").textContent=Object.keys(PE).length;
}
