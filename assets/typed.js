/* Retyped questions: real text, maths with KaTeX, options you click inside the question, answer boxes where the
   answer lines were, and figures you can draw on.
   Data: window.QB_TYPED[questionId] = {b:[blocks]} from database/typed/<subtopic>.js (made by .claude/igcse-src/typeset.py).
   IGCSE.typed.has(q)                 the question has been retyped (and its file is loaded)
   IGCSE.typed.load(subtopics, cb)    load the files of these subtopics, then call back
   IGCSE.typed.render(box, q, opts)   -> controller, or null when the question has not been retyped
     opts.state     what was stored last time ({pick, d} for multiple choice, {v, d, m} for written questions)
     opts.onPick    (letter) multiple choice: an option was clicked
     opts.onChange  (state) a written answer or a drawing changed
     opts.onMark    (total, state) the student checked a written question (or changed a mark afterwards)
     opts.exam      true = no marking while answering (practice set); the caller reveals the result later
   controller: state(), paint(answer) show the right and the wrong option, lock(), check() mark a written question now, canMark
   IGCSE.typed.mark(q, state)         -> {total, of, parts:[{label, marks, got, auto, rows, points, text, self}]} or null (no usable mark scheme) */
window.IGCSE = window.IGCSE || {};
IGCSE.typed = (function () {
"use strict";
var SC = 1.32, NS = "http://www.w3.org/2000/svg", GRID = 0;
function el(tag, cls, html, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; }
function sv(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
/* $maths$ inside html; a number stays on one line with its unit, and a unit with its power */
function tex(s) {
  if (!s) return "";
  s = s.replace(/(\d) (?=\d{3}(?!\d))/g, "$1 ").replace(/(\d) (?=(?:m|s|kg|g|N|J|W|V|A|Hz|Pa|kPa|km|cm|mm|ms|kJ|MJ|kW|MW|kN|mA|kV|Ω|°C|K|h|min|l|ml)(?![A-Za-z]))/g, "$1 ");
  s = s.replace(/ = (?=[−-]?\d)/g, "\u00a0=\u00a0");
  if (s.indexOf("$") < 0) return s;
  s = s.replace(/(<([bi])>[^\s<>$]+<\/\2>|[^\s<>$]+)\$([\^_]\{[^$]*)\$/g, function (m, a, c, b) { return '<span class="tq-nw">' + a + "$" + b + "$</span>"; });
  return s.replace(/\$([^$]+)\$/g, function (m, t) {
    t = t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/[  ]/g, " ");
    if (window.katex) { try { var k = katex.renderToString(t, { throwOnError: true, displayMode: false }); return t.length < 28 ? '<span class="tq-nw">' + k + "</span>" : k; } catch (e) {} }
    return esc(t).replace(/\\d?frac\{((?:[^{}]|\{[^{}]*\})*)\}\{((?:[^{}]|\{[^{}]*\})*)\}/g, "($1)/($2)").replace(/\\text\{([^}]*)\}/g, "$1").replace(/\^\{([^}]*)\}/g, "<sup>$1</sup>").replace(/_\{([^}]*)\}/g, "<sub>$1</sub>").replace(/\\times/g, "×").replace(/\\div/g, "÷").replace(/\\[a-zA-Z]+\s?/g, "");
  });
}
function data(q) { return window.QB_TYPED && QB_TYPED[q.id]; }
function has(q) { return !!data(q); }
function same(key, label) { return key === label || key.indexOf(label + "(") === 0 || label.indexOf(key + "(") === 0; }

/* what the student wrote, by part key */
function answers(T, st) {
  var out = [], v = (st && st.v) || {};
  T.b.forEach(function (b, bi) {
    if (b.t === "lines") out.push({ key: b.key, bi: bi, text: v[bi] || "" });
    else if (b.t === "calc") out.push({ key: b.key, bi: bi, text: ((v[bi + "w"] || "") + " " + (v[bi] || "")).trim() });
    else if (b.t === "mk" || b.t === "canvas") out.push({ key: b.key, bi: bi, text: "", self: true });
    else if (b.t === "choose") out.push({ key: b.key, bi: bi, text: (v[bi] || "").split("|").join(", ").replace(/\$|\\times\s*|[{}]/g, function (m) { return m.indexOf("times") >= 0 ? "× " : ""; }) });
    else if (b.t === "tick") out.push({ key: b.key, bi: bi, text: (v[bi] || "").split("|").filter(Boolean).map(function (k) { return String(b.items[+k] || "").replace(/<[^>]+>|\$/g, ""); }).join("; ") });
    else if (b.t === "gaps") { var g = []; b.parts.forEach(function (x, k) { if (x === null && v[bi + ":" + k]) g.push(v[bi + ":" + k]); if (x && x.nuc != null) ["a", "b"].forEach(function (z) { if (v[bi + ":" + k + z]) g.push(v[bi + ":" + k + z]); }); }); out.push({ key: b.key, bi: bi, text: g.join(" ") }); }
    else if (b.t === "tab" && b.fill) { var t = []; Object.keys(v).forEach(function (k) { if (k.indexOf(bi + ":") === 0 && v[k]) t.push(v[k]); }); out.push({ key: b.key, bi: bi, text: t.join(" "), self: true }); }
  });
  return out;
}
function mark(q, st) {
  var T = data(q), parts = T && IGCSE.marker && IGCSE.marker.usable(q); if (!parts) return null;
  var ans = answers(T, st), m = (st && st.m) || {}, total = 0, res = [];
  parts.forEach(function (p) {
    if (!p.marks) return;
    var fs = ans.filter(function (f) { return f.key && same(f.key, p.label); }), text = fs.map(function (f) { return f.text; }).join(" ").trim();
    var r = IGCSE.marker.score(p, text), got = m[p.label] != null ? Math.max(0, Math.min(p.marks, +m[p.label] || 0)) : r.got;
    total += got;
    res.push({ label: p.label, marks: p.marks, got: got, auto: r.got, rows: r.rows, points: p.points, text: text, self: !text && fs.some(function (f) { return f.self; }), last: fs.length ? fs[fs.length - 1].bi : null });
  });
  return { total: total, of: q.marks, parts: res };
}

function figure(f, parent, cls) {
  var wrap = el("div", "tq-fig" + (cls || ""), null, parent), inner = el("div", "tq-figin", null, wrap);
  inner.style.width = Math.round(f.w * SC) + "px";
  inner.innerHTML = '<svg class="tq-svg" viewBox="0 0 ' + f.w + " " + f.h + '" font-family="Arial, Helvetica, sans-serif" fill="currentColor" role="img" aria-label="' + esc(f.cap || "Figure") + '">' + (f.svg || "") + "</svg>";
  if (f.cap) { var cm = /^((?:Fig\.|Figure|Table)\s*[\d.]*\d)(\s.+)$/.exec(f.cap); el("div", "tq-cap", cm ? esc(cm[1]) + '<span class="tq-capn">' + esc(cm[2]) + "</span>" : esc(f.cap), wrap); }
  return { wrap: wrap, inner: inner, svg: inner.firstChild };
}

/* a transparent layer over a figure for drawing: freehand, straight line, point, undo, clear */
var ICON = { pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', line: '<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/>', point: '<path d="M7 7l10 10M17 7L7 17"/>',
  undo: '<path d="M9 7L4 12l5 5M4 12h10a5 5 0 010 10h-2"/>', clear: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>' };
function drawLayer(fig, f, strokes, changed, open) {
  var svg = sv("svg", { "class": "tq-draw", viewBox: "0 0 " + f.w + " " + f.h }, fig.inner), bar = el("div", "tq-tools"), tool = null, cur = null, btns = {};
  fig.wrap.insertBefore(bar, fig.inner);
  function btn(k, label, title, fn) { var b = el("button", "tq-tool" + (k === "open" ? "" : " more"), '<svg viewBox="0 0 24 24">' + ICON[k === "open" ? "pen" : k] + "</svg>" + label, bar); b.type = "button"; b.title = title; b.onclick = fn; btns[k] = b; return b; }
  btn("open", "Draw", "Draw on this figure", function () { var on = !bar.classList.contains("open"); bar.classList.toggle("open", on); pick(on ? "p" : null); });
  btn("pen", "Pen", "Draw freehand", function () { pick("p"); });
  btn("line", "Line", "Draw a straight line: press, drag, let go", function () { pick("l"); });
  btn("point", "Point", "Mark a point with a cross", function () { pick("x"); });
  btn("undo", "Undo", "Remove the last mark", function () { strokes.pop(); paint(); changed(); });
  btn("clear", "Clear", "Remove everything you drew", function () { strokes.length = 0; paint(); changed(); });
  function pick(t) { tool = t; btns.pen.classList.toggle("on", t === "p"); btns.line.classList.toggle("on", t === "l"); btns.point.classList.toggle("on", t === "x"); svg.classList.toggle("on", !!t); btns.open.classList.toggle("on", !!t); }
  function d(s) { if (s.k === "x") { var p = s.pts[0], r = 3; return "M" + (p[0] - r) + " " + (p[1] - r) + "L" + (p[0] + r) + " " + (p[1] + r) + "M" + (p[0] + r) + " " + (p[1] - r) + "L" + (p[0] - r) + " " + (p[1] + r); }
    return s.pts.map(function (p, i) { return (i ? "L" : "M") + p[0] + " " + p[1]; }).join(""); }
  function paint() { while (svg.firstChild) svg.removeChild(svg.firstChild); strokes.concat(cur ? [cur] : []).forEach(function (s) { sv("path", { d: d(s) }, svg); }); }
  function pt(e) { var r = svg.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * f.w * 10) / 10, Math.round((e.clientY - r.top) / r.height * f.h * 10) / 10]; }
  svg.addEventListener("pointerdown", function (e) { if (!tool) return; e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch (x) {} var p = pt(e); cur = { k: tool, pts: tool === "x" ? [p] : [p, p] }; paint(); });
  svg.addEventListener("pointermove", function (e) { if (!cur) return; var p = pt(e); if (cur.k === "x") cur.pts[0] = p; else if (cur.k === "l") cur.pts[1] = p; else { var l = cur.pts[cur.pts.length - 1]; if (Math.abs(l[0] - p[0]) + Math.abs(l[1] - p[1]) > 0.8) cur.pts.push(p); } paint(); });
  function end() { if (!cur) return; var a = cur.pts[0], b = cur.pts[cur.pts.length - 1]; if (cur.k === "x" || cur.pts.length > 2 || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 2) strokes.push(cur); cur = null; paint(); changed(); }
  svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
  if (strokes.length || open) bar.classList.add("open");
  paint();
}

function render(box, q, opts) {
  var T = data(q); if (!T) return null;
  opts = opts || {};
  var mcq = q.type === "mcq", st = opts.state || {}, root = el("div", "tq" + (mcq ? " tq-mcq" : " tq-theory"), null, box);
  var picks = [], anchor = {}, state = mcq ? { pick: st.pick || null, d: st.d || {} } : { v: st.v || {}, d: st.d || {}, m: st.m || {} }, locked = false;
  function changed() { if (opts.onChange) opts.onChange(state); }
  function pick(L) { if (locked) return; state.pick = L; picks.forEach(function (p) { p.el.classList.toggle("sel", p.l === L); p.el.setAttribute("aria-pressed", p.l === L); }); if (opts.onPick) opts.onPick(L); }
  function option(e, L) { picks.push({ el: e, l: L }); e.setAttribute("role", "button"); e.setAttribute("tabindex", 0); e.setAttribute("aria-label", "Answer " + L); e.setAttribute("aria-pressed", state.pick === L); if (state.pick === L) e.classList.add("sel");
    e.addEventListener("click", function () { pick(L); }); e.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(L); } }); }
  function marks(n, parent) { if (n != null) el("span", "tq-mk", "[" + n + "]", parent); }
  var rowEl = null;

  T.b.forEach(function (b, bi) {
    var ind = b["in"] ? " tq-in" + b["in"] : "";
    if (b.t === "p") {
      var p = el("div", "tq-p" + ind + (b.c ? " tq-c" : "") + (b.li ? " tq-li" : "") + (b.bul ? " tq-bul" : "") + (b.bank ? " tq-bank" : "") + (b.giv ? " tq-giv" : "") + (b.lab ? " tq-haslab" + (/\) \(/.test(b.lab) ? " two" : "") : ""), null, root);
      if (b.lab) el("span", "tq-lab", esc(b.lab), p);
      el("span", null, tex(b.x), p);
    } else if (b.t === "fig") {
      /* "row": the figure and the blanks after it share one line (an equation drawn as a picture, then "+ ....") */
      var fhost = root; if (b.row) { rowEl = el("div", "tq-frowin", null, el("div", "tq-frow" + ind, null, root)); fhost = rowEl; }
      var fg = figure(b, fhost, b.row ? "" : ind);
      if (b.hot && mcq) Object.keys(b.hot).forEach(function (L) {
        var g = sv("g", { "class": "tq-hot" }); sv("circle", { cx: b.hot[L][0], cy: b.hot[L][1], r: 9.5 }, g);
        sv("text", { x: b.hot[L][0], y: b.hot[L][1] + 4, "text-anchor": "middle", "font-size": 11.5, "font-weight": 700 }, g).textContent = L;
        fg.svg.appendChild(g); option(g, L);
      });
      state.d[bi] = state.d[bi] || []; drawLayer(fg, b, state.d[bi], changed);
    } else if (b.t === "tab") {
      var tw = el("div", "tq-tabw" + ind, null, root), tb = el("table", "tq-tab" + (b.opt ? " tq-topt" : "") + (b.rows[0] && b.rows[0].length >= 7 ? " tq-many" : ""), null, tw), hd = b.head || 0;
      b.rows.forEach(function (r, ri) {
        var tr = el("tr", ri < hd ? "tq-th" : "", null, tb), L = b.opt && ri >= hd ? r[0].replace(/<[^>]+>/g, "").trim() : null;
        // a heading over several columns: its row has empty cells right of it and a row of headings under it
        var nx = b.rows[ri + 1], under = ri < hd && nx && (ri + 1 < hd || nx.every(function (c) { return !c || /^<b>/.test(c); })), skip = 0;
        r.forEach(function (c, ci) {
          if (skip) { skip--; return; }
          var td = el(ri < hd ? "th" : "td", null, null, tr);
          if (under && c) { var n = 1; while (ci + n < r.length && !r[ci + n]) n++; if (n > 1) { td.colSpan = n; skip = n - 1; } }
          if (L && ci === 0) td.innerHTML = '<span class="tq-let">' + L + "</span>";
          else if (b.fill && b.tick && (b.tick === 1 || b.tick.indexOf(ci) >= 0) && ri >= hd && !c) {
            // a table whose empty cells are boxes to tick ("tick one box in Table 7.1")
            (function (id) {
              var tk = el("button", "tq-tcell" + (state.v[id] ? " on" : ""), null, td); tk.type = "button"; tk.setAttribute("aria-label", "Tick row " + (ri + 1) + ", column " + (ci + 1)); tk.setAttribute("aria-pressed", state.v[id] ? "true" : "false");
              tk.onclick = function () { if (locked) return; state.v[id] = state.v[id] ? "" : "✓"; tk.classList.toggle("on", !!state.v[id]); tk.setAttribute("aria-pressed", state.v[id] ? "true" : "false"); changed(); };
            })(bi + ":" + ri + ":" + ci);
          }
          else if (b.fill && ri >= hd && !c) { var inp = el("input", "tq-cell", null, td), id = bi + ":" + ri + ":" + ci; inp.value = state.v[id] || ""; inp.setAttribute("aria-label", "Table cell, row " + (ri + 1) + ", column " + (ci + 1)); inp.oninput = function () { state.v[id] = inp.value; changed(); }; }
          else if (b.fill && ri < hd && /\.{4,}/.test(c)) {
            // a heading with a place to write a reading: "θ1 = ........ °C"
            var m = c.split(/\.{4,}/), hin = el("input", "tq-cell tq-hcell", null, null), hk = bi + ":" + ri + ":" + ci;
            td.innerHTML = tex(m[0]); td.appendChild(hin); var tail = el("span", null, null, td); tail.innerHTML = tex(m.slice(1).join(""));
            hin.value = state.v[hk] || ""; hin.setAttribute("aria-label", "Reading in the heading of column " + (ci + 1)); hin.oninput = function () { state.v[hk] = hin.value; changed(); }; if (locked) hin.disabled = true;
          }
          else {
            td.innerHTML = tex(c);
            // a heading left open for its unit: "x /"
            if (b.fill && ri < hd && /\/\s*$/.test(c.replace(/<[^>]+>/g, ""))) { var hi = el("input", "tq-cell tq-hcell", null, td), hid = bi + ":" + ri + ":" + ci; hi.value = state.v[hid] || ""; hi.setAttribute("aria-label", "Unit for column " + (ci + 1)); hi.oninput = function () { state.v[hid] = hi.value; changed(); }; if (locked) hi.disabled = true; }
          }
        });
        if (L && mcq) { tr.classList.add("tq-row"); option(tr, L); }
      });
      if (b.key) anchor[bi] = tw;
    } else if (b.t === "opts") {
      var ol = el("div", "tq-opts" + (b.inline ? " tq-inline" : ""), null, root);
      b.items.forEach(function (it) { var o = el("div", "tq-o", '<span class="tq-let">' + it[0] + "</span><span>" + tex(it[1]) + "</span>", ol); option(o, it[0]); });
    } else if (b.t === "optfigs") {
      var og = el("div", "tq-optfigs", null, root);
      b.items.forEach(function (it) { var o = el("div", "tq-o tq-of", '<span class="tq-let">' + it[0] + "</span>", og); figure(it[1], o); option(o, it[0]); });
    } else if (b.t === "lines") {
      if (b.pre) el("div", "tq-prelab" + ind, tex(b.pre), root);
      var lw = el("div", "tq-ans" + ind, null, root), ta = el("textarea", null, null, lw); ta.rows = Math.max(1, Math.min(b.n > 12 ? 14 : 8, b.n)); ta.value = state.v[bi] || ""; ta.setAttribute("aria-label", "Answer " + (b.key || ""));
      ta.oninput = function () { state.v[bi] = ta.value; changed(); }; marks(b.marks, lw); anchor[bi] = lw;
    } else if (b.t === "calc") {
      var cw = el("div", "tq-ans tq-calc" + ind + (b.wide ? " wide" : ""), null, root);
      if (b.work) { var wk = el("textarea", "tq-work", null, cw); wk.rows = 3; wk.placeholder = "Working"; wk.value = state.v[bi + "w"] || ""; wk.setAttribute("aria-label", "Working " + (b.key || "")); wk.oninput = function () { state.v[bi + "w"] = wk.value; changed(); }; }
      if (b.pre || b.post || !b.work) {
        var row = el("div", "tq-crow", null, cw); if (b.pre) el("span", "tq-pre", tex(b.pre), row);
        var ci = el("input", null, null, row); ci.value = state.v[bi] || ""; ci.setAttribute("aria-label", "Answer " + (b.key || "")); ci.oninput = function () { state.v[bi] = ci.value; changed(); };
        if (b.post) el("span", "tq-post", tex(b.post), row); marks(b.marks, row);
      } else marks(b.marks, cw);
      anchor[bi] = cw;
    } else if (b.t === "tick") {
      /* statements with a box to tick */
      var tw2 = el("div", "tq-ans tq-tick" + ind, null, root), tl = el("div", "tq-ticks", null, tw2), on = (state.v[bi] || "").split("|").filter(Boolean);
      b.items.forEach(function (x, k) {
        var lb = el("label", "tq-tk" + (on.indexOf(String(k)) >= 0 ? " on" : ""), null, tl), cb = el("input", null, null, lb); cb.type = "checkbox"; cb.checked = on.indexOf(String(k)) >= 0;
        el("span", "tq-box", "", lb); el("span", null, tex(x), lb);
        cb.onchange = function () { if (locked) { cb.checked = !cb.checked; return; } var i = on.indexOf(String(k)); if (cb.checked && i < 0) on.push(String(k)); if (!cb.checked && i >= 0) on.splice(i, 1); lb.classList.toggle("on", cb.checked); state.v[bi] = on.join("|"); changed(); };
      });
      marks(b.marks, tw2); anchor[bi] = tw2;
    } else if (b.t === "gaps") {
      /* a sentence or a line with several blanks: each blank is its own box, in place */
      var gw = el("div", "tq-ans tq-gaps" + ind + (b.c ? " tq-gc" : ""), null, (T.b[bi - 1] || {}).row && rowEl ? rowEl : root), gl = el("div", "tq-gline", null, gw);
      b.parts.forEach(function (x, k) {
        if (x && x.nuc != null) {
          /* a nuclide to complete: nucleon number over proton number, then the symbol */
          var nw = el("span", "tq-nuc", null, gl), st = el("span", "tq-nucn", null, nw);
          ["a", "b"].forEach(function (z) { var given = z === "a" ? x.top : x.bot; if (given != null) { el("span", "tq-nucg", tex(given), st); return; } var ni = el("input", null, null, st), nid = bi + ":" + k + z; ni.value = state.v[nid] || ""; ni.setAttribute("aria-label", (z === "a" ? "Nucleon number" : "Proton number") + " in answer " + (b.key || "")); ni.oninput = function () { state.v[nid] = ni.value; changed(); }; });
          el("span", "tq-nucs", tex(x.nuc), nw); return;
        }
        if (x !== null) { el("span", null, tex(x), gl); return; }
        var gi = el("input", null, null, gl), id = bi + ":" + k; gi.value = state.v[id] || ""; gi.setAttribute("aria-label", "Blank in answer " + (b.key || "")); gi.oninput = function () { state.v[id] = gi.value; changed(); };
      });
      marks(b.marks, gw); anchor[bi] = gw;
    } else if (b.t === "choose") {
      var chw = el("div", "tq-ans tq-choose" + ind, null, root), chl = el("div", "tq-chips", null, chw), sel = (state.v[bi] || "").split("|").filter(Boolean);
      b.items.forEach(function (w) {
        var c = el("button", "tq-chip" + (sel.indexOf(w) >= 0 ? " on" : ""), w.indexOf("$") >= 0 ? tex(esc(w)) : esc(w), chl); c.type = "button"; c.setAttribute("aria-pressed", sel.indexOf(w) >= 0);
        c.onclick = function () { if (locked) return; var i = sel.indexOf(w); if (i >= 0) sel.splice(i, 1); else sel.push(w); c.classList.toggle("on", i < 0); c.setAttribute("aria-pressed", i < 0); state.v[bi] = sel.join("|"); changed(); };
      });
      marks(b.marks, chw); anchor[bi] = chw;
    } else if (b.t === "canvas") {
      /* a blank space to draw in, with a 5 mm grid */
      var gid = "tqg" + (++GRID), cf = { w: 430, h: b.h || 200, cap: "", svg: '<defs><pattern id="' + gid + '" width="14.17" height="14.17" patternUnits="userSpaceOnUse"><path d="M14.17 0H0V14.17" fill="none" stroke="currentColor" stroke-opacity=".16" stroke-width=".4"/></pattern></defs><rect width="430" height="' + (b.h || 200) + '" fill="url(#' + gid + ')"/>' };
      var cv = figure(cf, root, ind + " tq-canvas"); cv.svg.setAttribute("aria-label", "Space for your drawing"); state.d[bi] = state.d[bi] || []; drawLayer(cv, cf, state.d[bi], changed, true); anchor[bi] = cv.wrap;
    } else if (b.t === "mk") {
      var mw = el("div", "tq-ans tq-onlymk" + ind, null, root); marks(b.marks, mw); anchor[bi] = mw;
    }
  });
  var ctl = {
    state: function () { return state; },
    /* the answer boxes in order: [{key: part label such as "1(b)(i)", el}] (teacher pages hang things under them) */
    answers: function () { return Object.keys(anchor).map(function (bi) { return { key: T.b[bi].key, el: anchor[bi] }; }); },
    /* multiple choice: show which option was right */
    paint: function (answer) { locked = true; root.classList.add("done"); picks.forEach(function (p) { p.el.classList.toggle("right", p.l === answer); p.el.classList.toggle("wrong", p.l === state.pick && p.l !== answer); }); },
    lock: function (v) { locked = v !== false; root.classList.toggle("done", locked); if (!mcq) Array.prototype.forEach.call(root.querySelectorAll("textarea,input.tq-cell,.tq-crow input,.tq-gline input"), function (i) { i.readOnly = locked; }); },
    hasOptions: picks.length > 0, canMark: false, check: function () {}
  };
  if (!mcq && IGCSE.marker && IGCSE.marker.usable(q)) {
    var outs = {}, tot = null;
    ctl.canMark = true;
    ctl.check = function () {
      var r = mark(q, state);
      r.parts.forEach(function (p) {
        var o = outs[p.label], after = p.last != null ? anchor[p.last] : null;
        if (!o) { o = outs[p.label] = el("div", "tp-o tq-res"); if (after && after.parentNode) after.parentNode.insertBefore(o, after.nextSibling); else root.appendChild(o); }
        o.innerHTML = "";
        var head = el("div", "tp-m", null, o); el("span", null, p.label + " · " + (p.self ? "mark this part yourself " : "suggested mark "), head);
        var inp = el("input", null, null, head); inp.type = "number"; inp.min = 0; inp.max = p.marks; inp.value = p.got; inp.setAttribute("aria-label", "Mark for " + p.label);
        el("span", null, " / " + p.marks + (p.self ? "" : " · change it if you disagree"), head);
        inp.oninput = function () { state.m[p.label] = Math.max(0, Math.min(p.marks, +inp.value || 0)); show(); };
        var ul = el("ul", "tp-pts", null, o); p.points.forEach(function (pt, k) { if (/^\s*OR\b/.test(pt.t) && !pt.m) { el("li", "or", esc(pt.t), ul); return; } el("li", p.rows[k] ? "ok" : "", "<span>" + (p.rows[k] ? "✓" : "○") + "</span>" + esc(pt.t) + (pt.m ? " <i>[" + (pt.comp ? "C" : "") + pt.m + "]</i>" : ""), ul); });
      });
      function show() { var s = mark(q, state).total; if (tot) { tot.className = "fb " + (s >= q.marks / 2 ? "ok" : "bad"); tot.textContent = "Total " + s + " / " + q.marks; } if (opts.onMark) opts.onMark(s, state); }
      show();
    };
    if (!opts.exam) { var bar = el("div", "tq-check", null, root), go = el("button", "btn pri", "Check my answers", bar); go.type = "button"; tot = el("span", "fb", "", bar); go.onclick = ctl.check; }
  }
  return ctl;
}
/* load the retyped questions of some subtopics, then call back (database/typed/index.js lists the files that exist) */
var loaded = {};
function need(subs) { return (window.QB_TYPED_SUBS || []).filter(function (s) { return subs.indexOf(s) >= 0 && !loaded[s]; }); }
function load(subs, cb) {
  var list = need(subs), n = list.length;
  if (!n) { cb(); return; }
  list.forEach(function (s) { var sc = document.createElement("script"); sc.src = "database/typed/" + s + ".js"; sc.onload = sc.onerror = function () { loaded[s] = 1; if (!--n) cb(); }; document.head.appendChild(sc); });
}
return { render: render, has: has, load: load, need: need, mark: mark, tex: tex };
})();
