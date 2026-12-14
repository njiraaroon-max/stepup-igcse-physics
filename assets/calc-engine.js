/* STEP UP scientific calculator, part 1 of 2: the maths.
   Master copy: scientific-calculator/ (edit there, then run sync.py to update the pages that use it).
   Exact numbers (fractions, surds, multiples of pi) with a decimal fallback, the expression parser,
   and the number formats of a school natural-display calculator (Norm / Fix / Sci, ENG, S<=>D).
   No page code in here, so this file also runs under Node for the tests. */
(function () {
  "use strict";
  var B = BigInt, B0 = B(0), B1 = B(1), B2 = B(2), B10 = B(10);
  var MATH = { err: "Math" }, SYN = { err: "Syntax" };

  /* ---------- rationals ---------- */
  function babs(a) { return a < B0 ? -a : a; }
  function bgcd(a, b) { a = babs(a); b = babs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function blen(a) { return babs(a).toString().length; }
  function p10(k) { return B10 ** B(k); }
  function Q(n, d) {
    if (d === undefined) d = B1;
    if (d === B0) throw MATH;
    if (d < B0) { n = -n; d = -d; }
    var g = bgcd(n, d); if (g === B0) g = B1;
    return { n: n / g, d: d / g };
  }
  function qadd(a, b) { return Q(a.n * b.d + b.n * a.d, a.d * b.d); }
  function qmul(a, b) { return Q(a.n * b.n, a.d * b.d); }
  function qdiv(a, b) { if (b.n === B0) throw MATH; return Q(a.n * b.d, a.d * b.n); }
  function qneg(a) { return { n: -a.n, d: a.d }; }
  function bsqrt(s) { if (s < B2) return s; var x = B(Math.floor(Math.sqrt(Number(s)))), y; for (;;) { y = (x + s / x) / B2; if (babs(y - x) <= B1) break; x = y; } while (y * y > s) y -= B1; while ((y + B1) * (y + B1) <= s) y += B1; return y; }

  /* ---------- values: { t: [ {c: rational, r: square-free radicand, p: 0|1 power of pi} ] } or { f: number } ---------- */
  function tf(t) { return Number(t.c.n) / Number(t.c.d) * (t.r === B1 ? 1 : Math.sqrt(Number(t.r))) * (t.p ? Math.PI : 1); }
  function num(v) { if (!v.t) return v.f; var s = 0; for (var i = 0; i < v.t.length; i++) s += tf(v.t[i]); return s; }
  function EX(terms) {
    var m = {}, out = [], i, t, k;
    for (i = 0; i < terms.length; i++) {
      t = terms[i]; if (t.c.n === B0) continue;
      k = t.r + "|" + t.p;
      if (m[k]) m[k].c = qadd(m[k].c, t.c); else { m[k] = { c: t.c, r: t.r, p: t.p }; out.push(m[k]); }
    }
    out = out.filter(function (t) { return t.c.n !== B0; });
    var v = { t: out }, x = num(v);
    if (!isFinite(x) || Math.abs(x) >= 1e100) throw MATH;
    var big = out.length > 4 || out.some(function (t) { return blen(t.c.n) > 45 || blen(t.c.d) > 45 || blen(t.r) > 12; });
    return big ? FL(x) : v;
  }
  function rat(q) { return { t: q.n === B0 ? [] : [{ c: q, r: B1, p: 0 }] }; }
  function int(n) { return rat(Q(B(n))); }
  /* A decimal result is kept to 15 figures, like the calculator; a short one (0.5, 24.525) is exact again. */
  function FL(x) {
    if (x !== x || !isFinite(x) || Math.abs(x) >= 1e100) throw MATH;
    if (Math.abs(x) < 1e-99) return ZERO;
    var m = Math.abs(x).toExponential(14).split("e"), dg = m[0].replace(".", "").replace(/0+$/, ""), e = +m[1];
    if (dg.length <= 10 && e > -12 && e < 16) {
      var sh = e - (dg.length - 1), q = sh >= 0 ? Q(B(dg) * p10(sh)) : Q(B(dg), p10(-sh));
      return rat(x < 0 ? qneg(q) : q);
    }
    return { f: Number(x.toPrecision(15)) };
  }
  var ZERO = { t: [] }, ONE = int(1), PI = { t: [{ c: Q(B1), r: B1, p: 1 }] };
  function asRat(v) { if (!v.t) return null; if (!v.t.length) return Q(B0); if (v.t.length === 1 && v.t[0].r === B1 && v.t[0].p === 0) return v.t[0].c; return null; }
  function toInt(v) { var q = asRat(v); return q && q.d === B1 ? q.n : null; }
  function isZero(v) { return v.t ? !v.t.length : v.f === 0; }

  function neg(a) { return a.t ? { t: a.t.map(function (t) { return { c: qneg(t.c), r: t.r, p: t.p }; }) } : { f: -a.f }; }
  function add(a, b) { return a.t && b.t ? EX(a.t.concat(b.t)) : FL(num(a) + num(b)); }
  function sub(a, b) { return add(a, neg(b)); }
  function mul(a, b) {
    if (!(a.t && b.t)) return FL(num(a) * num(b));
    var out = [], i, j, x, y, g;
    for (i = 0; i < a.t.length; i++) for (j = 0; j < b.t.length; j++) {
      x = a.t[i]; y = b.t[j];
      if (x.p + y.p > 1) return FL(num(a) * num(b));
      g = bgcd(x.r, y.r);
      out.push({ c: qmul(qmul(x.c, y.c), Q(g)), r: (x.r / g) * (y.r / g), p: x.p + y.p });
    }
    return EX(out);
  }
  function div(a, b) {
    if (isZero(b)) throw MATH;
    if (a.t && b.t) {
      if (b.t.length === 1) {
        var t = b.t[0], top = a;
        if (t.p === 1) {
          if (!a.t.every(function (u) { return u.p === 1; })) return FL(num(a) / num(b));
          top = { t: a.t.map(function (u) { return { c: u.c, r: u.r, p: 0 }; }) };
        }
        return mul(top, { t: [{ c: qdiv(Q(B1), qmul(t.c, Q(t.r))), r: t.r, p: 0 }] });
      }
      if (b.t.length === 2 && b.t[0].p === 0 && b.t[1].p === 0) {
        var u = b.t[0], w = b.t[1], den = qadd(qmul(qmul(u.c, u.c), Q(u.r)), qneg(qmul(qmul(w.c, w.c), Q(w.r))));
        if (den.n !== B0) return mul(mul(a, { t: [u, { c: qneg(w.c), r: w.r, p: 0 }] }), rat(qdiv(Q(B1), den)));
      }
    }
    return FL(num(a) / num(b));
  }
  function sqrtV(a) {
    var q = asRat(a);
    if (q) {
      if (q.n < B0) throw MATH;
      if (q.n === B0) return ZERO;
      var s = q.n * q.d;
      if (s <= B(1e10)) {
        var x = Number(s), out = 1;
        for (var i = 2; i * i <= x; i++) while (x % (i * i) === 0) { x /= i * i; out *= i; }
        return EX([{ c: Q(B(out), q.d), r: B(x), p: 0 }]);
      }
      var r = bsqrt(s);
      if (r * r === s) return rat(Q(r, q.d));
    }
    var y = num(a); if (y < 0) throw MATH;
    return FL(Math.sqrt(y));
  }
  function powV(a, b) {
    var e = toInt(b);
    if (e !== null && babs(e) <= B(1000)) {
      var k = Number(e);
      if (k === 0) { if (isZero(a)) throw MATH; return ONE; }
      var r = ONE, base = a, m = Math.abs(k);
      if (k < 0) { if (isZero(a)) throw MATH; if (Math.abs(Math.log10(Math.abs(num(a))) * m) >= 100) return powF(a, b); }
      while (m) { if (m & 1) r = mul(r, base); m >>= 1; if (m) base = mul(base, base); }
      return k < 0 ? div(ONE, r) : r;
    }
    var qb = asRat(b);
    if (qb && qb.n === B1 && qb.d === B2) return sqrtV(a);
    return powF(a, b);
  }
  function powF(a, b) {
    var qb = asRat(b), x = num(a), y = num(b);
    if (x < 0) {
      if (qb && qb.d % B2 === B1) return FL((qb.n % B2 === B0 ? 1 : -1) * Math.pow(-x, y));
      throw MATH;
    }
    if (x === 0) { if (y <= 0) throw MATH; return ZERO; }
    return FL(Math.pow(x, y));
  }
  function rootV(n, a) {
    var k = num(n), x = num(a), ni = toInt(n);
    if (k === 0) throw MATH;
    if (ni === B2) return sqrtV(a);
    if (x < 0) { if (ni !== null && babs(ni) % B2 === B1) return FL(-(k === 3 ? Math.cbrt(-x) : Math.pow(-x, 1 / k))); throw MATH; }
    if (x === 0) { if (k < 0) throw MATH; return ZERO; }
    return FL(k === 3 ? Math.cbrt(x) : Math.pow(x, 1 / k));
  }
  function fact(v) {
    var n = toInt(v); if (n === null || n < B0 || n > B(69)) throw MATH;
    var r = B1; for (var i = B2; i <= n; i += B1) r *= i;
    return EX([{ c: Q(r), r: B1, p: 0 }]);
  }
  function perm(kind, a, b) {
    var n = toInt(a), r = toInt(b);
    if (n === null || r === null || r < B0 || n < r || blen(n) > 10) throw MATH;
    if (kind === "nCr" && n - r < r) r = n - r;
    if (r > B(300)) throw MATH;
    var out = B1, i;
    if (kind === "nPr") for (i = B0; i < r; i += B1) out *= n - i;
    else for (i = B1; i <= r; i += B1) out = out * (n - r + i) / i;
    return EX([{ c: Q(out), r: B1, p: 0 }]);
  }

  /* ---------- trigonometry: exact at multiples of 15 degrees ---------- */
  function surd(n, d, r) { return { c: Q(B(n), B(d)), r: B(r), p: 0 }; }
  var S15 = [ZERO, { t: [surd(1, 4, 6), surd(-1, 4, 2)] }, rat(Q(B1, B2)), { t: [surd(1, 2, 2)] }, { t: [surd(1, 2, 3)] }, { t: [surd(1, 4, 6), surd(1, 4, 2)] }, ONE];
  function sinK(k) { k = ((k % 24) + 24) % 24; if (k > 12) return neg(sinK(k - 12)); if (k > 6) return sinK(12 - k); return S15[k]; }
  function angK(v, ang) {
    var q;
    if (ang === "R") {
      if (!v.t) return null; if (!v.t.length) return 0;
      if (v.t.length !== 1 || v.t[0].p !== 1 || v.t[0].r !== B1) return null;
      q = qmul(v.t[0].c, Q(B(12)));
    } else {
      q = asRat(v); if (!q) return null;
      q = ang === "D" ? qdiv(q, Q(B(15))) : qmul(q, Q(B(3), B(50)));
    }
    return q.d === B1 && blen(q.n) <= 12 ? Number(q.n) : null;
  }
  function trig(name, v, ang) {
    var k = angK(v, ang);
    if (k !== null) {
      var s = sinK(k), c = sinK(k + 6);
      if (name === "sin") return s; if (name === "cos") return c;
      if (isZero(c)) throw MATH; return div(s, c);
    }
    var x = num(v) * (ang === "D" ? Math.PI / 180 : ang === "G" ? Math.PI / 200 : 1);
    if (Math.abs(x) >= 1e10) throw MATH;
    return FL(name === "sin" ? Math.sin(x) : name === "cos" ? Math.cos(x) : Math.tan(x));
  }
  function atrig(name, v, ang) {
    var x = num(v);
    if (name !== "tan" && Math.abs(x) > 1) throw MATH;
    var r = name === "sin" ? Math.asin(x) : name === "cos" ? Math.acos(x) : Math.atan(x);
    if (ang === "R") {
      var k = r / (Math.PI / 12);
      if (v.t && Math.abs(k - Math.round(k)) < 1e-9) return EX([{ c: Q(B(Math.round(k)), B(12)), r: B1, p: 1 }]);
      return FL(r);
    }
    return FL(r * (ang === "D" ? 180 : 200) / Math.PI);
  }
  function logV(v) { var x = num(v); if (x <= 0) throw MATH; return FL(Math.log10(x)); }
  function lnV(v) { var x = num(v); if (x <= 0) throw MATH; return FL(Math.log(x)); }
  function logab(b, a) { var x = num(a), y = num(b); if (x <= 0 || y <= 0 || y === 1) throw MATH; return FL(Math.log(x) / Math.log(y)); }
  function absV(v) { return num(v) < 0 ? neg(v) : v; }

  /* ---------- parser ----------
     A row is a list of tokens: strings ("7", "+", "sin(", "neg", "EXP", ...) or templates { t, s:[rows] }. */
  var VARS = ["A", "B", "C", "D", "E", "F", "x", "y", "M"];
  var FUN = {
    "sin(": function (a, env) { one(a); return trig("sin", a[0], env.ang); },
    "cos(": function (a, env) { one(a); return trig("cos", a[0], env.ang); },
    "tan(": function (a, env) { one(a); return trig("tan", a[0], env.ang); },
    "sin⁻¹(": function (a, env) { one(a); return atrig("sin", a[0], env.ang); },
    "cos⁻¹(": function (a, env) { one(a); return atrig("cos", a[0], env.ang); },
    "tan⁻¹(": function (a, env) { one(a); return atrig("tan", a[0], env.ang); },
    "log(": function (a) { if (a.length === 2) return logab(a[0], a[1]); one(a); return logV(a[0]); },
    "ln(": function (a) { one(a); return lnV(a[0]); },
    "Abs(": function (a) { one(a); return absV(a[0]); },
    "Rnd(": function (a, env) { one(a); return roundTo(a[0], env.fmt); },
    "RanInt(": function (a) {
      if (a.length !== 2) throw SYN;
      var lo = toInt(a[0]), hi = toInt(a[1]); if (lo === null || hi === null || hi < lo || blen(lo) > 10 || blen(hi) > 10) throw MATH;
      return rat(Q(lo + B(Math.floor(Math.random() * (Number(hi - lo) + 1)))));
    }
  };
  function one(a) { if (a.length !== 1) throw SYN; }
  function isDigit(t) { return typeof t === "string" && t.length === 1 && t >= "0" && t <= "9"; }
  function starts(t) {
    if (t === undefined) return false;
    if (typeof t === "object") return t.t !== "pow";
    return isDigit(t) || t === "." || t === "(" || !!FUN[t] || t === "π" || t === "e" || t === "Ans" || t === "Ran#" || VARS.indexOf(t) >= 0;
  }
  function Parser(row, env) { this.r = row; this.i = 0; this.env = env; }
  Parser.prototype = {
    peek: function () { return this.r[this.i]; },
    all: function () { if (!this.r.length) throw SYN; var v = this.expr(); if (this.i < this.r.length) throw SYN; return v; },
    expr: function () {
      var v = this.term(), t;
      for (;;) { t = this.peek(); if (t === "+") { this.i++; v = add(v, this.term()); } else if (t === "−") { this.i++; v = sub(v, this.term()); } else return v; }
    },
    term: function () {
      var v = this.perm(), t;
      for (;;) { t = this.peek(); if (t === "×") { this.i++; v = mul(v, this.perm()); } else if (t === "÷") { this.i++; v = div(v, this.perm()); } else return v; }
    },
    perm: function () {
      var v = this.imp(), t;
      for (;;) { t = this.peek(); if (t === "nPr" || t === "nCr") { this.i++; v = perm(t, v, this.imp()); } else return v; }
    },
    /* 2π, 3sin(30), 2√3: a missing × binds tighter than × and ÷, so 1 ÷ 2π is 1 ÷ (2π) */
    imp: function () { var v = this.unary(); while (starts(this.peek())) v = mul(v, this.postfix()); return v; },
    unary: function () {
      var t = this.peek();
      if (t === "neg" || t === "−") { this.i++; return neg(this.unary()); }
      if (t === "+") { this.i++; return this.unary(); }
      return this.postfix();
    },
    postfix: function () {
      var v = this.primary(), t;
      for (;;) {
        t = this.peek();
        if (t === "²") { this.i++; v = mul(v, v); }
        else if (t === "³") { this.i++; v = mul(v, mul(v, v)); }
        else if (t === "⁻¹") { this.i++; v = div(ONE, v); }
        else if (t === "!") { this.i++; v = fact(v); }
        else if (t === "%") { this.i++; v = div(v, int(100)); }
        else if (t && t.t === "pow") { this.i++; v = powV(v, ev(t.s[0], this.env)); }
        else if (t === "EXP") { this.i++; v = mul(v, this.ten()); }
        else return v;
      }
    },
    ten: function () {
      var sgn = 1, s = "", t = this.peek();
      while (t === "neg" || t === "−" || t === "+") { if (t !== "+") sgn = -sgn; this.i++; t = this.peek(); }
      while (isDigit(this.peek())) s += this.r[this.i++];
      if (!s || s.length > 3) throw s ? MATH : SYN;
      var k = sgn * +s; if (Math.abs(k) >= 100) throw MATH;
      return rat(k >= 0 ? Q(p10(k)) : Q(B1, p10(-k)));
    },
    literal: function () {
      var s = "";
      while (isDigit(this.peek()) || this.peek() === ".") s += this.r[this.i++];
      if (!/^\d*\.?\d*$/.test(s) || !/\d/.test(s)) throw SYN;
      var p = s.split("."), f = p[1] || "";
      return rat(Q(B((p[0] || "0") + f), p10(f.length)));
    },
    number: function () {
      var v = this.literal();
      if (this.peek() === "°") {          /* 2°30°15° = 2 h 30 min 15 s */
        var part = [v];
        this.i++;
        while (part.length < 3 && (isDigit(this.peek()) || this.peek() === ".")) { part.push(this.literal()); if (this.peek() !== "°") throw SYN; this.i++; }
        v = part[0];
        if (part[1]) v = add(v, div(part[1], int(60)));
        if (part[2]) v = add(v, div(part[2], int(3600)));
      }
      return v;
    },
    close: function () { if (this.peek() === ")") this.i++; else if (this.i < this.r.length) throw SYN; },
    primary: function () {
      var t = this.peek(), env = this.env, v, a;
      if (t === undefined) throw SYN;
      if (isDigit(t) || t === ".") return this.number();
      this.i++;
      if (typeof t === "object") {
        switch (t.t) {
          case "frac": return div(ev(t.s[0], env), ev(t.s[1], env));
          case "mfrac": v = ev(t.s[0], env); a = div(ev(t.s[1], env), ev(t.s[2], env)); return num(v) < 0 ? sub(v, a) : add(v, a);
          case "sqrt": return sqrtV(ev(t.s[0], env));
          case "cbrt": return rootV(int(3), ev(t.s[0], env));
          case "root": return rootV(ev(t.s[0], env), ev(t.s[1], env));
          case "logab": return logab(ev(t.s[0], env), ev(t.s[1], env));
          case "abs": return absV(ev(t.s[0], env));
          case "int": return integrate(t.s[0], ev(t.s[1], env), ev(t.s[2], env), env);
          case "ddx": return derivative(t.s[0], ev(t.s[1], env), env);
        }
        throw SYN;
      }
      if (t === "(") { v = this.expr(); this.close(); return v; }
      if (FUN[t]) { a = [this.expr()]; while (this.peek() === ",") { this.i++; a.push(this.expr()); } this.close(); return FUN[t](a, env); }
      if (t === "π") return PI;
      if (t === "e") return { f: Math.E };
      if (t === "Ans") return env.ans;
      if (t === "Ran#") return rat(Q(B(Math.floor(Math.random() * 1000)), B(1000)));
      if (VARS.indexOf(t) >= 0) return env.vars[t] || ZERO;
      throw SYN;
    }
  };
  function ev(row, env) { return new Parser(row, env).all(); }

  /* ---------- the ∫ and d/dx keys: worked out with numbers, the variable is always x ---------- */
  function fOfX(row, env) {
    var vs = {}, e2 = { ans: env.ans, vars: vs, ang: env.ang, fmt: env.fmt };
    VARS.forEach(function (k) { vs[k] = env.vars[k]; });
    return function (x) { vs.x = FL(x); var y = num(ev(row, e2)); if (!isFinite(y)) throw MATH; return y; };
  }
  function tidy(x, tol) {                    /* 0.33333333333 is 1/3: a whole number or simple fraction when the decimal is that close */
    var c = rationals(x), i;
    for (i = 0; i < c.length; i++) if (c[i][1] <= 1000 && Math.abs(x - c[i][0] / c[i][1]) <= tol * Math.max(1, Math.abs(x))) return div(int(c[i][0]), int(c[i][1]));
    return FL(x);
  }
  var XGK = [0.991455371120812639, 0.949107912342758525, 0.864864423359769073, 0.741531185599394440, 0.586087235467691130, 0.405845151377397167, 0.207784955007898468],
    WGK = [0.022935322010529225, 0.063092092629978553, 0.104790010322250184, 0.140653259715525919, 0.169004726639267903, 0.190350578064785410, 0.204432940075298892, 0.209482141084727828],
    WG = [0.129484966168869693, 0.279705391489276668, 0.381830050505118945, 0.417959183673469388];
  function integrate(row, av, bv, env) {      /* Gauss-Kronrod 7/15 points, halving each stretch until the two estimates agree */
    var f = fOfX(row, env), a = num(av), b = num(bv), n = 0, first, tol;
    if (!isFinite(a) || !isFinite(b)) throw MATH;
    if (a === b) { f(a); return ZERO; }
    function gk(a, b) {
      var c = (a + b) / 2, h = (b - a) / 2, fc = f(c), k = WGK[7] * fc, g = WG[3] * fc, i, s;
      for (i = 0; i < 7; i++) { s = f(c - h * XGK[i]) + f(c + h * XGK[i]); k += WGK[i] * s; if (i % 2) g += WG[(i - 1) / 2] * s; }
      n += 15; return [k * h, Math.abs((k - g) * h)];
    }
    function part(a, b, r, tol, depth) {
      if (r[1] <= tol || depth > 40 || n > 30000) return r[0];
      var m = (a + b) / 2, r1 = gk(a, m), r2 = gk(m, b);
      return part(a, m, r1, tol / 2, depth + 1) + part(m, b, r2, tol / 2, depth + 1);
    }
    first = gk(a, b); tol = 1e-13 * Math.max(Math.abs(first[0]), 1e-6);
    return tidy(part(a, b, first, tol, 0), 1e-11);
  }
  function derivative(row, av, env) {         /* Ridders' method: slopes from closer and closer pairs of points, carried on to a gap of zero */
    var f = fOfX(row, env), x = num(av), h = Math.max(Math.abs(x), 1) * 0.02, T = [], best = NaN, err = Infinity, i, j, fac, e;
    if (!isFinite(x)) throw MATH;
    f(x);
    for (i = 0; i < 10; i++) {
      T[i] = [(f(x + h) - f(x - h)) / (2 * h)];
      for (j = 1, fac = 1.96; j <= i; j++, fac *= 1.96) {
        T[i][j] = (T[i][j - 1] * fac - T[i - 1][j - 1]) / (fac - 1);
        e = Math.max(Math.abs(T[i][j] - T[i][j - 1]), Math.abs(T[i][j] - T[i - 1][j - 1]));
        if (e <= err) { err = e; best = T[i][j]; }
      }
      if (i === 0) best = T[0][0];
      if (i && Math.abs(T[i][i] - T[i - 1][i - 1]) >= 2 * err) break;
      h /= 1.4;
    }
    if (!isFinite(best)) throw MATH;
    return tidy(best, 1e-9);
  }

  /* ---------- decimal output ---------- */
  function sciDigits(v) {                 /* 15 figures and the power of ten; null for zero */
    var q = asRat(v);
    if (q) {
      if (q.n === B0) return null;
      var n = babs(q.n), e = blen(n) - blen(q.d), t, L;
      for (var k = 0; k < 4; k++) {
        t = 14 - e >= 0 ? n * p10(14 - e) / q.d : n / (q.d * p10(e - 14));
        L = t.toString().length; if (L === 15) break; e += L - 15;
      }
      return { neg: q.n < B0, d: t.toString(), e: e };
    }
    var x = num(v); if (x === 0) return null;
    var m = Math.abs(x).toExponential(14).split("e");
    return { neg: x < 0, d: m[0].replace(".", ""), e: +m[1] };
  }
  function roundD(sd, k) {                /* keep k figures, half up; null when it rounds to nothing */
    if (k <= 0) return k === 0 && sd.d.charAt(0) >= "5" ? { d: "1", e: sd.e + 1 } : null;
    if (k >= sd.d.length) return { d: sd.d, e: sd.e };
    var a = sd.d.slice(0, k).split(""), up = sd.d.charAt(k) >= "5", i = k - 1;
    while (up && i >= 0) { if (a[i] === "9") { a[i] = "0"; i--; } else { a[i] = String(+a[i] + 1); up = false; } }
    if (up) { a.unshift("1"); a.pop(); return { d: a.join(""), e: sd.e + 1 }; }
    return { d: a.join(""), e: sd.e };
  }
  function zeros(n) { var s = ""; while (n-- > 0) s += "0"; return s; }
  function place(d, e) {
    if (e >= d.length - 1) return d + zeros(e - (d.length - 1));
    if (e >= 0) return d.slice(0, e + 1) + "." + d.slice(e + 1);
    return "0." + zeros(-e - 1) + d;
  }
  function strip(s) { return s.indexOf(".") < 0 ? s : s.replace(/0+$/, "").replace(/\.$/, ""); }
  function pad(s, n) { if (n <= 0) return s; var p = s.split("."); return p[0] + "." + (p[1] || "") + zeros(n - (p[1] || "").length); }
  /* fmt: { k: "norm" | "fix" | "sci", n }  ->  { neg, m: mantissa text, x: power of ten or null } */
  function fmtDec(v, fmt) {
    var sd = sciDigits(v), r, k;
    if (fmt.k === "sci") {
      k = fmt.n || 10;
      if (!sd) return { neg: false, m: pad("0", k - 1), x: 0 };
      r = roundD(sd, k);
      return { neg: sd.neg, m: k > 1 ? r.d.charAt(0) + "." + r.d.slice(1) : r.d, x: r.e };
    }
    if (fmt.k === "fix") {
      if (!sd) return { neg: false, m: pad("0", fmt.n), x: null };
      if (sd.e >= 10) { r = roundD(sd, Math.min(10, fmt.n + 1)); return { neg: sd.neg, m: r.d.length > 1 ? r.d.charAt(0) + "." + r.d.slice(1) : r.d, x: r.e }; }
      r = roundD(sd, Math.min(10, sd.e + 1 + fmt.n));
      if (!r) return { neg: false, m: pad("0", fmt.n), x: null };
      return { neg: sd.neg, m: pad(place(r.d, r.e), Math.min(fmt.n, Math.max(0, 10 - Math.max(1, r.e + 1)))), x: null };
    }
    if (!sd) return { neg: false, m: "0", x: null };
    r = roundD(sd, 10);
    if (r.e < (fmt.n === 2 ? -9 : -2) || r.e >= 10) return { neg: sd.neg, m: strip(r.d.charAt(0) + "." + r.d.slice(1)), x: r.e };
    return { neg: sd.neg, m: strip(place(r.d, r.e)), x: null };
  }
  function fmtEng(v, step) {
    var sd = sciDigits(v); if (!sd) return { neg: false, m: "0", x: 0 };
    var r = roundD(sd, 10), E = 3 * Math.floor(r.e / 3) - 3 * step;
    return { neg: sd.neg, m: strip(place(r.d, r.e - E)), x: E };
  }
  function roundTo(v, fmt) {
    var f = fmtDec(v, fmt), s = f.m.replace(".", ""), dp = (f.m.split(".")[1] || "").length, k = (f.x || 0) - dp;
    var q = k >= 0 ? Q(B(s) * p10(k)) : Q(B(s), p10(-k));
    return rat(f.neg ? qneg(q) : q);
  }
  function sexa(v) {
    var x = Math.abs(num(v)), d = Math.floor(x + 1e-12), mf = (x - d) * 60, m = Math.floor(mf + 1e-9), s = Math.round((mf - m) * 6000) / 100;
    if (s >= 60) { s -= 60; m++; } if (m >= 60) { m -= 60; d++; }
    return { neg: num(v) < 0, d: d, m: m, s: s };
  }
  function factors(v) {                    /* 3598 -> [[2,1],[7,1],[257,1]], for whole numbers up to ten figures */
    var n = toInt(v); if (n === null || n < B2 || blen(n) > 10) return null;
    var x = Number(n), out = [], k;
    for (var i = 2; i * i <= x; i += i === 2 ? 1 : 2) { k = 0; while (x % i === 0) { x /= i; k++; } if (k) out.push([i, k]); }
    if (x > 1) out.push([x, 1]);
    return out;
  }

  /* ---------- exact output: what the textbook display can show ---------- */
  function lcm(a, b) { return a / bgcd(a, b) * b; }
  /* -> { kind: "int" | "frac" | "pi" | "surd", ... } or null when only a decimal will do */
  function exact(v) {
    var q = asRat(v);
    if (q) {
      if (q.d === B1) return blen(q.n) > 10 ? null : { kind: "int", n: q.n };
      return blen(q.n) + blen(q.d) + 1 > 10 ? null : { kind: "frac", n: q.n, d: q.d };
    }
    if (!v.t) return null;
    if (v.t.length === 1 && v.t[0].p === 1 && v.t[0].r === B1) {
      var c = v.t[0].c;
      return blen(c.n) + blen(c.d) > 8 ? null : { kind: "pi", n: c.n, d: c.d };
    }
    if (v.t.length <= 2 && v.t.every(function (t) { return t.p === 0; })) {
      var D = B1, parts;
      v.t.forEach(function (t) { D = lcm(D, t.c.d); });
      if (D >= B(100)) return null;
      parts = v.t.map(function (t) { return { a: t.c.n * (D / t.c.d), r: t.r }; });
      if (parts.some(function (p) { return babs(p.a) >= B(100) || p.r >= B(1000); })) return null;
      parts.sort(function (x, y) { return x.r === B1 ? -1 : y.r === B1 ? 1 : (y.r > x.r ? 1 : -1); });
      return { kind: "surd", d: D, parts: parts };
    }
    return null;
  }

  /* ---------- Equation/Func mode: simultaneous equations and polynomials ---------- */
  function small(v, scale) { return v.t ? !v.t.length : Math.abs(v.f) <= 1e-11 * scale; }
  /* A: n rows of n values, b: n values  ->  { sol: [values] } | { none: true } | { inf: true } */
  function solveLinear(A, b) {
    var n = b.length, M = A.map(function (r, i) { return r.concat([b[i]]); }), scale = 1, row = 0, i, j, c;
    M.forEach(function (r) { r.forEach(function (v) { scale = Math.max(scale, Math.abs(num(v))); }); });
    for (c = 0; c < n && row < n; c++) {
      var p = -1, best = 0;
      for (i = row; i < n; i++) if (!small(M[i][c], scale) && Math.abs(num(M[i][c])) > best) { best = Math.abs(num(M[i][c])); p = i; }
      if (p < 0) continue;
      var t = M[p]; M[p] = M[row]; M[row] = t;
      var pv = M[row][c];
      for (j = c; j <= n; j++) M[row][j] = div(M[row][j], pv);
      for (i = 0; i < n; i++) if (i !== row && !small(M[i][c], scale)) { var f = M[i][c]; for (j = c; j <= n; j++) M[i][j] = sub(M[i][j], mul(f, M[row][j])); }
      row++;
    }
    if (row === n) return { sol: M.map(function (r) { return r[n]; }) };
    for (i = row; i < n; i++) if (!small(M[i][n], scale)) return { none: true };
    return { inf: true };
  }
  /* roots are { re: value, im: value or null } */
  function quadRoots(a, b, c) {
    var D = sub(mul(b, b), mul(int(4), mul(a, c))), d = num(D), a2 = mul(int(2), a), nb = neg(b), s;
    if (isZero(D) || d === 0) return [{ re: div(nb, a2), im: null }];
    if (d > 0) { s = sqrtV(D); return [{ re: div(add(nb, s), a2), im: null }, { re: div(sub(nb, s), a2), im: null }]; }
    s = div(sqrtV(neg(D)), a2);
    return [{ re: div(nb, a2), im: s }, { re: div(nb, a2), im: neg(s) }];
  }
  /* every root of c[0]x^n + ... + c[n] (plain numbers) as [re, im] pairs: Durand-Kerner */
  function numRoots(c) {
    var n = c.length - 1, a = c.map(function (x) { return x / c[0]; }), z = [], i, k, it, t;
    var R = 1 + Math.max.apply(null, a.slice(1).map(Math.abs));
    for (i = 0; i < n; i++) z.push([R * 0.6 * Math.cos(2 * Math.PI * i / n + 0.4), R * 0.6 * Math.sin(2 * Math.PI * i / n + 0.4)]);
    function P(x) { var re = 1, im = 0, u; for (var j = 1; j <= n; j++) { u = re * x[0] - im * x[1] + a[j]; im = re * x[1] + im * x[0]; re = u; } return [re, im]; }
    for (it = 0; it < 600; it++) {
      var step = 0;
      for (i = 0; i < n; i++) {
        var p = P(z[i]), dr = 1, di = 0;
        for (k = 0; k < n; k++) if (k !== i) { var xr = z[i][0] - z[k][0], xi = z[i][1] - z[k][1]; t = dr * xr - di * xi; di = dr * xi + di * xr; dr = t; }
        var den = dr * dr + di * di; if (den === 0) { z[i][0] += 1e-7 * R; step = 1; continue; }
        var qr = (p[0] * dr + p[1] * di) / den, qi = (p[1] * dr - p[0] * di) / den;
        z[i][0] -= qr; z[i][1] -= qi; step = Math.max(step, Math.abs(qr) + Math.abs(qi));
      }
      if (step < 1e-16 * R) break;
    }
    return z;
  }
  function hornerZero(c, p, q) {             /* is p/q a root of the whole-number polynomial c ? */
    var acc = B0, qk = B1;
    for (var i = 0; i < c.length; i++) { acc = acc * p + c[i] * qk; qk *= q; }
    return acc === B0;
  }
  function deflate(c, r) {                   /* divide by (x - r), back to whole numbers */
    var b = [Q(c[0])], L = B1, i;
    for (i = 1; i < c.length - 1; i++) b.push(qadd(Q(c[i]), qmul(r, b[i - 1])));
    b.forEach(function (q) { L = lcm(L, q.d); });
    return b.map(function (q) { return q.n * (L / q.d); });
  }
  function fromNum(z, out) {                 /* numeric roots -> root objects; a conjugate pair is written once and mirrored */
    z.forEach(function (w) {
      var big = Math.max(1, Math.abs(w[0]), Math.abs(w[1]));
      if (Math.abs(w[1]) <= 1e-6 * big) out.push({ re: FL(w[0]), im: null });
      else if (w[1] > 0) { out.push({ re: FL(w[0]), im: FL(w[1]) }); out.push({ re: FL(w[0]), im: FL(-w[1]) }); }
    });
  }
  /* cv: the coefficients as values, highest power first, degree 2 to 4. Exact where the roots are rational or come from a quadratic. */
  function polyRoots(cv) {
    if (isZero(cv[0])) throw MATH;
    if (cv.length === 3) return quadRoots(cv[0], cv[1], cv[2]);
    var qs = cv.map(asRat), roots = [], i;
    if (qs.every(Boolean)) {
      var L = B1; qs.forEach(function (q) { L = lcm(L, q.d); });
      var c = qs.map(function (q) { return q.n * (L / q.d); });
      for (;;) {
        var deg = c.length - 1, hit = null;
        if (deg <= 2) break;
        if (c[deg] === B0) hit = Q(B0);
        else if (blen(c[0]) <= 12 && c.every(function (x) { return blen(x) <= 15; })) {
          var z = numRoots(c.map(Number)), a0 = Number(babs(c[0])), lim = Math.min(a0, 20000);
          search: for (i = 0; i < z.length; i++) {
            if (Math.abs(z[i][1]) > 1e-4 * Math.max(1, Math.abs(z[i][0]))) continue;
            for (var q = 1; q <= lim; q++) {
              if (a0 % q) continue;
              var pr = z[i][0] * q, p = Math.round(pr);
              if (Math.abs(pr - p) > 1e-3 || !hornerZero(c, B(p), B(q))) continue;
              hit = Q(B(p), B(q)); break search;
            }
          }
        }
        if (!hit) break;
        roots.push({ re: rat(hit), im: null });
        c = deflate(c, hit);
      }
      if (c.length === 3) roots = roots.concat(quadRoots(rat(Q(c[0])), rat(Q(c[1])), rat(Q(c[2]))));
      else if (c.length === 2) roots.push({ re: rat(Q(-c[1], c[0])), im: null });
      else if (c.length > 3) fromNum(numRoots(c.map(Number)), roots);
    } else fromNum(numRoots(cv.map(num)), roots);
    var real = roots.filter(function (r) { return !r.im; }).sort(function (x, y) { return num(y.re) - num(x.re); }), out = [];
    real.forEach(function (r) {                /* a repeated root is shown once */
      var last = out[out.length - 1], x = num(r.re);
      if (last && Math.abs(num(last.re) - x) <= 1e-6 * Math.max(1, Math.abs(x))) { if (!last.re.t && r.re.t) out[out.length - 1] = r; return; }
      out.push(r);
    });
    return out.concat(roots.filter(function (r) { return r.im; }));
  }
  /* turning points of y = polynomial, for degree 2 and 3  ->  [{ kind: "min" | "max", x, y }] */
  function polyExtrema(cv) {
    var n = cv.length - 1, a = cv[0];
    function at(x) { var y = cv[0]; for (var i = 1; i <= n; i++) y = add(mul(y, x), cv[i]); return y; }
    if (n === 2) { var x = div(neg(cv[1]), mul(int(2), a)); return [{ kind: num(a) > 0 ? "min" : "max", x: x, y: at(x) }]; }
    if (n === 3) {
      var r = quadRoots(mul(int(3), a), mul(int(2), cv[1]), cv[2]);
      if (r.length === 2 && !r[0].im) {
        var up = num(r[0].re) < num(r[1].re), lo = up ? r[0].re : r[1].re, hi = up ? r[1].re : r[0].re;
        var mx = num(a) > 0 ? lo : hi, mn = num(a) > 0 ? hi : lo;
        return [{ kind: "max", x: mx, y: at(mx) }, { kind: "min", x: mn, y: at(mn) }];
      }
    }
    return [];
  }

  /* ---------- SOLVE: a number x near x0 where the left side equals the right side ----------
     f(x) gives { d: left − right, s: |left| + |right| } or throws a Math error where the equation has no value.
     Newton's method with a slope measured from two nearby points, each step halved until it gets closer; if the start fails,
     other starts around it; last, a search outwards for a change of sign and halving the gap. null: no solution found. */
  function solveNum(f, x0) {
    var sc = 0;
    function F(x) {
      var y; if (!isFinite(x)) return NaN;
      try { y = f(x); } catch (e) { if (!e || !e.err) throw e; return NaN; }
      if (!isFinite(y.d)) return NaN; sc = y.s; return y.d;
    }
    function good(x, fx, ref) { return fx === 0 || Math.abs(fx) <= 1e-9 * Math.max(sc, ref); }
    function newton(x) {
      var fx = F(x), ref = sc, tol0 = 1e-15 * (1 + Math.abs(x)), i, k, h, fa, fb, d, step, nx, fn;
      if (isNaN(fx)) return null;
      for (i = 0; i < 120; i++) {
        if (fx === 0) return x;
        h = Math.max(Math.abs(x), 1e-3) * 1e-6; fa = F(x + h); fb = F(x - h);
        d = !isNaN(fa) && !isNaN(fb) ? (fa - fb) / (2 * h) : !isNaN(fa) ? (fa - fx) / h : !isNaN(fb) ? (fx - fb) / h : NaN;
        if (!d || !isFinite(d)) return null;
        step = fx / d;
        for (k = 0; k < 40; k++) { nx = x - step; fn = F(nx); if (!isNaN(fn) && Math.abs(fn) <= Math.abs(fx)) break; step /= 2; }
        if (k === 40) return null;
        if (fn === 0 || Math.abs(nx - x) <= 1e-13 * Math.abs(nx) + tol0) {
          for (k = 0; k < 4 && fn !== 0; k++) {          /* a few more steps while they still get closer */
            h = Math.max(Math.abs(nx), 1e-3) * 1e-6; fa = F(nx + h); fb = F(nx - h); d = (fa - fb) / (2 * h);
            if (!d || !isFinite(d)) break; x = nx - fn / d; fx = F(x); if (isNaN(fx) || Math.abs(fx) >= Math.abs(fn)) break; nx = x; fn = fx;
          }
          F(nx); return good(nx, fn, ref) ? nx : null;
        }
        x = nx; fx = fn;
      }
      return null;
    }
    var r = newton(x0), i, k;
    var near = [1, -1, 0.5, -0.5, 3, -3, 10, -10, 0.1, -0.1, 100, -100, 0.01, -0.01, 1e3, -1e3, 1e4, -1e4, 1e6, -1e6];
    for (i = 0; r === null && i < near.length; i++) r = newton(x0 + near[i]);
    if (r !== null) return r;
    var pts = [x0], a, b, fa, fb, m, fm, ref;                /* a change of sign somewhere around the start */
    for (k = 1; k <= 70; k++) { m = (Math.pow(1.4, k) - 1) * 0.05 * Math.max(1, Math.abs(x0)); pts.push(x0 + m); pts.unshift(x0 - m); }
    for (i = 0; i + 1 < pts.length; i++) {
      a = pts[i]; b = pts[i + 1]; fa = F(a); ref = sc; fb = F(b); ref = Math.max(ref, sc);
      if (isNaN(fa) || isNaN(fb) || (fa > 0) === (fb > 0)) continue;
      for (k = 0; k < 200 && fa !== 0; k++) { m = (a + b) / 2; if (m === a || m === b) break; fm = F(m); if (isNaN(fm)) break; if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else { b = m; fb = fm; } }
      m = Math.abs(fa) <= Math.abs(fb) ? a : b; fm = F(m);
      if (!isNaN(fm) && (fm === 0 || Math.abs(fm) <= 1e-6 * Math.max(sc, ref))) return m;   /* not a jump across a break in the curve */
    }
    return null;
  }
  /* whole numbers and simple fractions [p, q] that a decimal may stand for, nearest-looking first (SOLVE checks each one exactly) */
  function rationals(x) {
    var out = [], tol = 1e-7 * Math.max(1, Math.abs(x)), ax = Math.abs(x), sg = x < 0 ? -1 : 1, h0 = 0, h1 = 1, k0 = 1, k1 = 0, y = ax, a, t, n = 0;
    if (!isFinite(x) || ax >= 1e15) return out;
    for (; n < 30; n++) {
      a = Math.floor(y); t = a * h1 + h0; h0 = h1; h1 = t; t = a * k1 + k0; k0 = k1; k1 = t;
      if (k1 > 1e6 || h1 > 9e15) break;
      if (Math.abs(ax - h1 / k1) <= tol) out.push([sg * h1, k1]);
      if (y - a < 1e-13) break; y = 1 / (y - a);
    }
    return out;
  }

  var API = {
    MATH: MATH, SYN: SYN, ZERO: ZERO, VARS: VARS, FUN: FUN,
    ev: ev, num: num, add: add, sub: sub, mul: mul, div: div, neg: neg, isZero: isZero, asRat: asRat, toInt: toInt,
    solveLinear: solveLinear, polyRoots: polyRoots, polyExtrema: polyExtrema, solveNum: solveNum, rationals: rationals,
    fmtDec: fmtDec, fmtEng: fmtEng, exact: exact, sexa: sexa, factors: factors, babs: babs,
    pack: function (v) { return v.t ? { t: v.t.map(function (t) { return [String(t.c.n), String(t.c.d), String(t.r), t.p]; }) } : { f: v.f }; },
    unpack: function (o) { try { return o.t ? EX(o.t.map(function (t) { return { c: Q(B(t[0]), B(t[1])), r: B(t[2]), p: t[3] }; })) : FL(o.f); } catch (e) { return ZERO; } }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  if (typeof window !== "undefined") window.STEPUP_CALC_ENGINE = API;
})();
