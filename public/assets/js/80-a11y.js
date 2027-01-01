/* The accessibility toolbar and the accessibility statement.
   Every setting is a class on <html> plus one value in localStorage,
   so it survives a reload and applies to anything drawn later. */

var A11Y_KEY = "a11y-prefs";
var a11y = { scale: 1, contrast: false, links: false, still: false };
try { a11y = Object.assign(a11y, JSON.parse(localStorage.getItem(A11Y_KEY) || "{}")); } catch (e) {}

function a11ySave(){ try { localStorage.setItem(A11Y_KEY, JSON.stringify(a11y)); } catch (e) {} }

function a11yApply(){
  var h = document.documentElement;
  h.style.setProperty("--a11y-scale", a11y.scale);
  h.classList.toggle("a11y-size",     a11y.scale !== 1);
  h.classList.toggle("a11y-contrast", !!a11y.contrast);
  h.classList.toggle("a11y-links",    !!a11y.links);
  h.classList.toggle("a11y-still",    !!a11y.still);
  var out = document.getElementById("a11y-size-out");
  if (out) out.textContent = Math.round(a11y.scale * 100) + "%";
  [["a11y-contrast-btn","contrast"],["a11y-links-btn","links"],["a11y-still-btn","still"]]
    .forEach(function(p){
      var b = document.getElementById(p[0]);
      if (b) b.setAttribute("aria-pressed", String(!!a11y[p[1]]));
    });
}

function a11yStep(by){
  a11y.scale = Math.min(2, Math.max(1, Math.round((a11y.scale + by) * 10) / 10));
  a11ySave(); a11yApply();
}
function a11yToggle(k){ a11y[k] = !a11y[k]; a11ySave(); a11yApply(); }
function a11yReset(){ a11y = { scale:1, contrast:false, links:false, still:false }; a11ySave(); a11yApply(); }

/* ---- the panel ---- */
var a11yBtn, a11yPanel, a11yLastFocus = null;
function a11yOpen(){
  a11yPanel.classList.add("open");
  a11yBtn.setAttribute("aria-expanded","true");
  a11yLastFocus = document.activeElement;
  a11yPanel.querySelector("button, a").focus();
}
function a11yClose(back){
  a11yPanel.classList.remove("open");
  a11yBtn.setAttribute("aria-expanded","false");
  if (back !== false) a11yBtn.focus();
}

/* ---- the statement dialog ---- */
function declOpen(){
  var S = window.STATEMENT, L = S[FT.L] || S.he;
  document.getElementById("decl-title").textContent = L.title;
  var body = document.getElementById("decl-body");
  body.textContent = "";
  L.body.forEach(function(p){ body.appendChild(el("p", null, p)); });
  document.getElementById("decl-coord").innerHTML =
    "<div><b>" + esc(L.coordLabel) + ":</b> " + esc(S.coordinator.name) + "</div>" +
    '<div><b>' + esc(L.mailLabel) + ':</b> <a dir="ltr" href="mailto:' + esc(S.coordinator.email) + '">' + esc(S.coordinator.email) + "</a></div>" +
    "<div><b>" + esc(L.updatedLabel) + ":</b> " + esc(S.updated) + "</div>";
  var d = document.getElementById("decl");
  d.hidden = false;
  requestAnimationFrame(function(){ d.classList.add("open"); });
  document.body.style.overflow = "hidden";
  d.querySelector(".x").focus();
}
var declT = null;
function declClose(){
  var d = document.getElementById("decl");
  d.classList.remove("open");
  document.body.style.overflow = "";
  clearTimeout(declT); declT = setTimeout(function(){ d.hidden = true; }, 220);
  a11yBtn.focus();
}

/* the same dialog shows the terms of use and the privacy policy */
function docOpen(key){
  var D = window.DOCS[key]; if (!D) return;
  document.getElementById("decl-title").textContent = D.title[FT.L] || D.title.he;
  document.getElementById("decl-body").innerHTML = D.html;
  document.getElementById("decl-coord").innerHTML = "";
  var d = document.getElementById("decl");
  d.hidden = false;
  requestAnimationFrame(function(){ d.classList.add("open"); });
  d.querySelector(".sheet").scrollTop = 0;
  document.body.style.overflow = "hidden";
  d.querySelector(".x").focus();
}

function a11yInit(){
  a11yBtn   = document.getElementById("a11y-btn");
  a11yPanel = document.getElementById("a11y-panel");

  a11yBtn.addEventListener("click", function(){
    a11yPanel.classList.contains("open") ? a11yClose() : a11yOpen();
  });
  document.getElementById("a11y-bigger") .addEventListener("click", function(){ a11yStep(+0.1); });
  document.getElementById("a11y-smaller").addEventListener("click", function(){ a11yStep(-0.1); });
  document.getElementById("a11y-contrast-btn").addEventListener("click", function(){ a11yToggle("contrast"); });
  document.getElementById("a11y-links-btn")   .addEventListener("click", function(){ a11yToggle("links"); });
  document.getElementById("a11y-still-btn")   .addEventListener("click", function(){ a11yToggle("still"); });
  document.getElementById("a11y-reset")       .addEventListener("click", a11yReset);
  document.getElementById("a11y-decl").addEventListener("click", function(e){ e.preventDefault(); a11yClose(false); declOpen(); });

  document.getElementById("decl").addEventListener("click", function(e){
    if (e.target.closest("[data-close]")) declClose();
  });

  // footer links and the notice next to the form
  document.addEventListener("click", function(e){
    var a = e.target.closest("[data-doc]");
    if (a) { e.preventDefault(); declBack = a; docOpen(a.dataset.doc); return; }
    var fd = e.target.closest("#foot-decl");
    if (fd) { e.preventDefault(); declBack = fd; declOpen(); }
  });

  // click outside closes the panel
  document.addEventListener("click", function(e){
    if (!a11yPanel.classList.contains("open")) return;
    if (!a11yPanel.contains(e.target) && !a11yBtn.contains(e.target)) a11yClose(false);
  });

  // Esc closes whichever is open; Tab stays inside the statement dialog
  document.addEventListener("keydown", function(e){
    var d = document.getElementById("decl");
    if (e.key === "Escape") {
      if (!d.hidden) { declClose(); return; }
      if (a11yPanel.classList.contains("open")) a11yClose();
      return;
    }
    if (e.key === "Tab" && !d.hidden) {
      var f = d.querySelectorAll("button, a[href]");
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  a11yApply();
}
