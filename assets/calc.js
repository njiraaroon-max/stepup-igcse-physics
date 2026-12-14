/* STEP UP scientific calculator, part 2 of 2: the machine and the pop-up.
   Master copy: scientific-calculator/ (edit there, then run sync.py to update the pages that use it).
   Same key layout and behaviour as the natural-display school calculator the students own
   (fraction / root / power templates, S<=>D, ENG, SHIFT and ALPHA layers, SETUP), drawn in our own style.
   Model() is the calculator without a page (tests drive it under Node); the rest builds the pop-up.
   Needs calc-engine.js first. Open it from anywhere with StepUpCalc.open() (IGCSE pages also get IGCSE.calc).
   A page can set window.STEPUP_CALC_CONFIG before this file: { button: false } hides the round button (open it from your own),
   { maxScale: 2 } lets it grow to twice its size when the window has room, { center: true } opens it in the middle. */
(function () {
  "use strict";
  var NODE = typeof module !== "undefined" && module.exports;
  var E = NODE ? require("./calc-engine.js") : window.STEPUP_CALC_ENGINE;
  var B1 = BigInt(1);

  /* ---------- keys: id -> main label, action, SHIFT [label, action], ALPHA [label, action] ----------
     action: "t:X" types the token X, "tpl:X" a template, other words are commands, null = not in this version */
  var b = '<i class="b"></i>', FRI = '<span class="kf"><i class="b"></i><i class="b"></i></span>';
  var KEYS = {
    shift: { m: "SHIFT", a: "shift" }, alpha: { m: "ALPHA", a: "alpha" },
    up: { m: "▲", a: "up", n: "Up" }, down: { m: "▼", a: "down", n: "Down" }, left: { m: "◀", a: "left", n: "Left" }, right: { m: "▶", a: "right", n: "Right" },
    menu: { m: "MENU", a: "menu", sh: ["SETUP", "setup"] }, on: { m: "ON", a: "on" },
    optn: { m: "OPTN", a: "optn", sh: ["QR", null] },
    calc: { m: "CALC", a: "calc", sh: ["SOLVE", "solve"], al: ["=", "t:="] },
    int: { m: "∫" + b, a: "tpl:int", sh: ["d/dx", "tpl:ddx"], al: [":", null], n: "Integral" },
    x: { m: "<i>x</i>", a: "t:x", sh: ["Σ", null], v: "x", n: "x" },
    frac: { m: FRI, a: "tpl:frac", sh: [b + FRI, "tpl:mfrac"], n: "Fraction" },
    sqrt: { m: "√" + b, a: "tpl:sqrt", sh: ["<sup>3</sup>√" + b, "tpl:cbrt"], n: "Square root" },
    sq: { m: "<i>x</i><sup>2</sup>", a: "t:²", sh: ["<i>x</i><sup>3</sup>", "t:³"], x: "DEC", n: "Square" },
    pow: { m: "<i>x</i><sup>" + b + "</sup>", a: "tpl:pow", sh: ["<sup>" + b + "</sup>√" + b, "tpl:root"], x: "HEX", n: "Power" },
    logab: { m: "log<sub>" + b + "</sub>" + b, a: "tpl:logab", sh: ["10<sup>" + b + "</sup>", "ten"], x: "BIN", n: "Log with base" },
    ln: { m: "ln", a: "t:ln(", sh: ["<i>e</i><sup>" + b + "</sup>", "epow"], x: "OCT" },
    neg: { m: "(−)", a: "t:neg", sh: ["log", "t:log("], al: ["A", "t:A"], v: "A", n: "Negative" },
    dms: { m: "°′″", a: "dms", sh: ["FACT", "fact"], al: ["B", "t:B"], v: "B", n: "Degrees minutes seconds" },
    inv: { m: "<i>x</i><sup>−1</sup>", a: "t:⁻¹", sh: ["<i>x</i>!", "t:!"], al: ["C", "t:C"], v: "C", n: "Reciprocal" },
    sin: { m: "sin", a: "t:sin(", sh: ["sin<sup>−1</sup>", "t:sin⁻¹("], al: ["D", "t:D"], v: "D" },
    cos: { m: "cos", a: "t:cos(", sh: ["cos<sup>−1</sup>", "t:cos⁻¹("], al: ["E", "t:E"], v: "E" },
    tan: { m: "tan", a: "t:tan(", sh: ["tan<sup>−1</sup>", "t:tan⁻¹("], al: ["F", "t:F"], v: "F" },
    sto: { m: "STO", a: "sto", sh: ["RECALL", "recall"] },
    eng: { m: "ENG", a: "eng", sh: ["←", "engb"], x: "∠ <i>i</i>" },
    lp: { m: "(", a: "t:(", sh: ["Abs", "tpl:abs"], n: "Open bracket" },
    rp: { m: ")", a: "t:)", sh: [",", "t:,"], al: ["<i>x</i>", "t:x"], v: "x", n: "Close bracket" },
    sd: { m: "S⇔D", a: "sd", sh: ["a<sup>b</sup>⁄<sub>c</sub>⇔<sup>d</sup>⁄<sub>c</sub>", "mixed"], al: ["<i>y</i>", "t:y"], v: "y" },
    mp: { m: "M+", a: "mplus", sh: ["M−", "mminus"], al: ["M", "t:M"], v: "M" },
    7: { m: "7", a: "t:7", sh: ["CONST", null] }, 8: { m: "8", a: "t:8", sh: ["CONV", null] }, 9: { m: "9", a: "t:9", sh: ["RESET", "reset"] },
    del: { m: "DEL", a: "del", sh: ["INS", null], al: ["UNDO", "undo"] }, ac: { m: "AC", a: "ac", sh: ["OFF", "off"] },
    4: { m: "4", a: "t:4" }, 5: { m: "5", a: "t:5" }, 6: { m: "6", a: "t:6" },
    mul: { m: "×", a: "t:×", sh: ["<i>n</i>P<i>r</i>", "t:nPr"], n: "Multiply" }, div: { m: "÷", a: "t:÷", sh: ["<i>n</i>C<i>r</i>", "t:nCr"], n: "Divide" },
    1: { m: "1", a: "t:1" }, 2: { m: "2", a: "t:2" }, 3: { m: "3", a: "t:3" },
    add: { m: "+", a: "t:+", sh: ["Pol", null], n: "Plus" }, sub: { m: "−", a: "t:−", sh: ["Rec", null], n: "Minus" },
    0: { m: "0", a: "t:0", sh: ["Rnd", "t:Rnd("] }, dot: { m: "•", a: "t:.", sh: ["Ran#", "t:Ran#"], al: ["RanInt", "t:RanInt("], n: "Decimal point" },
    exp: { m: "×10<sup><i>x</i></sup>", a: "t:EXP", sh: ["π", "t:π"], al: ["<i>e</i>", "t:e"], n: "Times ten to the power" },
    ans: { m: "Ans", a: "t:Ans", sh: ["%", "t:%"] }, eq: { m: "=", a: "eq", sh: ["≈", "approx"], n: "Equals" }
  };
  var LAYOUT = {
    fn: [["frac", "sqrt", "sq", "pow", "logab", "ln"], ["neg", "dms", "inv", "sin", "cos", "tan"], ["sto", "eng", "lp", "rp", "sd", "mp"]],
    nm: [["7", "8", "9", "del", "ac"], ["4", "5", "6", "mul", "div"], ["1", "2", "3", "add", "sub"], ["0", "dot", "exp", "ans", "eq"]]
  };
  var MODES = ["Calculate", "Complex", "Base-N", "Matrix", "Vector", "Statistics", "Distribution", "Spreadsheet", "Table", "Equation/Func", "Inequality", "Ratio"];
  var MODE_IC = ["<b>×</b> <b>÷</b><br><b>+</b> <b>−</b>", "<i>i</i> ∠", "2&nbsp;&nbsp;8<br>10 16", "[▪▪]", SV('<path d="M5 15V3M5 15h15M5 15l10-8M5 3l-2 3M5 3l2 3M20 15l-3-2M20 15l-3 2M15 7l-3 .4M15 7l-.6 3"/>'), SV('<path d="M3 16h20M5 16v-5h3v5M10 16V5h3v11M15 16V8h3v8M20 16v-3"/>'), SV('<path d="M2 15c5 0 6-12 11-12s6 12 11 12M2 16h22M13 3v13"/>'), SV('<path d="M3 3h20v13H3zM3 7.3h20M3 11.6h20M9.6 3v13M16.3 3v13"/>'), SV('<path d="M3 3h20v13H3zM3 7.3h20M10 3v13"/>'), "<i>xy</i>=0", "<i>x</i>&gt;0", "□:□"];
  function SV(d) { return '<svg viewBox="0 0 26 18" aria-hidden="true">' + d + '</svg>'; }
  var SETUP = [
    ["Input/Output", [["MathI/MathO", 1], ["MathI/DecimalO", 1], ["LineI/LineO", 0], ["LineI/DecimalO", 0]]],
    ["Angle Unit", [["Degree", 1], ["Radian", 1], ["Gradian", 1]]],
    ["Number Format", [["Fix", 1], ["Sci", 1], ["Norm", 1]]],
    ["Engineer Symbol", null],
    ["Fraction Result", [["ab/c", 1], ["d/c", 1]]],
    ["Complex", null], ["Statistics", null], ["Spreadsheet", null], ["Equation/Func", [["On", 1], ["Off", 1]], "Complex Roots?"], ["Table", null],
    ["Decimal Mark", null], ["Digit Separator", [["On", 1], ["Off", 1]]], ["MultiLine Font", null], ["Contrast", null]
  ];
  /* typing one of these straight after an answer carries on from it: Ans + ... */
  var CARRY = { "+": 1, "−": 1, "×": 1, "÷": 1, "²": 1, "³": 1, "⁻¹": 1, "!": 1, "%": 1, "nPr": 1, "nCr": 1, "EXP": 1 };
  var SLOTS = { frac: 2, mfrac: 3, sqrt: 1, cbrt: 1, root: 2, pow: 1, logab: 2, abs: 1, int: 3, ddx: 2 };   /* int: what to integrate, from, to · ddx: the function, the x-value */
  /* Equation/Func mode: the screens a calculation can be left on, the unknowns, and the polynomial written out */
  var BASE = { calc: 1, eqtype: 1, eqn: 1, eqed: 1, eqsol: 1, eqmsg: 1, svin: 1, svres: 1, svmsg: 1 };
  var UNK = "xyzt", SUP = ["", "", "²", "³", "⁴"];
  var POLY = { 2: "ax<sup>2</sup>+bx+c", 3: "ax<sup>3</sup>+bx<sup>2</sup>+cx+d", 4: "ax<sup>4</sup>+bx<sup>3</sup>+cx<sup>2</sup>+dx+e" };

  /* ---------- drawing a row of tokens ---------- */
  var RAD = '<svg class="kc-rad" viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12.5 L2.4 11.4 L5.2 18.6 L9.2 1 L10.4 1"/></svg>';
  var INTS = '<svg class="kc-ints" viewBox="0 0 10 40" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M8.8 3.4C8.8 .6 5.9 .2 5.6 4.5L4.4 35.500C4.100 39.800 1.200 39.400 1.200 36.600"/></svg>';
  var TOK = {
    neg: '<span class="kc-ng">−</span>', EXP: '×<span class="kc-e10">10</span>', "²": '<span class="kc-pw">2</span>', "³": '<span class="kc-pw">3</span>',
    "⁻¹": '<span class="kc-pw">−1</span>', nPr: "<b>P</b>", nCr: "<b>C</b>", "π": '<i class="kc-pi">π</i>', e: "<i><b>e</b></i>", x: "<i>x</i>", y: "<i>y</i>",
    "sin⁻¹(": 'sin<span class="kc-pw">−1</span>(', "cos⁻¹(": 'cos<span class="kc-pw">−1</span>(', "tan⁻¹(": 'tan<span class="kc-pw">−1</span>(', "×": " × ", "÷": " ÷ ", "+": " + ", "−": " − ", "=": " = "
  };
  /* SETUP > Digit Separator (on unless the teacher turns it off): a comma every three digits of the whole-number part, in what is typed and in the answer */
  var SEPON = true;
  function g(x) { x = String(x); if (!SEPON) return x; var m = /^(\d+)(.*)$/.exec(x); return m && m[1].length > 3 ? m[1].replace(/\B(?=(\d{3})+$)/g, ",") + m[2] : x; }
  var DIG = /^\d$/, SEPH = '<span class="kc-sep">,</span>';
  function fr(a, c) { return '<span class="kc-fr"><span>' + a + "</span><span>" + c + "</span></span>"; }
  function rt(inner, ix) { return '<span class="kc-sq">' + (ix ? '<span class="kc-ix">' + ix + "</span>" : "") + RAD + '<span class="kc-sqi">' + inner + "</span></span>"; }
  function hRow(row, cur) {
    var h = "", here = cur && cur.row === row, comma = {}, i, j, k;
    if (SEPON) for (i = 0; i < row.length; i++) if (DIG.test(row[i]) && !(i && (DIG.test(row[i - 1]) || row[i - 1] === "."))) {   /* the start of a whole number */
      for (j = i; j < row.length && DIG.test(row[j]); j++);
      for (k = i; k < j - 1; k++) if ((j - 1 - k) % 3 === 0) comma[k] = 1;
    }
    for (i = 0; i <= row.length; i++) {
      if (here && cur.i === i) h += '<i class="kc-cur"></i>';
      if (i < row.length) h += hTok(row[i], cur) + (comma[i] ? SEPH : "");
    }
    return row.length || here ? h : '<span class="kc-box"></span>';
  }
  function hTok(t, cur) {
    if (typeof t === "string") return TOK[t] || t;
    var s = t.s.map(function (r) { return hRow(r, cur); });
    switch (t.t) {
      case "frac": return fr(s[0], s[1]);
      case "mfrac": return s[0] + fr(s[1], s[2]);
      case "sqrt": return rt(s[0]);
      case "cbrt": return rt(s[0], "3");
      case "root": return rt(s[1], s[0]);
      case "pow": return '<span class="kc-pw">' + s[0] + "</span>";
      case "logab": return 'log<span class="kc-sb">' + s[0] + "</span>(" + s[1] + ")";
      case "abs": return '<span class="kc-ab">' + s[0] + "</span>";
      case "int": return '<span class="kc-int">' + INTS + '<span class="kc-lim"><span>' + s[2] + "</span><span>" + s[1] + '</span></span><span class="kc-intb">' + s[0] + '</span></span><span class="kc-dx">d<i>x</i></span>';
      case "ddx": return fr("d", "d<i>x</i>") + "(" + s[0] + ')<span class="kc-at"><i>x</i>=' + s[1] + "</span>";
    }
    return "";
  }
  function tRow(row) {                     /* plain text, for tests and screen readers */
    return row.map(function (t) {
      if (typeof t === "string") return t === "neg" ? "-" : t === "EXP" ? "E" : t;
      var s = t.s.map(tRow);
      switch (t.t) {
        case "frac": return "(" + s[0] + ")/(" + s[1] + ")";
        case "mfrac": return s[0] + "(" + s[1] + ")/(" + s[2] + ")";
        case "sqrt": return "√(" + s[0] + ")";
        case "cbrt": return "3√(" + s[0] + ")";
        case "root": return s[0] + "√(" + s[1] + ")";
        case "pow": return "^(" + s[0] + ")";
        case "logab": return "log_(" + s[0] + ")(" + s[1] + ")";
        case "abs": return "|" + s[0] + "|";
        case "int": return "∫(" + s[0] + "," + s[1] + "," + s[2] + ")";
        case "ddx": return "d/dx(" + s[0] + ")|x=" + s[1];
      }
      return "";
    }).join("");
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- an answer as { h: html, s: text } ---------- */
  function decOut(f) {
    var m = (f.neg ? "−" : "") + f.m;
    m = (f.neg ? "−" : "") + g(f.m);
    return { h: m + (f.x !== null ? '×10<span class="kc-pw">' + (f.x < 0 ? "−" : "") + Math.abs(f.x) + "</span>" : ""), s: (f.neg ? "-" : "") + f.m + (f.x !== null ? "×10^" + f.x : "") };
  }
  function exactOut(x, mixed) {
    var sg, n, w, r;
    if (x.kind === "int") return { h: (x.n < 0 ? "−" : "") + g(E.babs(x.n)), s: String(x.n) };
    if (x.kind === "frac") {
      sg = x.n < 0; n = E.babs(x.n);
      if (mixed && n > x.d) { w = n / x.d; r = n % x.d; return { h: (sg ? "−" : "") + g(w) + fr(g(r), g(x.d)), s: (sg ? "-" : "") + w + " " + r + "/" + x.d }; }
      return { h: (sg ? "−" : "") + fr(g(n), g(x.d)), s: (sg ? "-" : "") + n + "/" + x.d };
    }
    if (x.kind === "pi") {
      sg = x.n < 0; n = E.babs(x.n);
      if (x.d === B1) return { h: (sg ? "−" : "") + (n === B1 ? "" : g(n)) + TOK["π"], s: (sg ? "-" : "") + (n === B1 ? "" : n) + "π" };
      return { h: (sg ? "−" : "") + fr(g(n), g(x.d)) + TOK["π"], s: (sg ? "-" : "") + n + "/" + x.d + "π" };
    }
    var p = x.parts.map(function (q) {
      var a = E.babs(q.a), one = a === B1 && q.r !== B1;
      return { neg: q.a < 0, h: q.r === B1 ? g(a) : (one ? "" : g(a)) + rt(g(q.r)), s: q.r === B1 ? String(a) : (one ? "" : a) + "√" + q.r };
    });
    if (p.length === 1) {
      return x.d === B1 ? { h: (p[0].neg ? "−" : "") + p[0].h, s: (p[0].neg ? "-" : "") + p[0].s }
        : { h: (p[0].neg ? "−" : "") + fr(p[0].h, x.d), s: (p[0].neg ? "-" : "") + p[0].s + "/" + x.d };
    }
    var h = (p[0].neg ? "−" : "") + p[0].h + (p[1].neg ? " − " : " + ") + p[1].h, s = (p[0].neg ? "-" : "") + p[0].s + (p[1].neg ? "-" : "+") + p[1].s;
    return x.d === B1 ? { h: h, s: s } : { h: fr(h, g(x.d)), s: "(" + s + ")/" + x.d };
  }

  /* ---------- the calculator itself ---------- */
  function Model(saved) {
    var st, note = "";
    function fresh() {
      var vars = {}; E.VARS.forEach(function (k) { vars[k] = E.ZERO; });
      return { on: true, row: [], cur: null, done: false, res: null, hist: [], hi: -1, undo: null, shift: false, alpha: false, sto: false, screen: "calc", err: "", page: 0, sub: null, sel: 0, msg: "", todo: 0,
        mode: "calc", back: "calc", eq: null, pend: "simul", sv: null, last: null,
        setup: { io: 1, ang: "D", fmt: { k: "norm", n: 1 }, frac: "d/c", cplx: true, sep: true }, ans: E.ZERO, vars: vars };
    }
    st = fresh(); st.cur = { row: st.row, i: 0 };
    if (saved) try {
      if (saved.setup) st.setup = saved.setup;
      if (saved.vars) E.VARS.forEach(function (k) { if (saved.vars[k]) st.vars[k] = E.unpack(saved.vars[k]); });
      if (saved.ans) st.ans = E.unpack(saved.ans);
    } catch (e) { /* a broken save: start clean */ }

    function env() { return { ans: st.ans, vars: st.vars, ang: st.setup.ang, fmt: st.setup.fmt }; }
    function find(row, target) {
      for (var i = 0; i < row.length; i++) {
        var n = row[i];
        if (typeof n === "object") for (var k = 0; k < n.s.length; k++) {
          if (n.s[k] === target) return { row: row, i: i, node: n, k: k };
          var f = find(n.s[k], target); if (f) return f;
        }
      }
      return null;
    }
    function pathOf(row, target, acc) {
      if (row === target) return acc;
      for (var i = 0; i < row.length; i++) if (typeof row[i] === "object") for (var k = 0; k < row[i].s.length; k++) { var p = pathOf(row[i].s[k], target, acc.concat([[i, k]])); if (p) return p; }
      return null;
    }
    function mark() { st.undo = { row: clone(st.row), path: pathOf(st.row, st.cur.row, []) || [], i: st.cur.i, done: st.done }; }
    function undo() {
      var u = st.undo; if (!u) return;
      st.row = u.row; st.done = false; st.res = null; st.undo = null;
      var r = st.row; u.path.forEach(function (p) { r = r[p[0]].s[p[1]]; });
      st.cur = { row: r, i: Math.min(u.i, r.length) };
    }
    function begin(carry) { st.row = []; st.cur = { row: st.row, i: 0 }; st.done = false; st.res = null; if (carry) { st.row.push("Ans"); st.cur.i = 1; } }
    function edit(atStart) { st.done = false; st.res = null; st.cur = { row: st.row, i: atStart ? 0 : st.row.length }; }
    function put(tok) { st.cur.row.splice(st.cur.i, 0, tok); st.cur.i++; }
    function type(tok) { mark(); if (st.done) begin(CARRY[tok]); put(tok); }
    function tpl(kind) {
      mark();
      if (st.done) begin(kind === "pow");
      var n = { t: kind, s: [] }; for (var i = 0; i < SLOTS[kind]; i++) n.s.push([]);
      /* his request 2026-12-14: a number typed just before the fraction key goes on top (3 6 0 then the key gives 360 over a box,
         the cursor underneath). One letter, π, e or Ans is taken the same way. Anything else: an empty fraction, as before. */
      var c = st.cur, j = c.i, t;
      if (kind === "frac" && j > 0) {
        t = c.row[j - 1];
        if (typeof t === "string" && (/^[0-9.]$/.test(t))) while (j > 0 && typeof c.row[j - 1] === "string" && /^[0-9.]$/.test(c.row[j - 1])) j--;
        else if (t === "π" || t === "e" || t === "Ans" || E.VARS.indexOf(t) >= 0) j--;
        if (j < c.i) { n.s[0] = c.row.splice(j, c.i - j); c.i = j; put(n); st.cur = { row: n.s[1], i: 0 }; return; }
      }
      put(n); st.cur = { row: n.s[0], i: 0 };
    }
    function right() {
      var c = st.cur, n = c.row[c.i];
      if (n !== undefined) { if (typeof n === "object") st.cur = { row: n.s[0], i: 0 }; else c.i++; return; }
      var p = find(st.row, c.row); if (!p) { c.i = 0; return; }
      st.cur = p.k < p.node.s.length - 1 ? { row: p.node.s[p.k + 1], i: 0 } : { row: p.row, i: p.i + 1 };
    }
    function left() {
      var c = st.cur, s;
      if (c.i > 0) { var n = c.row[c.i - 1]; if (typeof n === "object") { s = n.s[n.s.length - 1]; st.cur = { row: s, i: s.length }; } else c.i--; return; }
      var p = find(st.row, c.row); if (!p) { c.i = c.row.length; return; }
      if (p.k > 0) { s = p.node.s[p.k - 1]; st.cur = { row: s, i: s.length }; } else st.cur = { row: p.row, i: p.i };
    }
    function vert(up) {                    /* between the top and the bottom of a fraction */
      var r = st.cur.row, p, s;
      while ((p = find(st.row, r))) {
        var pr = p.node.t === "frac" ? [0, 1] : p.node.t === "mfrac" ? [1, 2] : p.node.t === "int" ? [2, 1] : null;   /* [slot above, slot below]: an integral's upper limit sits over its lower one */
        if (pr && p.k === (up ? pr[1] : pr[0])) { s = p.node.s[up ? pr[0] : pr[1]]; st.cur = { row: s, i: s.length }; return true; }
        r = p.row;
      }
      return false;
    }
    function del() {
      var c = st.cur, n, s;
      if (c.i > 0) {
        n = c.row[c.i - 1];
        if (typeof n === "object" && !n.s.every(function (r) { return !r.length; })) { s = n.s[n.s.length - 1]; st.cur = { row: s, i: s.length }; return; }
        c.row.splice(c.i - 1, 1); c.i--; return;
      }
      var p = find(st.row, c.row);
      if (!p) { if (c.row.length) c.row.splice(0, 1); return; }
      if (p.k > 0) { s = p.node.s[p.k - 1]; st.cur = { row: s, i: s.length }; return; }
      var flat = []; p.node.s.forEach(function (r) { flat = flat.concat(r); });   /* take the template apart, keep what was typed */
      Array.prototype.splice.apply(p.row, [p.i, 1].concat(flat)); st.cur = { row: p.row, i: p.i };
    }
    function firstView() { return st.setup.io === 2 ? "dec" : st.setup.frac === "ab/c" ? "mixed" : "std"; }
    function run(view) {                   /* work the row out; false when there was nothing to do or an error */
      if (!st.row.length) return false;
      try {
        var v = E.ev(st.row, env());
        st.ans = v; st.res = { v: v, view: view || firstView(), eng: null }; st.done = true; st.last = clone(st.row);
        st.hist.push({ row: clone(st.row), v: v }); if (st.hist.length > 40) st.hist.shift();
        st.hi = st.hist.length - 1;
        return true;
      } catch (e) {
        if (!e || !e.err) throw e;
        st.screen = "error"; st.err = e.err; return false;
      }
    }
    function recall(i) { var h = st.hist[i]; st.hi = i; st.row = clone(h.row); st.cur = { row: st.row, i: st.row.length }; st.done = true; st.res = { v: h.v, view: firstView(), eng: null }; }
    function blank() { st.row = []; st.cur = { row: st.row, i: 0 }; st.done = false; st.res = null; st.sto = false; }
    function clear() { blank(); st.screen = "calc"; }
    function go(scr) { if (BASE[st.screen]) st.back = st.screen; st.screen = scr; }      /* open a menu and remember where we were */
    function back() { st.screen = st.back || "calc"; }
    function show(v, view) { var x; if (view !== "dec") { x = E.exact(v); if (x) return exactOut(x, view === "mixed"); } return decOut(E.fmtDec(v, st.setup.fmt)); }
    function showC(z, view) {               /* a root that may have an imaginary part */
      var re = show(z.re, view); if (!z.im) return re;
      var ng = E.num(z.im) < 0, im = show(ng ? E.neg(z.im) : z.im, view), one = im.s === "1", zero = E.isZero(z.re);
      return { h: (zero ? (ng ? "−" : "") : re.h + (ng ? " − " : " + ")) + (one ? "" : im.h) + '<i class="kc-im">i</i>', s: (zero ? (ng ? "-" : "") : re.s + (ng ? "-" : "+")) + (one ? "" : im.s) + "i" };
    }
    function answer() {
      var r = st.res, x;
      if (r.eng !== null) return decOut(E.fmtEng(r.v, r.eng));
      if (r.view === "sexa") { x = E.sexa(r.v); return { h: (x.neg ? "−" : "") + x.d + "°" + x.m + "′" + x.s + "″", s: (x.neg ? "-" : "") + x.d + "°" + x.m + "′" + x.s + "″" }; }
      if (r.view === "fact") {
        x = E.factors(r.v);
        if (x) return { h: x.map(function (f) { return f[0] + (f[1] > 1 ? '<span class="kc-pw">' + f[1] + "</span>" : ""); }).join("×"), s: x.map(function (f) { return f[0] + (f[1] > 1 ? "^" + f[1] : ""); }).join("×") };
      }
      return show(r.v, r.view);
    }
    function digit(act) { return act && act.slice(0, 2) === "t:" && /^\d$/.test(act.slice(2)) ? +act.slice(2) : -1; }
    function pick(n) {                     /* a number key inside SETUP */
      var s = st.setup;
      if (st.screen === "setup") {
        var it = SETUP[st.page * 4 + n - 1];
        if (!it || n < 1 || n > 4) return;
        if (!it[1]) { note = it[0] + " is not part of this practice calculator."; return; }
        st.sub = it; st.screen = "sub"; return;
      }
      if (st.screen === "prompt") { s.fmt = { k: st.sub, n: n }; back(); return; }
      var name = st.sub[0], opt = st.sub[1][n - 1];
      if (!opt) return;
      if (!opt[1]) { note = opt[0] + " is not part of this practice calculator."; return; }
      if (name === "Input/Output") s.io = n;
      else if (name === "Angle Unit") s.ang = "DRG".charAt(n - 1);
      else if (name === "Fraction Result") s.frac = n === 1 ? "ab/c" : "d/c";
      else if (name === "Number Format") {
        if (n === 3) { st.sub = ["Norm", [["Norm 1", 1], ["Norm 2", 1]]]; return; }
        st.sub = n === 1 ? "fix" : "sci"; st.screen = "prompt"; return;
      }
      else if (name === "Norm") s.fmt = { k: "norm", n: n };
      else if (name === "Equation/Func") s.cplx = n === 1;
      else if (name === "Digit Separator") s.sep = n === 1;
      back();
      if (st.done) st.res.view = firstView();
    }
    function store(name) { if (!st.done && !run()) return; st.vars[name] = st.res.v; }

    /* ---------- Equation/Func mode ---------- */
    function eqStart() { st.mode = "eqn"; st.eq = null; blank(); st.screen = "eqtype"; }
    function eqNew(kind, n) {
      var c = [], k = kind === "simul" ? n * (n + 1) : n + 1; while (k--) c.push(E.ZERO);
      st.eq = { kind: kind, n: n, c: c, at: 0, sols: [], si: 0, view: null }; blank(); st.screen = "eqed";
    }
    function eqView() { return st.eq.view || firstView(); }
    function eqFlip() { st.eq.view = eqView() === "dec" ? (st.setup.frac === "ab/c" ? "mixed" : "std") : "dec"; }
    function eqSolve() {
      var q = st.eq, n = q.n, sols = [], i, r;
      if (q.kind === "simul") {
        var A = [], rhs = [];
        for (i = 0; i < n; i++) { A.push(q.c.slice(i * (n + 1), i * (n + 1) + n)); rhs.push(q.c[i * (n + 1) + n]); }
        r = E.solveLinear(A, rhs);
        if (!r.sol) { st.msg = r.none ? "No Solution" : "Infinite Solution"; st.screen = "eqmsg"; return; }
        r.sol.forEach(function (v, k) { sols.push({ h: UNK.charAt(k) + "=", s: UNK.charAt(k) + "=", v: { re: v, im: null } }); });
      } else {
        r = E.polyRoots(q.c);
        if (st.setup.cplx === false) r = r.filter(function (z) { return !z.im; });
        if (!r.length) { st.msg = "No Real Roots"; st.screen = "eqmsg"; return; }
        var hd = POLY[n] + "=0";               /* the real calculator keeps the equation on the top line */
        r.forEach(function (z, k) { sols.push({ hd: hd, h: "x" + (r.length > 1 ? '<span class="kc-sb">' + (k + 1) + "</span>" : "") + "=", s: "x" + (r.length > 1 ? k + 1 : "") + "=", v: z }); });
        if (n === 2) E.polyExtrema(q.c).forEach(function (m) {   /* lowest / highest point: quadratics only, as on the real one */
          var caps = m.kind === "min" ? "Minimum" : "Maximum";
          sols.push({ hd: hd, caps: caps, h: "x=", s: "x=", v: { re: m.x, im: null } }, { hd: hd, caps: caps, h: "y=", s: "y=", v: { re: m.y, im: null } });
        });
      }
      q.sols = sols; q.si = 0; q.view = null; st.screen = "eqsol";
    }
    function eqAct(a, d) {                 /* true: the key was dealt with here; false: it types into the coefficient box */
      var q = st.eq, cols;
      if (a === "menu") { go("menu"); st.sel = 9; return true; }
      if (a === "setup") { go("setup"); st.page = 0; return true; }
      if (a === "reset") { go("reset"); return true; }
      if (a === "off") { st.on = false; return true; }
      switch (st.screen) {
        case "eqtype":
          if (d === 1 || d === 2) { st.pend = d === 1 ? "simul" : "poly"; st.screen = "eqn"; }
          else if ((a === "ac" || a === "optn") && q) st.screen = "eqed";
          return true;
        case "eqn":
          if (d >= 2 && d <= 4) eqNew(st.pend, d); else if (a === "ac") st.screen = "eqtype";
          return true;
        case "eqmsg":
          if (a === "ac" || a === "eq") st.screen = "eqed"; else if (a === "optn") st.screen = "eqtype";
          return true;
        case "eqsol":
          if (a === "eq" || a === "down") { if (q.si < q.sols.length - 1) { q.si++; q.view = null; } else if (a === "eq") { st.screen = "eqed"; q.view = null; } }
          else if (a === "up") { if (q.si > 0) { q.si--; q.view = null; } }
          else if (a === "ac") { st.screen = "eqed"; q.view = null; }
          else if (a === "sd") eqFlip();
          else if (a === "optn") st.screen = "eqtype";
          return true;
      }
      cols = q.n + 1;                        /* the coefficient editor */
      if (st.row.length) {                   /* a number is being typed */
        if (a === "eq") { q.c[q.at] = E.ev(st.row, env()); blank(); if (q.at < q.c.length - 1) q.at++; q.view = null; return true; }
        if (a === "ac" || a === "on") { blank(); return true; }
      } else {
        switch (a) {
          case "eq": eqSolve(); return true;
          case "ac": q.c = q.c.map(function () { return E.ZERO; }); q.at = 0; q.view = null; return true;
          case "right": if (q.at < q.c.length - 1) q.at++; q.view = null; return true;
          case "left": if (q.at > 0) q.at--; q.view = null; return true;
          case "down": if (q.kind === "simul" && q.at + cols < q.c.length) q.at += cols; q.view = null; return true;
          case "up": if (q.kind === "simul" && q.at - cols >= 0) q.at -= cols; q.view = null; return true;
          case "sd": eqFlip(); return true;
          case "optn": st.screen = "eqtype"; return true;
          case "del": case "on": return true;
        }
      }
      if (a === null) return false;
      return !(a.slice(0, 2) === "t:" || a.slice(0, 4) === "tpl:" || /^(ten|epow|del|undo|left|right|up|down|recall)$/.test(a));
    }

    /* ---------- CALC and SOLVE (his request 2026-12-14) ----------
       Type an expression with letters (ALPHA + key, or the x key), or an equation with ALPHA CALC (=).
       CALC: asks for a value for each letter, then works the expression out. "y = 2x + 1" works out the right side.
       SHIFT CALC (SOLVE): asks for a value for each letter; the one highlighted when = is pressed with nothing typed is the
       unknown, and its value is where the search starts. An expression with no = means "= 0". The answer is kept in the letter.
       st.sv = { kind, row (what was typed), expr (CALC: the part worked out), vars (letters in the order they appear), at, live, res } */
    function varsIn(row, out, skip) {       /* skip: the x inside ∫ ... dx or d/dx( ... ) is not a letter to ask for */
      row.forEach(function (t) {
        if (typeof t === "object") t.s.forEach(function (r, k) { varsIn(r, out, skip || ((t.t === "int" || t.t === "ddx") && k === 0 ? "x" : "")); });
        else if (E.VARS.indexOf(t) >= 0 && t !== skip && out.indexOf(t) < 0) out.push(t);
      });
      return out;
    }
    function sides(row) { var k = row.indexOf("="); return k < 0 ? [row, null] : [row.slice(0, k), row.slice(k + 1)]; }
    function svStart(kind) {
      if (!st.row.length) return;
      var row = clone(st.row), sd = sides(row), expr = row, list;
      if (kind === "calc" && sd[1]) { if (sd[0].length !== 1 || E.VARS.indexOf(sd[0][0]) < 0) throw E.SYN; expr = sd[1]; }
      (kind === "calc" ? [expr] : sd[1] ? sd : [sd[0]]).forEach(function (r) { try { E.ev(r, env()); } catch (e) { if (!e || e.err !== "Math") throw e; } });   /* a slip in the typing shows now, not after the values */
      list = varsIn(expr, []);
      if (!list.length && kind === "solve") throw { err: "Variable" };
      st.sv = { kind: kind, row: row, expr: expr, vars: list, at: 0, live: true, res: null, view: null };
      st.done = false; st.res = null;
      if (!list.length) { svRun(); return; }
      blank(); st.screen = "svin";
    }
    function svExit() { st.last = st.sv.row; st.sv = null; clear(); note = "◀ or ▶ brings the line back, to change it."; }   /* AC clears, as on the real calculator */
    function svView() { return st.sv.view || firstView(); }
    function svRun() {
      var sv = st.sv, v;
      if (sv.kind === "calc") {
        sv.live = false; st.screen = "calc"; st.row = clone(sv.row); st.cur = { row: st.row, i: st.row.length };
        v = E.ev(sv.expr, env());
        st.ans = v; st.res = { v: v, view: firstView(), eng: null }; st.done = true;
        st.hist.push({ row: clone(st.row), v: v }); if (st.hist.length > 40) st.hist.shift(); st.hi = st.hist.length - 1;
        return;
      }
      var name = sv.vars[sv.at], sd = sides(sv.row), vs = {}, e2 = env(), x, ex = null, lr;
      E.VARS.forEach(function (k) { vs[k] = st.vars[k]; }); e2.vars = vs;
      function LR(val) { vs[name] = val; return [E.ev(sd[0], e2), sd[1] ? E.ev(sd[1], e2) : E.ZERO]; }
      x = E.solveNum(function (t) { var p = LR(E.unpack({ f: t })), l = E.num(p[0]), r = E.num(p[1]); return { d: l - r, s: Math.abs(l) + Math.abs(r) }; }, E.num(st.vars[name]));
      if (x === null) { st.screen = "svmsg"; st.msg = "Can't Solve"; return; }
      E.rationals(x).some(function (pq) {      /* 143.99999999 is 144 when 144 fits the equation exactly */
        try {
          var val = E.ev(String(Math.abs(pq[0])).split("").concat(pq[1] === 1 ? [] : ["÷"].concat(String(pq[1]).split(""))), e2), p;
          if (pq[0] < 0) val = E.neg(val);
          p = LR(val); if (E.isZero(E.sub(p[0], p[1]))) { ex = val; return true; }
        } catch (e) { if (!e || !e.err) throw e; }
        return false;
      });
      if (ex) lr = E.ZERO;
      else {                                 /* the real calculator keeps 15 digits: a difference smaller than that is 0 */
        ex = E.unpack({ f: x }); v = LR(ex); lr = E.num(v[0]) - E.num(v[1]);
        var hh = Math.max(Math.abs(x), 1e-3) * 1e-6, df = 0;      /* how much L − R moves when x moves by a millionth of itself */
        try { var p1 = LR(E.unpack({ f: x + hh })), p0 = LR(E.unpack({ f: x - hh })); df = Math.abs((E.num(p1[0]) - E.num(p1[1])) - (E.num(p0[0]) - E.num(p0[1]))) / 2; } catch (e) { if (!e || !e.err) throw e; }
        LR(ex);
        lr = E.unpack({ f: Math.abs(lr) <= 5e-14 * (Math.abs(E.num(v[0])) + Math.abs(E.num(v[1]))) || Math.abs(lr) <= 1e-6 * df ? 0 : lr });
      }
      st.vars[name] = ex; sv.res = { v: ex, lr: lr }; sv.view = null; st.screen = "svres";
    }
    function svAct(a) {                    /* true: the key was dealt with here; false: it goes on (typing a value, MENU, SETUP) */
      var sv = st.sv;
      if (/^(menu|setup|reset|off)$/.test(a || "")) { if (a === "off") st.sv = null; return false; }
      if (st.screen === "svmsg") { if (a === "ac" || a === "eq") st.screen = "svin"; return true; }
      if (st.screen === "svres") {
        if (a === "eq") { sv.res = null; st.screen = "svin"; }
        else if (a === "ac" || a === "on") svExit();
        else if (a === "sd") { var x = E.exact(sv.res.v); if (x && x.kind !== "int") sv.view = svView() === "dec" ? (st.setup.frac === "ab/c" ? "mixed" : "std") : "dec"; }
        return true;
      }
      if (st.row.length) {                   /* a value is being typed */
        if (a === "eq") { st.vars[sv.vars[sv.at]] = E.ev(st.row, env()); blank(); if (sv.at < sv.vars.length - 1) sv.at++; return true; }
        if (a === "ac" || a === "on") { blank(); return true; }
      } else {
        switch (a) {
          case "eq": svRun(); return true;
          case "ac": case "on": svExit(); return true;
          case "down": if (sv.at < sv.vars.length - 1) sv.at++; return true;
          case "up": if (sv.at > 0) sv.at--; return true;
          case "left": case "right": case "del": return true;
        }
      }
      if (a === null) return false;
      return !(a.slice(0, 2) === "t:" || a.slice(0, 4) === "tpl:" || /^(ten|epow|del|undo|left|right|up|down|recall)$/.test(a));
    }

    function act(a, key) {
      var d = digit(a), r = st.res;
      switch (st.screen) {
        case "error":
          if (st.mode === "eqn") { if (a === "ac") blank(); else if (a === "left" || a === "right" || a === "eq") edit(a === "right"); else return; st.screen = st.eq ? "eqed" : "eqtype"; return; }
          if (st.sv && st.sv.live) { if (a === "ac") blank(); else if (a === "left" || a === "right" || a === "eq") edit(a === "right"); else return; st.screen = "svin"; return; }
          if (a === "ac") clear(); else if (a === "left" || a === "right" || a === "eq") { st.screen = "calc"; edit(a === "right"); }
          return;
        case "menu":
          var L = key.v ? "ABC".indexOf(key.v) : -1;       /* the keys marked A, B, C pick items A, B, C, with or without ALPHA */
          if (a === "ac" || a === "menu") back();
          else if (a === "right") st.sel = (st.sel + 1) % MODES.length; else if (a === "left") st.sel = (st.sel + MODES.length - 1) % MODES.length;
          else if (a === "down") { if (st.sel + 4 < MODES.length) st.sel += 4; }
          else if (a === "up") { if (st.sel >= 4) st.sel -= 4; }
          else if (a === "eq" || d > 0 || L >= 0) {
            if (d > 0) st.sel = d - 1; else if (L >= 0) st.sel = 9 + L;
            if (st.sel === 0) { st.mode = "calc"; st.eq = null; st.sv = null; clear(); }
            else if (st.sel === 9) { st.sv = null; eqStart(); }
            else note = MODES[st.sel] + " mode is not in this practice calculator yet. Use 1: Calculate or A: Equation/Func.";
          }
          return;
        case "setup":
          if (a === "ac" || a === "setup") back(); else if (a === "down") st.page = (st.page + 1) % 4; else if (a === "up") st.page = (st.page + 3) % 4; else if (d > 0) pick(d);
          return;
        case "sub": if (a === "ac") back(); else if (d > 0) pick(d); return;
        case "prompt": if (a === "ac") back(); else if (d >= 0) pick(d); return;
        case "recall":
          if (key.v) { back(); type(key.v); } else if (a === "ac") back();
          return;
        case "reset":
          if (a === "ac") back(); else if (d >= 1 && d <= 3) { st.todo = d; st.screen = "confirm"; }
          return;
        case "confirm":
          if (a === "ac") back();
          else if (a === "eq") {
            var f = fresh();
            if (st.todo !== 2) st.setup = f.setup;
            if (st.todo !== 1) { st.vars = f.vars; st.ans = E.ZERO; st.hist = []; st.hi = -1; }
            if (st.todo === 3) { st.mode = "calc"; st.eq = null; st.sv = null; st.back = "calc"; }
            blank(); st.screen = "msg"; st.msg = ["Setup Data", "Memory", "All"][st.todo - 1];
          }
          return;
        case "msg": if (a === "ac") back(); return;
      }
      if (st.mode === "eqn" && eqAct(a, d)) return;
      if (st.sv && st.sv.live && svAct(a)) return;
      /* after a CALC answer, = asks for the values again; any key that changes what is typed ends it */
      if (st.sv && !st.sv.live && !(st.done && /^(eq|sd|mixed|eng|engb|dms|fact|sto|recall|mplus|mminus|setup|menu|reset)$/.test(a || ""))) st.sv = null;
      if (a === null) { note = "That key is for other modes, which this practice calculator does not have yet."; return; }
      if (a.slice(0, 2) === "t:") { type(a.slice(2)); return; }
      if (a.slice(0, 4) === "tpl:") { tpl(a.slice(4)); return; }
      switch (a) {
        case "ten": mark(); if (st.done) begin(false); put("1"); put("0"); var n10 = { t: "pow", s: [[]] }; put(n10); st.cur = { row: n10.s[0], i: 0 }; break;
        case "epow": mark(); if (st.done) begin(false); put("e"); var ne = { t: "pow", s: [[]] }; put(ne); st.cur = { row: ne.s[0], i: 0 }; break;
        case "eq": if (st.sv && st.done) { st.sv.live = true; blank(); st.screen = "svin"; } else run(); break;
        case "calc": svStart("calc"); break;
        case "solve": svStart("solve"); break;
        case "approx": run("dec"); break;
        case "ac": clear(); break;
        case "on": clear(); break;
        case "off": st.sv = null; clear(); st.on = false; break;
        case "del": if (st.done) edit(false); else { mark(); del(); } break;
        case "undo": undo(); break;
        case "left": case "right":             /* on an empty screen after CALC / SOLVE: the line that was typed comes back */
          if (st.done) edit(a === "right");
          else if (!st.row.length && st.last) { st.row = clone(st.last); st.cur = { row: st.row, i: a === "right" ? 0 : st.row.length }; }
          else if (a === "left") left(); else right();
          break;
        case "up":
          if (st.done) { if (st.hi > 0) recall(st.hi - 1); }
          else if (!vert(true) && !st.row.length && st.hist.length) recall(st.hist.length - 1);
          break;
        case "down": if (st.done) { if (st.hi < st.hist.length - 1) recall(st.hi + 1); } else vert(false); break;
        case "sd":
          if (!st.done) break;
          if (r.eng !== null || r.view === "sexa" || r.view === "fact") { r.eng = null; r.view = firstView(); break; }
          var x = E.exact(r.v); if (x && x.kind !== "int") r.view = r.view === "dec" ? "std" : "dec";
          break;
        case "mixed":
          if (!st.done) break;
          var q = E.exact(r.v); if (q && q.kind === "frac" && E.babs(q.n) > q.d) { r.eng = null; r.view = r.view === "mixed" ? "std" : "mixed"; }
          break;
        case "eng": if (st.done) r.eng = r.eng === null ? 0 : r.eng + 1; break;
        case "engb": if (st.done) r.eng = r.eng === null ? -1 : r.eng - 1; break;
        case "dms": if (st.done) { r.eng = null; r.view = r.view === "sexa" ? firstView() : "sexa"; } else type("°"); break;
        case "fact": if (st.done && E.factors(r.v)) { r.eng = null; r.view = r.view === "fact" ? firstView() : "fact"; } break;
        case "sto": st.sto = true; break;
        case "recall": go("recall"); break;
        case "mplus": case "mminus":
          if (!st.done && !run()) break;
          st.vars.M = a === "mplus" ? E.add(st.vars.M, st.res.v) : E.sub(st.vars.M, st.res.v);
          break;
        case "menu": go("menu"); st.sel = 0; break;
        case "setup": go("setup"); st.page = 0; break;
        case "reset": go("reset"); break;
        case "optn": note = "OPTN has nothing to choose in Calculate mode on this practice calculator."; break;
      }
    }
    function press(id) {
      var key = KEYS[id]; if (!key) return;
      note = "";
      if (!st.on) { if (id === "on") { st.on = true; st.sv = null; if (st.mode === "eqn") { blank(); st.screen = st.eq ? "eqed" : "eqtype"; } else clear(); } return; }
      if (id === "shift") { st.shift = !st.shift; st.alpha = false; return; }
      if (id === "alpha") { st.alpha = !st.alpha; st.shift = false; return; }
      var a = st.shift && key.sh ? key.sh[1] : st.alpha && key.al ? key.al[1] : key.a;
      var sto = st.sto;
      st.shift = st.alpha = false;
      try {
        if (sto) { st.sto = false; if (key.v) { store(key.v); return; } }
        act(a, key);
      } catch (e) {
        if (!e || !e.err) throw e;
        st.screen = "error"; st.err = e.err;
      }
    }

    /* ---------- the screen ---------- */
    function ind(cls, txt, on) { return '<span class="kc-i ' + cls + (on ? " on" : "") + '">' + txt + "</span>"; }
    function lines(a) { return '<div class="kc-mn">' + a.map(function (l) { return "<div>" + l + "</div>"; }).join("") + "</div>"; }
    function short(v, w) {                 /* a coefficient as it fits in its column of w characters */
      var x = E.num(v), t, p;
      if (x === 0) return "0";
      if (Math.abs(x) < 1e6 && x === Math.round(x)) t = String(x);
      else for (p = 4; p >= 1; p--) { t = String(+x.toPrecision(p)); if (t.indexOf("e") < 0 && t.length <= w) break; }
      if (t.indexOf("e") >= 0 || t.length > w) for (p = 1; p >= 0; p--) { t = x.toExponential(p).split("e"); t = t[0] + "ᴇ" + (+t[1]); if (t.length <= w) break; }
      return t.replace(/-/g, "−");
    }
    function eqGrid() {
      var q = st.eq, n = q.n, simul = q.kind === "simul", rows = simul ? n : 1, h = '<div class="kc-eq ' + (simul ? "sim" : "pol") + " n" + n + '">', r, k, lab;
      if (simul) h += '<svg class="kc-br" viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M9 2C2 2 7 20 5.5 40 5 46 3.5 49 1 50c2.5 1 4 4 4.5 10C7 80 2 98 9 98"/></svg>';
      if (!simul) h += '<div class="kc-eqh">' + POLY[n] + "</div>";
      for (r = 0; r < rows; r++) {
        h += '<div class="kc-eqr">';
        for (k = 0; k <= n; k++) {
          lab = simul ? (k < n ? UNK.charAt(k) + (k < n - 1 ? "+" : "=") : "") : (k < n ? "x" + (n - k > 1 ? "<sup>" + (n - k) + "</sup>" : "") + "+" : "");
          h += '<span class="kc-ec' + (q.at === r * (n + 1) + k ? " on" : "") + '"><b>' + short(q.c[r * (n + 1) + k], 10 - n) + "</b></span>" + (lab ? '<span class="kc-ev">' + lab + "</span>" : "");
        }
        h += "</div>";
      }
      return h + "</div>" + (st.row.length ? '<div class="kc-eix">' + hRow(st.row, st.cur) + "</div>" : '<div class="kc-rs">' + show(q.c[q.at], eqView()).h + "</div>");
    }
    function svDec(v) { return decOut(E.fmtDec(v, st.setup.fmt)); }
    function svScreen() {
      var sv = st.sv, n = sv.vars.length, h = '<div class="kc-ex kc-sve">' + hRow(sv.row, null) + '</div><div class="kc-svl">', a, i, k;
      function nm(k) { return "<span>" + (TOK[k] || k) + " =</span>"; }
      if (st.screen === "svres") return h + '<div class="kc-svr res">' + nm(sv.vars[sv.at]) + "<b>" + show(sv.res.v, svView()).h + '</b></div><div class="kc-svr"><span>L−R =</span><b>' + svDec(sv.res.lr).h + "</b></div></div>";
      if (st.row.length) return h + '<div class="kc-svr typ">' + nm(sv.vars[sv.at]) + "<em>" + hRow(st.row, st.cur) + "</em></div></div>";
      a = Math.max(0, Math.min(sv.at - 1, n - 3));
      for (i = a; i < Math.min(n, a + 3); i++) { k = sv.vars[i]; h += '<div class="kc-svr' + (i === sv.at ? " on" : "") + '">' + nm(k) + "<b>" + svDec(st.vars[k]).h + "</b></div>"; }
      return h + "</div>";
    }
    function lcd() {
      var s = st.setup, h, i, q = st.eq, sol = st.screen === "eqsol" ? q.sols[q.si] : null;
      SEPON = s.sep !== false;
      if (!st.on) return "";
      var top = '<div class="kc-st">' + ind("s", "S", st.shift) + ind("a", "A", st.alpha) + ind("m", "M", !E.isZero(st.vars.M)) + ind("io", "STO", st.sto) + ind("io", "RCL", st.screen === "recall") +
        ind("mt", '√<i class="b"></i>', s.io === 1) + ind("ang", s.ang, true) + ind("fx", s.fmt.k === "fix" ? "FIX" : "SCI", s.fmt.k !== "norm") +
        ind("hs dn", "▼", sol ? q.si < q.sols.length - 1 : st.screen === "svin" ? !st.row.length && st.sv.at < st.sv.vars.length - 1 : st.screen === "calc" && st.done && st.hi < st.hist.length - 1) + ind("hs", "▲", sol ? q.si > 0 : st.screen === "svin" ? !st.row.length && st.sv.at > 0 : st.screen === "calc" && (st.done ? st.hi > 0 : !st.row.length && st.hist.length > 0)) +
        ind("cx", "i", !!q && q.kind === "poly" && s.cplx !== false && (st.screen === "eqed" || st.screen === "eqsol")) + "</div>";
      switch (st.screen) {
        case "error": return top + lines([st.err + " ERROR"]) + '<div class="kc-warn">⚠</div><div class="kc-bar">Back</div>';
        case "menu":
          h = '<div class="kc-modes">'; var off = st.sel < 8 ? 0 : 8;
          for (i = off; i < Math.min(off + 8, MODES.length); i++) h += '<div class="' + (i === st.sel ? "on" : "") + '"><span>' + MODE_IC[i] + "</span><small>" + (i < 9 ? i + 1 : "ABC".charAt(i - 9)) + "</small></div>";
          return h + "</div>" + lines([(st.sel < 9 ? st.sel + 1 : "ABC".charAt(st.sel - 9)) + ":" + MODES[st.sel]]);
        case "setup":
          h = []; for (i = 0; i < 4; i++) { var it = SETUP[st.page * 4 + i]; if (it) h.push((it[1] ? "" : '<span class="off">') + (i + 1) + ":" + it[0] + (it[1] ? "" : "</span>")); }
          return '<div class="kc-pg">' + (st.page > 0 ? "▲" : "&nbsp;") + "<br>" + (st.page < 3 ? "▼" : "") + "</div>" + lines(h);
        case "sub": return lines((st.sub[2] ? [st.sub[2]] : []).concat(st.sub[1].map(function (o, k) { return (o[1] ? "" : '<span class="off">') + (k + 1) + ":" + o[0] + (o[1] ? "" : "</span>"); })));
        case "prompt": return top + lines([(st.sub === "fix" ? "Fix" : "Sci") + "&nbsp;&nbsp;&nbsp;0~9?"]);
        case "recall": return top + '<div class="kc-vars">' + E.VARS.map(function (k) { return "<div><b>" + (TOK[k] || k) + "</b>=" + decOut(E.fmtDec(st.vars[k], { k: "norm", n: 1 })).h + "</div>"; }).join("") + "</div>";
        case "reset": return lines(["Reset?", "1:Setup Data", "2:Memory", "3:Initialize All"]);
        case "confirm": return lines(["Reset?", "[=]&nbsp;:Yes", "[AC]:Cancel"]);
        case "msg": return lines(["Reset " + st.msg + "!", "", "Press [AC] key"]);
        case "eqtype": return top + lines(["1:Simul Equation", "2:Polynomial"]);
        case "eqn": return top + lines(st.pend === "simul" ? ["Simul Equation", "Number of Unknowns?", "Select 2~4"] : ["Polynomial", "Polynomial Degree?", "Select 2~4"]);
        case "eqmsg": return top + lines(["", st.msg]);
        case "eqed": return top + eqGrid();
        case "svin": case "svres": return top + svScreen();
        case "svmsg": return top + lines(["", st.msg]);
        case "eqsol": return top + '<div class="kc-mn kc-sl">' + (sol.hd ? "<div>" + sol.hd + "</div>" : "") + "<div>" + sol.h + '</div></div><div class="kc-rs">' + showC(sol.v, eqView()).h + "</div>";
      }
      return top + '<div class="kc-ex">' + hRow(st.row, st.done ? null : st.cur) + '</div><div class="kc-rs">' + (st.done ? answer().h : "") + "</div>";
    }
    return {
      press: press,
      keys: function (seq) { String(seq).split(/\s+/).forEach(function (k) { if (k) press(k); }); return this; },
      lcd: lcd,
      note: function () { return note; },
      hint: function () {
        var sol = st.screen === "eqsol" ? st.eq.sols[st.eq.si] : null;
        return st.on ? ({ menu: "1 = Calculate · A (the (−) key) = Equation · or ◀ ▶ ▲ ▼ then =", eqtype: "Equation mode: press 1 or 2 · MENU then 1 goes back to Calculate", eqn: "Press 2, 3 or 4",
          eqed: "Type a number, = stores it · = again solves · AC clears every number", eqsol: (sol && sol.caps ? "This is the " + sol.s.charAt(0) + "-value of the " + (sol.caps === "Minimum" ? "lowest" : "highest") + " point of y = ax² + bx + c · " : "") + "= or ▼ next answer · S⇔D decimal · AC back to the numbers", eqmsg: "AC goes back to the numbers",
          svin: st.sv ? (st.row.length ? "= stores this value for " + st.sv.vars[st.sv.at] + " · AC clears it" : st.sv.kind === "solve" ? "= solves for " + st.sv.vars[st.sv.at] + " (starts from the value shown)" + (st.sv.vars.length > 1 ? " · ▲ ▼ choose the unknown" : "") + " · type a value then = to change it · AC leaves" : "Type a value then = · = with nothing typed works it out · AC leaves") : "",
          svres: "L−R = 0 means both sides are equal · = goes back to the values · S⇔D fraction or decimal · AC leaves", svmsg: "No solution found from this start · AC goes back: try another starting value" })[st.screen] || "" : "";
      },
      read: function () {
        var q = st.eq, sol = st.screen === "eqsol" ? q.sols[q.si] : null;
        return { on: st.on, screen: st.screen, err: st.screen === "error" ? st.err : "", expr: tRow(st.row), res: sol ? showC(sol.v, eqView()).s : st.screen === "svres" ? show(st.sv.res.v, svView()).s : st.done && st.screen === "calc" ? answer().s : "", done: st.done,
          shift: st.shift, alpha: st.alpha, sto: st.sto, ang: st.setup.ang, fmt: st.setup.fmt.k + st.setup.fmt.n, io: st.setup.io, page: st.page, sel: st.sel,
          sv: st.sv && st.sv.live ? { kind: st.sv.kind, vars: st.sv.vars.join(""), at: st.sv.vars[st.sv.at], lr: st.sv.res ? svDec(st.sv.res.lr).s : "", typing: tRow(st.row) } : null,
          mode: st.mode, lab: sol ? (sol.caps ? sol.caps + " " : "") + sol.s : "", msg: st.screen === "eqmsg" || st.screen === "svmsg" ? st.msg : "",
          eq: q ? { kind: q.kind, n: q.n, at: q.at, cells: q.c.map(function (v) { return show(v, "std").s; }), sols: q.sols.length, si: q.si } : null };
      },
      save: function () { var v = {}; E.VARS.forEach(function (k) { v[k] = E.pack(st.vars[k]); }); return { setup: st.setup, vars: v, ans: E.pack(st.ans) }; }
    };
  }
  if (NODE) { module.exports = { Model: Model, KEYS: KEYS }; return; }

  /* ================= the pop-up ================= */
  var CSS = [
    ".kc-fab{position:fixed;right:18px;bottom:18px;z-index:85;width:56px;height:56px;border-radius:50%;border:0;padding:0;cursor:pointer;display:grid;place-items:center;color:#fff;background:linear-gradient(160deg,#3d434a,#1c1f23);box-shadow:0 4px 0 #0c0d0f,0 14px 24px -8px rgba(0,0,0,.55);transition:transform .12s;-webkit-tap-highlight-color:transparent}",
    ".kc-fab[hidden]{display:none}.kc-fab:hover{transform:translateY(-2px)}.kc-fab:active{transform:translateY(2px);box-shadow:0 2px 0 #0c0d0f}.kc-fab.kc-on{background:linear-gradient(160deg,#4b8cf0,#1f58c0)}",
    ".kc-fab svg{width:28px;height:28px}.kc-fab span{position:absolute;right:64px;white-space:nowrap;background:#1c1f23;color:#fff;font:600 12.5px/1 system-ui,sans-serif;padding:7px 10px;border-radius:9px;opacity:0;pointer-events:none;transition:opacity .15s}.kc-fab:hover span,.kc-fab:focus-visible span{opacity:1}",
    "@media(max-width:700px){.kc-fab{right:12px;bottom:84px;width:50px;height:50px}.kc-fab span{display:none}}",
    ".kc-wrap{position:fixed;left:0;top:0;z-index:120;touch-action:none;-webkit-user-select:none;user-select:none;animation:kcin .18s ease-out}.kc-wrap[hidden]{display:none}",
    "@keyframes kcin{from{opacity:0}}@keyframes kcblink{50%{opacity:0}}",
    ".kc{position:relative;width:340px;box-sizing:border-box;padding:12px 18px 12px;border-radius:26px 26px 34px 34px;color:#eef0f2;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;background:linear-gradient(165deg,#474c53 0,#2b2f34 22%,#1b1e22 100%);box-shadow:inset 0 2px 0 rgba(255,255,255,.22),inset 0 -4px 0 rgba(0,0,0,.45),inset 2px 0 0 rgba(255,255,255,.06),inset -2px 0 0 rgba(0,0,0,.3),0 30px 60px -14px rgba(0,0,0,.65),0 6px 14px rgba(0,0,0,.35);outline:0;cursor:grab}",
    ".kc.drag{cursor:grabbing}.kc *{box-sizing:border-box}",
    ".kc-top{display:flex;align-items:center;gap:8px;height:26px;margin:0 2px 6px}.kc-brand{font:800 13px/1 'Helvetica Neue',Arial,sans-serif;letter-spacing:.16em;color:#f3f4f5}.kc-model{font:500 9.5px/1 'Helvetica Neue',Arial,sans-serif;letter-spacing:.08em;color:#9aa1a9;text-transform:uppercase;flex:1}",
    ".kc-sol{width:58px;height:16px;border-radius:3px;background:repeating-linear-gradient(90deg,#3a1f1c 0 13px,#1d0f0e 13px 14.5px);box-shadow:inset 0 1px 3px rgba(0,0,0,.8),0 1px 0 rgba(255,255,255,.12)}",
    ".kc-x{width:26px;height:26px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;font:400 18px/1 system-ui,sans-serif;cursor:pointer;display:grid;place-items:center;padding:0 0 2px}.kc-x:hover{background:#d8455a}",
    ".kc-lcdw{padding:9px 10px;border-radius:12px;background:linear-gradient(#0c0d0f,#1a1c20);box-shadow:inset 0 2px 5px rgba(0,0,0,.9),0 1px 0 rgba(255,255,255,.14)}",
    ".kc-lcd{position:relative;height:118px;border-radius:5px;overflow:hidden;background:linear-gradient(175deg,#d6e2d1,#c3d0be);color:#10140f;box-shadow:inset 0 2px 7px rgba(30,45,30,.45);cursor:default}.kc-lcd.off{background:linear-gradient(175deg,#bcc8b8,#aebaa9)}",
    ".kc-st{display:flex;align-items:center;gap:5px;height:15px;padding:2px 7px 0;font:800 8.5px/1 'Helvetica Neue',Arial,sans-serif}.kc-i{visibility:hidden}.kc-i.on{visibility:visible}.kc-i.s,.kc-i.a,.kc-i.ang{background:#10140f;color:#d2decd;padding:1.5px 3px;border-radius:2px}.kc-i.io{display:none}.kc-i.io.on{display:inline}.kc-i.mt{margin-left:26px;font-size:10px}.kc-i i.b{display:inline-block;width:.55em;height:.62em;border:1px solid currentColor;margin-left:.5px;vertical-align:-.02em}.kc-i.fx{margin-left:6px}.kc-i.hs{font-size:8px}.kc-i.dn{margin-left:auto}.kc-i.cx{margin-left:5px;font:italic 700 10.5px/1 'Times New Roman',Times,serif}.kc-i.fx:not(.on){display:none}",
    ".kc-ex{position:absolute;left:8px;right:8px;top:16px;height:62px;padding-top:3px;overflow:hidden;white-space:nowrap;font:700 17px/1.3 'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.01em}",
    ".kc-rs{position:absolute;right:8px;bottom:5px;left:8px;text-align:right;white-space:nowrap;font:700 23px/1.1 'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.01em}.kc-rs .kc-fr{font-size:.66em;font-weight:700}.kc-rs .kc-pw{font-size:.6em;vertical-align:.75em}.kc-rs .kc-pi{font-family:'Times New Roman',serif;font-weight:700}",
    ".kc-fr{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 2px;font-size:.88em;line-height:1.12}.kc-fr>span{display:block;padding:0 2px;min-width:.7em;text-align:center;white-space:nowrap}.kc-fr>span:first-child{align-self:stretch;border-bottom:1.5px solid currentColor;padding-bottom:1px}.kc-fr>span:last-child{padding-top:1px}",
    ".kc-sep{display:inline-block;width:.32em;margin-right:-.04em;text-align:center}.kc-pw{display:inline-block;font-size:.68em;vertical-align:.6em;line-height:1.05;min-width:.3em}.kc-sb{display:inline-block;font-size:.68em;vertical-align:-.35em;line-height:1}.kc-e10{font-size:.68em;vertical-align:-.05em;letter-spacing:-.02em}.kc-ng{display:inline-block;font-size:.8em;vertical-align:.18em;margin-right:1px}",
    ".kc-sq{display:inline-flex;align-items:stretch;vertical-align:middle;margin:0 1px}.kc-rad{width:.6em;height:auto;min-height:1em;flex:none;fill:none;stroke:currentColor;stroke-width:1.5;overflow:visible}.kc-rad path{vector-effect:non-scaling-stroke}.kc-sqi{border-top:1.5px solid currentColor;padding:1px 2px 0 1px;min-width:.55em;display:inline-block;margin-top:.5px}.kc-ix{font-size:.55em;align-self:flex-start;margin-right:-.3em}",
    ".kc-ab{display:inline-block;border-left:1.5px solid currentColor;border-right:1.5px solid currentColor;padding:0 3px;margin:0 2px;min-width:.6em}",
    ".kc-box{display:inline-block;width:.56em;height:.78em;border:1.2px solid currentColor;vertical-align:-.06em;margin:0 1.5px;opacity:.8}.kc-cur{display:inline-block;width:0;height:1.05em;border-left:2px solid currentColor;margin:0 -1px;vertical-align:-.18em;animation:kcblink 1s steps(1) infinite}",
    ".kc-mn{padding:3px 9px;font:700 14px/1.32 Menlo,Consolas,'DejaVu Sans Mono',monospace;white-space:nowrap}.kc-mn .off{opacity:.42}.kc-st+.kc-mn{padding-top:1px}.kc-pg{position:absolute;right:7px;top:3px;font-size:8px;line-height:1.25;text-align:center}",
    ".kc-warn{position:absolute;left:0;right:0;top:44px;text-align:center;font-size:25px;line-height:1}.kc-bar{position:absolute;left:10px;right:10px;bottom:6px;background:#10140f;color:#d2decd;font:700 13.5px/1.35 Menlo,Consolas,monospace;padding:0 6px}",
    ".kc-modes{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1.5px solid #10140f;margin:3px 6px 0}.kc-modes>div{position:relative;height:36px;display:grid;place-items:center;text-align:center;font:700 10.5px/1.05 'Helvetica Neue',Arial,sans-serif;border-right:1.5px solid #10140f}.kc-modes>div:nth-child(4n){border-right:0}.kc-modes>div:nth-child(n+5){border-top:1.5px solid #10140f}.kc-modes>div.on{background:#10140f;color:#d2decd}.kc-modes small{position:absolute;right:2px;bottom:1px;font-size:8px}.kc-modes svg{width:27px;height:19px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;display:block}.kc-modes+.kc-mn{font-size:13.5px}",
    ".kc-eq{position:absolute;left:7px;right:7px;top:17px;font:700 12px/1 Menlo,Consolas,'DejaVu Sans Mono',monospace}.kc-eq.sim{padding-left:13px}.kc-br{position:absolute;left:1px;top:0;width:9px;height:100%;fill:none;stroke:#10140f;stroke-width:1.5;stroke-linecap:round;overflow:visible}.kc-eqh{margin:-1px 0 3px 1px;font-size:11.5px;line-height:1.15}.kc-eqh sup,.kc-ev sup,.kc-mn sup{font-size:.68em;line-height:0}",
    ".kc-eqr{display:flex;align-items:center;height:15px;white-space:nowrap}.kc-ec{flex:1 1 0;min-width:0;line-height:14px;text-align:right;overflow:hidden;font-variant-numeric:tabular-nums}.kc-ec b{display:inline-block;padding:0 2px;border-radius:1.5px;font-weight:700}.kc-ec.on b{background:#10140f;color:#d2decd}",
    ".kc-ev{flex:none;min-width:22px;padding-right:1px;text-align:left}.kc-eq.n4{font-size:10.5px}.kc-eq.n4 .kc-ev{min-width:17px}.kc-eq.n4 .kc-ec b{padding:0 1px}",
    ".kc-eix{position:absolute;left:8px;right:8px;bottom:3px;height:40px;display:flex;align-items:flex-end;overflow:hidden;white-space:nowrap;font:700 16px/1.3 'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.01em}.kc-eix>*{flex:none}",
    ".kc-im{font-family:'Times New Roman',Times,serif;margin-left:2px}",
    ".kc-int{display:inline-flex;align-items:stretch;vertical-align:middle;min-height:2.3em;margin:0 1px}.kc-ints{flex:none;width:.6em;height:auto;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;overflow:visible}" +
    ".kc-lim{display:flex;flex-direction:column;justify-content:space-between;margin:-1px 3px -1px 1px;font-size:.62em;line-height:1.1}.kc-lim>span{display:block;min-width:.5em;white-space:nowrap}.kc-lim>span:last-child{margin-left:-.42em}" +
    ".kc-intb{display:block;align-self:center;white-space:nowrap}" +
    ".kc-dx{margin-left:3px}.kc-at{display:inline-block;border-left:1.5px solid currentColor;margin-left:1px;padding:1.1em 0 0 2px;font-size:.62em;line-height:1.1;vertical-align:-.75em}" +
    ".kc-sve{height:44px;padding-top:1px;font-size:15px}.kc-svl{position:absolute;left:8px;right:8px;bottom:4px;font:700 14px/16px 'Helvetica Neue',Helvetica,Arial,sans-serif;letter-spacing:.01em}" +
    ".kc-svr{display:flex;align-items:flex-end;justify-content:space-between;min-height:16px;white-space:nowrap}.kc-svr>span{flex:none}.kc-svr>b{padding:0 2px;border-radius:1.5px;font-weight:700}.kc-svr.on>b{background:#10140f;color:#d2decd}" +
    ".kc-svr>em{flex:1;min-width:0;margin-left:6px;overflow:hidden;font-style:normal;font-size:15px;line-height:1.3}.kc-svr.res>b{font-size:19px;line-height:1.15}" +
    ".kc-vars{display:grid;grid-template-columns:1fr 1fr 1fr;gap:1px 6px;padding:3px 8px;font:700 11px/1.5 Menlo,Consolas,monospace;white-space:nowrap}.kc-vars div{overflow:hidden}.kc-vars .kc-pw{font-size:.75em}",
    ".kc-ctl{display:grid;grid-template-columns:repeat(6,1fr);grid-template-rows:auto auto;gap:5px 7px;margin-top:11px;align-items:end}",
    ".kc-k{display:flex;flex-direction:column;align-items:stretch;min-width:0}.kc-l{height:12px;display:flex;justify-content:space-between;align-items:flex-end;gap:2px;padding:0 1px 1.5px;font:700 8px/1 'Helvetica Neue',Arial,sans-serif;white-space:nowrap;pointer-events:none}.kc-l .sh{color:#f1c84c}.kc-l .al{color:#ff8098}.kc-l .xx{color:#79b4ff;font-size:7px}.kc-l sup,.kc-l sub{font-size:.75em;line-height:0}.kc-l i.b,.kc-key i.b{display:inline-block;width:.52em;height:.62em;border:1px solid currentColor;margin:0 1px;vertical-align:-.02em}.kc-l sup i.b,.kc-key sup i.b,.kc-key sub i.b{width:.6em;height:.66em}",
    ".kf{display:inline-flex;flex-direction:column;align-items:center;gap:1.5px;vertical-align:middle}.kf i.b{margin:0!important}.kf i.b:first-child{background:currentColor}.kf::before{content:'';order:1;width:140%;border-top:1.2px solid currentColor}.kf i.b:last-child{order:2}",
    ".kc-key{appearance:none;-webkit-appearance:none;border:0;margin:0;padding:0;cursor:pointer;font-family:inherit;color:inherit;-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .05s,box-shadow .05s,filter .05s}.kc-key:focus-visible{outline:2px solid #7db7ff;outline-offset:2px}",
    ".kc-fn{display:grid;grid-template-columns:repeat(6,1fr);gap:4px 7px;margin-top:5px}.kc-fn .kc-key,.kc-ctl .kc-key.f{height:27px;border-radius:7px;background:linear-gradient(#555b63,#33373d 55%,#26292e);color:#f4f5f6;font:600 12.5px/1 'Helvetica Neue',Arial,sans-serif;box-shadow:0 2.5px 0 #08090a,inset 0 1px 0 rgba(255,255,255,.26),inset 0 -1px 0 rgba(0,0,0,.4)}.kc-key sup,.kc-key sub{font-size:.68em;line-height:0}",
    ".kc-key.f:active,.kc-key.f.dn{transform:translateY(2px);box-shadow:0 .5px 0 #08090a,inset 0 1px 0 rgba(255,255,255,.2);filter:brightness(1.15)}",
    ".kc-key.r{width:31px;height:31px;border-radius:50%;justify-self:center;align-self:center;background:radial-gradient(circle at 35% 28%,#f6f7f8,#b9bec4 55%,#868c93);box-shadow:0 3px 0 #08090a,inset 0 -2px 3px rgba(0,0,0,.25);font-size:0}.kc-key.r:active,.kc-key.r.dn{transform:translateY(2px);box-shadow:0 1px 0 #08090a}",
    ".kc-k.rk{align-items:center}.kc-k.rk .kc-l{justify-content:center;gap:4px;height:13px;font-size:8.5px}.kc-k.rk .kc-l .mn{color:#f1f2f3}",
    ".kc-pad{grid-column:3/5;grid-row:1/3;justify-self:center;align-self:center;position:relative;width:104px;height:70px;border-radius:50%;background:radial-gradient(ellipse at 40% 25%,#f4f5f6,#b4b9bf 55%,#7d838a);box-shadow:0 4px 0 #08090a,inset 0 -3px 5px rgba(0,0,0,.28),0 0 0 3px #16181b}",
    ".kc-pad .kc-key{position:absolute;background:none;color:#22262b;font-size:9.5px;display:grid;place-items:center}.kc-pad .kc-key:active,.kc-pad .kc-key.dn{color:#1f58c0;transform:scale(.86)}.kc-pad [data-k=up]{left:27px;right:27px;top:0;height:27px}.kc-pad [data-k=down]{left:27px;right:27px;bottom:0;height:27px}.kc-pad [data-k=left]{left:0;top:14px;bottom:14px;width:34px}.kc-pad [data-k=right]{right:0;top:14px;bottom:14px;width:34px}.kc-pad::after{content:'';position:absolute;left:37px;right:37px;top:24px;bottom:24px;border-radius:50%;background:radial-gradient(circle at 40% 30%,#3a3f45,#16181b);pointer-events:none}",
    ".kc-nm{display:grid;grid-template-columns:repeat(5,1fr);gap:3px 9px;margin-top:9px}.kc-nm .kc-l{height:13px;font-size:8.5px;justify-content:flex-start;gap:7px}.kc-nm .kc-key{height:37px;border-radius:9px;font:700 20px/1 'Helvetica Neue',Arial,sans-serif;color:#15181b;background:linear-gradient(#fbfbfc,#dfe2e6 50%,#c3c8ce);box-shadow:0 3.5px 0 #5d636a,0 5px 0 #08090a,inset 0 1px 0 #fff}.kc-nm .kc-key.blue{color:#fff;font-size:15.5px;background:linear-gradient(#5b9bf7,#2f6fd8 50%,#1e54b6);box-shadow:0 3.5px 0 #123a85,0 5px 0 #08090a,inset 0 1px 0 rgba(255,255,255,.5)}.kc-nm .kc-key.sm{font-size:15.5px}.kc-nm .kc-key sup{font-size:.6em}",
    ".kc-nm .kc-key:active,.kc-nm .kc-key.dn{transform:translateY(3px);box-shadow:0 .5px 0 #5d636a,0 2px 0 #08090a;filter:brightness(.96)}.kc-nm .kc-key.blue:active,.kc-nm .kc-key.blue.dn{box-shadow:0 .5px 0 #123a85,0 2px 0 #08090a}",
    ".kc-note{min-height:26px;margin:9px 2px 0;font:500 10.5px/1.25 system-ui,sans-serif;color:#aeb5bd;text-align:center;display:grid;place-items:center}.kc-note.hot{color:#ffd774}",
    ".kc.sh-on .kc-l .sh{text-shadow:0 0 6px rgba(241,200,76,.9)}.kc.al-on .kc-l .al{text-shadow:0 0 6px rgba(255,128,152,.95)}"
  ].join("\n");
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.6"/><rect x="7.8" y="5.3" width="8.4" height="3.6" rx=".8"/><path d="M8.4 12.4h.01M12 12.4h.01M15.6 12.4h.01M8.4 15.4h.01M12 15.4h.01M15.6 15.4h.01M8.4 18.4h.01M12 18.4h.01M15.6 18.4h.01" stroke-width="2.2"/></svg>';
  var IDLE = "Drag to move · SHIFT = yellow labels · ALPHA = red labels";
  var STORE = "stepup-calc-v1", CFG = window.STEPUP_CALC_CONFIG || {};
  var TOUCH = !!(window.matchMedia && window.matchMedia("(pointer:coarse)").matches);     /* fingers get a larger calculator when there is room */

  function el(tag, cls, html, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; }
  function keyCell(id, parent, cls) {
    var k = KEYS[id], cell = el("div", "kc-k", null, parent);
    el("div", "kc-l", (k.sh ? '<span class="sh">' + k.sh[0] + "</span>" : "<span></span>") + (k.x ? '<span class="xx">' + k.x + "</span>" : "") + (k.al ? '<span class="al">' + k.al[0] + "</span>" : ""), cell);
    var btn = el("button", "kc-key " + cls, k.m, cell);
    btn.type = "button"; btn.setAttribute("data-k", id); btn.setAttribute("aria-label", k.n || k.m.replace(/<[^>]+>/g, ""));
    return cell;
  }

  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) { saved = null; }
  var model = Model(saved), wrap, body, lcdEl, noteEl, fab, pos = saved && saved.pos, moved = !!pos, noteT = 0;   /* moved: the student dragged it, so keep it there */

  function persist() { try { var s = model.save(); s.pos = moved ? pos : null; localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) { /* private mode */ } }
  function paint() {
    var r = model.read(), n = model.note();
    lcdEl.innerHTML = model.lcd();
    lcdEl.classList.toggle("off", !r.on);
    body.classList.toggle("sh-on", r.shift); body.classList.toggle("al-on", r.alpha);
    var ex = lcdEl.querySelector(".kc-ex,.kc-eix"), cur = ex && ex.querySelector(".kc-cur");
    if (ex && cur) { var a = cur.getBoundingClientRect(), c = ex.getBoundingClientRect(), z = c.width / ex.offsetWidth || 1; if (a.right > c.right - 6) ex.scrollLeft += (a.right - c.right) / z + 10; else if (a.left < c.left + 2) ex.scrollLeft -= (c.left - a.left) / z + 10; }
    var idle = model.hint() || IDLE;
    clearTimeout(noteT);
    noteEl.textContent = n || idle; noteEl.classList.toggle("hot", !!n);
    if (n) noteT = setTimeout(function () { noteEl.textContent = idle; noteEl.classList.remove("hot"); }, 5000);
    lcdEl.setAttribute("aria-label", r.on ? (r.screen === "error" ? r.err + " error" : r.msg ? r.msg : r.lab ? r.lab + " " + r.res : r.expr + (r.res ? " equals " + r.res : "")) : "Calculator off");
  }
  function hit(id) { model.press(id); paint(); persist(); }
  function fit() {
    if (!wrap || wrap.hidden) return;
    body.style.zoom = 1;
    var r = body.getBoundingClientRect(), z = Math.min(CFG.maxScale || (TOUCH ? 1.25 : 1), (window.innerHeight - 12) / r.height, (window.innerWidth - 8) / r.width);
    body.style.zoom = z;
    r = body.getBoundingClientRect();
    var w = r.width, h = r.height;
    if (!moved || !pos) pos = CFG.center ? { x: (window.innerWidth - w) / 2, y: Math.max(6, (window.innerHeight - h) / 2) } : window.innerWidth < 700 ? { x: (window.innerWidth - w) / 2, y: window.innerHeight - h - 6 } : { x: window.innerWidth - w - 28, y: Math.max(6, (window.innerHeight - h) / 2) };
    pos.x = Math.max(4 - w * .6, Math.min(window.innerWidth - w * .4, pos.x)); pos.y = Math.max(4, Math.min(window.innerHeight - 60, pos.y));
    wrap.style.transform = "translate(" + Math.round(pos.x) + "px," + Math.round(pos.y) + "px)";
  }
  function build() {
    el("style", null, CSS, document.head);
    fab = el("button", "kc-fab", ICON + "<span>Calculator</span>", document.body);
    fab.type = "button"; fab.setAttribute("aria-label", "Open the calculator"); fab.onclick = function () { api.toggle(); };
    if (CFG.button === false) fab.hidden = true;
    wrap = el("div", "kc-wrap", null, document.body); wrap.hidden = true;
    body = el("div", "kc", null, wrap); body.tabIndex = -1; body.setAttribute("role", "dialog"); body.setAttribute("aria-label", "Scientific calculator");
    var top = el("div", "kc-top", '<span class="kc-brand">STEP UP</span><span class="kc-model">Scientific</span><span class="kc-sol"></span>', body);
    var x = el("button", "kc-x", "×", top); x.type = "button"; x.setAttribute("aria-label", "Close the calculator"); x.onclick = function () { api.close(); };
    lcdEl = el("div", "kc-lcd", null, el("div", "kc-lcdw", null, body)); lcdEl.setAttribute("role", "status");
    var ctl = el("div", "kc-ctl", null, body);
    [["shift", '<span class="sh">SHIFT</span>'], ["alpha", '<span class="al">ALPHA</span>']].forEach(function (p) {
      var c = el("div", "kc-k rk", '<div class="kc-l">' + p[1] + "</div>", ctl), bt = el("button", "kc-key r", p[0], c); bt.type = "button"; bt.setAttribute("data-k", p[0]); bt.setAttribute("aria-label", p[0]);
    });
    var pad = el("div", "kc-pad", null, ctl);
    ["up", "left", "right", "down"].forEach(function (d) { var bt = el("button", "kc-key", KEYS[d].m, pad); bt.type = "button"; bt.setAttribute("data-k", d); bt.setAttribute("aria-label", KEYS[d].n); });
    [["menu", '<span class="mn">MENU</span><span class="sh">SETUP</span>'], ["on", '<span class="mn">ON</span>']].forEach(function (p) {
      var c = el("div", "kc-k rk", '<div class="kc-l">' + p[1] + "</div>", ctl), bt = el("button", "kc-key r", p[0], c); bt.type = "button"; bt.setAttribute("data-k", p[0]); bt.setAttribute("aria-label", p[0]);
    });
    keyCell("optn", ctl, "f"); keyCell("calc", ctl, "f"); keyCell("int", ctl, "f").style.gridColumn = "5"; keyCell("x", ctl, "f");
    var fn = el("div", "kc-fn", null, body);
    LAYOUT.fn.forEach(function (row) { row.forEach(function (id) { keyCell(id, fn, "f"); }); });
    var nm = el("div", "kc-nm", null, body);
    LAYOUT.nm.forEach(function (row) { row.forEach(function (id) { keyCell(id, nm, id === "del" || id === "ac" ? "blue" : id === "exp" || id === "ans" ? "sm" : ""); }); });
    noteEl = el("div", "kc-note", IDLE, body);

    /* keys answer on pointer-down (no 300 ms wait on phones); Enter / Space still work for keyboard users */
    var drag = null;
    body.addEventListener("pointerdown", function (ev) {
      var k = ev.target.closest && ev.target.closest("[data-k]");
      body.focus({ preventScroll: true });
      if (k) { ev.preventDefault(); hit(k.getAttribute("data-k")); return; }
      if (ev.target.closest(".kc-x")) return;
      drag = { x: ev.clientX - pos.x, y: ev.clientY - pos.y }; body.classList.add("drag");
      try { body.setPointerCapture(ev.pointerId); } catch (e) { /* older browsers */ }
    });
    body.addEventListener("pointermove", function (ev) { if (!drag) return; pos = { x: ev.clientX - drag.x, y: ev.clientY - drag.y }; moved = true; fit(); });
    function drop() { if (drag) { drag = null; body.classList.remove("drag"); persist(); } }
    body.addEventListener("pointerup", drop); body.addEventListener("pointercancel", drop);
    body.addEventListener("click", function (ev) { var k = ev.target.closest && ev.target.closest("[data-k]"); if (k && ev.detail === 0) hit(k.getAttribute("data-k")); });
    var MAP = { Enter: "eq", "=": "eq", Backspace: "del", Delete: "ac", "+": "add", "-": "sub", "*": "mul", x: "mul", "/": "div", ".": "dot", ",": "dot", "(": "lp", ")": "rp", "^": "pow", ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
    body.addEventListener("keydown", function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key === "Escape") { api.close(); return; }
      if ((ev.key === "Enter" || ev.key === " ") && ev.target !== body) return;      /* a focused key button: let the click through */
      var id = /^\d$/.test(ev.key) ? ev.key : MAP[ev.key];
      if (!id) return;
      ev.preventDefault(); ev.stopPropagation();
      var bt = body.querySelector('[data-k="' + id + '"]'); if (bt) { bt.classList.add("dn"); setTimeout(function () { bt.classList.remove("dn"); }, 110); }
      hit(id);
    });
    window.addEventListener("resize", fit);
    paint();
  }
  var api = {
    open: function () { wrap.hidden = false; fab.classList.add("kc-on"); fab.setAttribute("aria-label", "Close the calculator"); fit(); paint(); body.focus({ preventScroll: true }); },
    close: function () { wrap.hidden = true; fab.classList.remove("kc-on"); fab.setAttribute("aria-label", "Open the calculator"); },
    toggle: function () { if (wrap.hidden) api.open(); else api.close(); },
    press: function (id) { hit(id); return api; },
    keys: function (seq) { model.keys(seq); paint(); persist(); return api; },
    read: function () { var r = model.read(); r.open = !wrap.hidden; r.note = model.note(); return r; }
  };
  window.StepUpCalc = api;
  if (window.IGCSE) window.IGCSE.calc = api;
  if (document.body) build(); else document.addEventListener("DOMContentLoaded", build);
})();
