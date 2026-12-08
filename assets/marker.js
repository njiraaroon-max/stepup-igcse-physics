/* Typed answers for theory questions, marked against the mark scheme by keywords.
   Data: window.QB_MS[questionId] = [{label, marks, points:[{t, m, k, alt, comp}]}] from database/ms-parts.js.
   The mark is a suggestion: the student sees every marking point and can correct the total. */
IGCSE.marker = (function () {
"use strict";
var H = IGCSE.ui.H;
var STOP = {}; "the a an of is are was to in and as by on it its for that this with be or at from into than then so there their they which when will can has have had not no any form idea use used using correct e g eg ie i only also each both all one two three per same given shown owtte accept allow ignore ecf cao candidate candidates answer value mark marks".split(" ").forEach(function (w) { STOP[w] = 1; });
var SYN = [["increase", "increases", "increased", "increasing", "greater", "bigger", "larger", "more", "higher", "rises", "rise", "gains", "up"], ["decrease", "decreases", "decreased", "decreasing", "smaller", "less", "lower", "falls", "fall", "reduces", "reduced", "reduce", "down", "drops"], ["constant", "steady", "uniform", "same", "unchanged", "fixed"], ["speed", "velocity"], ["zero", "none", "nothing", "0"], ["force", "forces"], ["particles", "molecules", "atoms", "particle", "molecule", "atom"], ["energy", "energies"], ["thermal", "heat", "internal"], ["equal", "equals", "balanced", "balance", "balances"]];
var SMAP = {}; SYN.forEach(function (g, i) { g.forEach(function (w) { SMAP[w] = "syn" + i; }); });
function stem(w) { if (SMAP[w]) return SMAP[w]; w = w.replace(/(ing|ed|es|s)$/, function (x) { return w.length - x.length >= 3 ? "" : x; }); return SMAP[w] || w; }
function words(s) { return s.toLowerCase().replace(/[–−]/g, "-").replace(/[^a-z0-9.\-+ ]/g, " ").split(/\s+/).filter(function (w) { return w && !STOP[w] && !/^[-.+]+$/.test(w); }).map(stem); }
/* every number in a string, understanding 3.0 × 10^8, 3.0x10-8, 3e8 */
function numbers(s) {
  s = s.replace(/[–−]/g, "-").replace(/,(?=\d{3})/g, "").replace(/(\d)\s+(?=\d{3}\b)/g, "$1");
  s = s.replace(/([a-df-wyzA-Z])\s?\^?\s?-?\d(?![\d.])/g, "$1");   /* the 2 in m/s2 or cm^3 is part of the unit, not a number in the answer */
  var out = [], re = /(-?\d+(?:\.\d+)?)(?:\s*(?:[×x*]|times)\s*10\s*\^?\s*(-?\d+)|e(-?\d+))?/gi, m;
  while ((m = re.exec(s))) out.push(parseFloat(m[1]) * Math.pow(10, m[2] !== undefined ? +m[2] : m[3] !== undefined ? +m[3] : 0)); return out;
}
function alts(t) { return t.replace(/any (one|two|three|four|\d) (from|of):?/i, "").split(/\s+OR\s+|•|;\s+/).map(function (a) { return a.trim(); }).filter(Boolean); }
function compact(s) { return s.toLowerCase().replace(/\([^)]*\)/g, "").replace(/in any form|e\.g\.?/g, "").replace(/[–−]/g, "-").replace(/÷/g, "/").replace(/[×x*]/g, "").replace(/[^a-z0-9=/+\-.]/g, ""); }
/* does the answer earn this alternative? 0 = no, 1 = by words or formula, 2 = by a numerical answer */
function hit(alt, ans) {
  var bare = alt.replace(/\([^)]*\)/g, " ").trim(), nums = numbers(bare), an = numbers(ans);
  var w = words(bare.split(/\be\.?g\.?\b/i)[0]).filter(function (x) { return !/^\d/.test(x) && !/^[a-z]\d?$/.test(x); });
  if (/^[A-Z]$/.test(bare)) return new RegExp("(^|[^A-Za-z])" + bare + "([^A-Za-z]|$)").test(ans) ? 1 : 0;
  if (nums.length && words(bare).filter(function (x) { return !/^\d/.test(x); }).length <= 3) { var target = nums[nums.length - 1]; return an.some(function (v) { return Math.abs(v - target) <= Math.abs(target) * 0.021 + 1e-12; }) ? 2 : 0; }
  if (/=/.test(bare)) { var eq = alt.split(/\bin any form\b/)[0].split(/\be\.?g\.?\b/i).pop(), c = compact(eq); if (c.length >= 3 && c.length < 30 && compact(ans).indexOf(c) >= 0) return 1; }
  if (!w.length) return 0; var aw = {}; words(ans).forEach(function (x) { aw[x] = 1; }); var got = w.filter(function (x) { return aw[x]; }).length;
  return got >= Math.max(1, Math.ceil(w.length * 0.6)) ? 1 : 0;
}
function score(part, ans) {
  if (!ans.trim()) return { got: 0, rows: part.points.map(function () { return false; }) };
  var kind = [], rows = part.points.map(function (p, i) {
    var m = /any (one|two|three|four|\d) (from|of)/i.exec(p.t), hs = alts(p.t).map(function (a) { return hit(a, ans); }), n = hs.filter(Boolean).length; kind[i] = hs.indexOf(2) >= 0 ? 2 : n ? 1 : 0;
    return m ? Math.min(p.m || 1, n) : (n > 0 ? (p.m || 1) : 0);
  });
  /* a correct final numerical answer earns every mark for a calculation */
  var last = -1; part.points.forEach(function (p, i) { if (!p.alt && p.m && !p.comp) last = i; });
  var calc = part.points.every(function (p) { return p.alt || !p.m || /[ACM]/.test(p.k || ""); });
  if (last >= 0 && kind[last] === 2 && calc) return { got: part.marks, rows: part.points.map(function (p) { return !p.alt; }) };
  function sum(sel) { var a = 0, c = 0, big = false; part.points.forEach(function (p, i) { if (!sel(p)) return; if (p.comp) c += rows[i]; else { a += rows[i]; if (p.k === "A" && p.m > 1 && rows[i]) big = true; } }); return big ? a : a + c; }
  var main = sum(function (p) { return !p.alt; }), alt = sum(function (p) { return p.alt; });
  return { got: Math.min(part.marks, Math.max(main, alt)), rows: rows.map(function (r) { return r > 0; }) };
}
function usable(q) { var p = (window.QB_MS || {})[q.id]; return p && p.length && p.reduce(function (a, x) { return a + x.marks; }, 0) === q.marks ? p : null; }
/* build the answer boxes for a question; onSave(total, answers) is called when the student accepts a mark.
   saved = the answers stored last time (same order), put back into the boxes. */
function render(box, q, onSave, saved) {
  var parts = usable(q); if (!parts) return false;
  var wrap = H("div", "typed", null, box), inputs = [], outs = [];
  H("p", "mute", "Type your answers. Use numbers with units for calculations, and short sentences for explanations.", wrap);
  parts.forEach(function (p) { if (!p.marks) return; var row = H("div", "tp", null, wrap); H("div", "tp-h", "<b>" + p.label + "</b><span>" + p.marks + (p.marks > 1 ? " marks" : " mark") + "</span>", row);
    var ta = H("textarea", null, null, row); ta.rows = p.marks > 2 ? 3 : p.marks > 1 ? 2 : 1; ta.setAttribute("aria-label", "Answer to " + p.label); if (saved && saved[inputs.length]) ta.value = saved[inputs.length]; inputs.push([p, ta]); outs.push(H("div", "tp-o", null, row)); });
  var bar = H("div", "opts", null, wrap), go = H("button", "btn pri", "Check my answers", bar), tot = H("span", "fb", "", bar);
  go.onclick = function () {
    var total = 0, mine = [];
    inputs.forEach(function (it, i) { var p = it[0], r = score(p, it[1].value), o = outs[i]; o.innerHTML = ""; mine[i] = r.got; total += r.got;
      var head = H("div", "tp-m", null, o); H("span", null, "Suggested mark ", head); var inp = H("input", null, null, head); inp.type = "number"; inp.min = 0; inp.max = p.marks; inp.value = r.got; inp.setAttribute("aria-label", "Mark for " + p.label); H("span", null, " / " + p.marks + " · change it if you disagree", head);
      inp.oninput = function () { mine[i] = Math.max(0, Math.min(p.marks, +inp.value || 0)); show(); };
      var ul = H("ul", "tp-pts", null, o); p.points.forEach(function (pt, k) { if (/^\s*OR\b/.test(pt.t) && !pt.m) { H("li", "or", pt.t, ul); return; } H("li", r.rows[k] ? "ok" : "", "<span>" + (r.rows[k] ? "✓" : "○") + "</span>" + pt.t.replace(/</g, "&lt;") + (pt.m ? " <i>[" + (pt.comp ? "C" : "") + pt.m + "]</i>" : ""), ul); }); });
    function show() { var s = mine.reduce(function (a, b) { return a + b; }, 0); tot.className = "fb " + (s >= q.marks / 2 ? "ok" : "bad"); tot.textContent = "Total " + s + " / " + q.marks; if (onSave) onSave(s, inputs.map(function (it) { return it[1].value; })); }
    show();
  };
  return true;
}
return { render: render, score: score, usable: usable, numbers: numbers };
})();
