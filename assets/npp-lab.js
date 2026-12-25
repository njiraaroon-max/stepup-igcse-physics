/* "Inside the core": single neutrons in a slice of a reactor core. Part of nuclear-power-plant.html.
   Every neutron is followed on its own: born fast in a fission, slowed down by the moderator (water or graphite), then it splits a
   uranium-235 nucleus, or is lost in uranium-238, water, a control rod or through the edge. k = new neutrons made / neutrons used up.
   The same step function runs the picture and a quick count of 6000 neutrons that gives k. */
(function (root) {
  "use strict";
  var W = 900, H = 520, X0 = 20, X1 = 880, Y0 = 64, Y1 = 500, TAU = Math.PI * 2;
  var L = {   // columns of fuel, gaps for control rods, what fills the space between
    PWR: { n: 12, fw: 17, gaps: [0, 2, 4, 6, 8, 10], from: "top", mod: "water", tube: 0, e0: 4, void0: 0, rods0: 50, rw: 17 },
    BWR: { n: 12, fw: 17, gaps: [0, 2, 4, 6, 8, 10], from: "bottom", mod: "water", tube: 0, e0: 4, void0: 40, rods0: 40, rw: 17 },
    RBMK: { n: 8, fw: 17, gaps: [0, 2, 4, 6], from: "top", mod: "graphite", tube: 13, e0: 2, void0: 40, rods0: 45, rw: 15 }
  };
  function geom(type) {
    var g = L[type], p = (X1 - X0) / g.n, f = [], r = [], i; for (i = 0; i < g.n; i++) f.push(X0 + p * (i + 0.5));
    g.gaps.forEach(function (k) { r.push(X0 + p * (k + 1)); }); return { L: g, p: p, fuel: f, rods: r }; }
  function mat(G, P, x, y) {                       // what is at this point: f fuel, c control rod, w water, g graphite
    var i = Math.floor((x - X0) / G.p), fx = X0 + G.p * (i + 0.5), d = Math.abs(x - fx), g = G.L;
    if (d < g.fw / 2) return "f";
    if (g.tube) { if (d < g.fw / 2 + g.tube) return "w"; }
    for (i = 0; i < G.rods.length; i++) if (Math.abs(x - G.rods[i]) < g.rw / 2) { var len = (Y1 - Y0) * P.rods / 100; if (g.from === "top" ? y < Y0 + len : y > Y1 - len) return "c"; if (g.tube) return "w2"; }
    return g.tube ? "g" : "w"; }
  /* one short flight; returns null (still going) or how it ended */
  function fly(G, P, n, len, rnd) {
    n.x += n.dx * len; n.y += n.dy * len;
    if (n.x < X0 || n.x > X1 || n.y < Y0 || n.y > Y1) { if (rnd() < 0.09) return "edge"; if (n.x < X0) { n.x = X0 + 1; n.dx = Math.abs(n.dx); } if (n.x > X1) { n.x = X1 - 1; n.dx = -Math.abs(n.dx); } if (n.y < Y0) { n.y = Y0 + 1; n.dy = Math.abs(n.dy); } if (n.y > Y1) { n.y = Y1 - 1; n.dy = -Math.abs(n.dy); } }
    var m = mat(G, P, n.x, n.y), hit = function (mfp) { return rnd() < 1 - Math.exp(-len / mfp); }, turn = function () { var a = rnd() * TAU; n.dx = Math.cos(a); n.dy = Math.sin(a); };
    if (m === "f") { if (n.fast) { if (hit(250)) return "u238"; } else if (hit(9)) return rnd() < 0.86 * P.e / (P.e + 0.42) ? "fission" : "u238"; }
    else if (m === "c") { if (hit(n.fast ? 42 : 4)) return "rod"; }
    else if (m === "g") { if (n.fast) { if (hit(105)) { n.fast = false; turn(); } } else { if (hit(42)) turn(); if (hit(6000)) return "mod"; } }
    else { var d = m === "w2" ? 1 : 1 - P.vo / 100; if (d > 0.01) { if (n.fast) { if (hit((G.L.tube ? 260 : 120) / d)) { n.fast = false; turn(); } } else { if (hit(30 / d)) turn(); if (hit((G.L.tube ? 170 : 700) / d)) return "mod"; } } }
    return null; }
  function rng(seed) { var a = seed; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function born(G, x, y, rnd) { var a = rnd() * TAU; return { x: x, y: y, dx: Math.cos(a), dy: Math.sin(a), fast: true, life: 0 }; }
  function count(type, P, N) {                     // k and where the neutrons went, from N neutrons
    var G = geom(type), r = rng(7), fate = { fission: 0, u238: 0, rod: 0, mod: 0, edge: 0 }, pts = [], i, j, e, n; N = N || 6000;
    for (i = 0; i < 300; i++) pts.push([G.fuel[i % G.fuel.length], Y0 + 10 + r() * (Y1 - Y0 - 20)]);
    for (i = 0; i < N; i++) { var p = pts[Math.floor(r() * pts.length)]; n = born(G, p[0], p[1], r); e = null; for (j = 0; j < 900 && !e; j++) e = fly(G, P, n, 5, r); fate[e || "edge"]++; if (e === "fission") pts[Math.floor(r() * pts.length)] = [n.x, n.y]; }
    for (i in fate) fate[i] /= N; return { k: 2.43 * fate.fission, fate: fate }; }

  function mount(cv, opt) {
    opt = opt || {};
    var x = cv.getContext("2d"), P = { type: "PWR", e: 4, vo: 0, rods: 50 }, G = geom("PWR"), ns = [], frag = [], fl = [], bub = [], dead = [], scale = 1, rnd = Math.random, on = false, raf = 0, last = 0, src = 0, sp = 1, tot = 0, K = { k: 1, fate: {} }, bg = null, S = 1, OX = 0, OY = 0, rodNow = 50, ended = "", tm = 0;
    var spr = {}; [["fast", "255,176,64"], ["slow", "96,196,255"], ["flash", "255,232,150"]].forEach(function (c) { var k = document.createElement("canvas"); k.width = k.height = 64; var q = k.getContext("2d"), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.18, "rgba(" + c[1] + ",1)"); g.addColorStop(0.45, "rgba(" + c[1] + ",.32)"); g.addColorStop(1, "rgba(" + c[1] + ",0)"); q.fillStyle = g; q.fillRect(0, 0, 64, 64); spr[c[0]] = k; });
    function size() { var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(2, r.width * d); cv.height = Math.max(2, r.height * d); S = Math.min(cv.width / W, cv.height / H); OX = (cv.width - W * S) / 2; OY = (cv.height - H * S) / 2; bg = null; }
    function rr(q, a, b, w, h, r) { q.beginPath(); q.moveTo(a + r, b); q.arcTo(a + w, b, a + w, b + h, r); q.arcTo(a + w, b + h, a, b + h, r); q.arcTo(a, b + h, a, b, r); q.arcTo(a, b, a + w, b, r); q.closePath(); }
    function back() {
      bg = document.createElement("canvas"); bg.width = cv.width; bg.height = cv.height; var q = bg.getContext("2d"), g, i, y; q.translate(OX, OY); q.scale(S, S);
      q.fillStyle = "#3a434d"; rr(q, X0 - 14, Y0 - 12, X1 - X0 + 28, Y1 - Y0 + 24, 12); q.fill(); g = q.createLinearGradient(0, Y0, 0, Y1);
      if (G.L.mod === "water") { g.addColorStop(0, "#0c3c5c"); g.addColorStop(1, "#062338"); } else { g.addColorStop(0, "#4a4d52"); g.addColorStop(1, "#34373c"); }
      q.fillStyle = g; q.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      if (G.L.tube) {                              // graphite blocks: a brick pattern with a fine grain
        var gr = rng(3); for (i = 0; i < 2600; i++) { q.fillStyle = gr() < 0.5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.09)"; q.fillRect(X0 + gr() * (X1 - X0), Y0 + gr() * (Y1 - Y0), 2.4, 1.4); }
        q.strokeStyle = "rgba(0,0,0,.4)"; q.lineWidth = 1.4; for (i = 1; i < G.L.n; i++) { q.beginPath(); q.moveTo(X0 + G.p * i, Y0); q.lineTo(X0 + G.p * i, Y1); q.stroke(); } for (y = Y0 + 109; y < Y1; y += 109) { q.beginPath(); q.moveTo(X0, y); q.lineTo(X1, y); q.stroke(); }
        G.fuel.forEach(function (f) { var w = G.L.fw / 2 + G.L.tube; q.fillStyle = "#11466a"; q.fillRect(f - w, Y0, 2 * w, Y1 - Y0); q.fillStyle = "#b9c4cd"; q.fillRect(f - w - 2, Y0, 3, Y1 - Y0); q.fillRect(f + w - 1, Y0, 3, Y1 - Y0); });
        G.rods.forEach(function (f) { q.fillStyle = "#1a3f58"; q.fillRect(f - G.L.rw / 2 - 2, Y0, G.L.rw + 4, Y1 - Y0); }); }
      G.fuel.forEach(function (f) { var w = G.L.fw / 2, m; q.fillStyle = "#aab6c0"; q.fillRect(f - w - 2, Y0 - 6, 2 * w + 4, Y1 - Y0 + 12);
        for (y = Y0; y < Y1 - 4; y += 15) { m = q.createLinearGradient(f - w, 0, f + w, 0); m.addColorStop(0, "#1d3a22"); m.addColorStop(0.4, "#5f9a58"); m.addColorStop(1, "#16301b"); q.fillStyle = m; q.fillRect(f - w, y + 0.8, 2 * w, 13.4); } }); }
    function split(n) {
      tot += scale; seen++; var a = rnd() * TAU, k = rnd() < 0.57 ? 2 : 3, i; fl.push({ x: n.x, y: n.y, l: 1 });
      frag.push({ x: n.x, y: n.y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, r: 5.4, c: "#ffd27a", l: 1 }, { x: n.x, y: n.y, vx: -Math.cos(a) * 74, vy: -Math.sin(a) * 74, r: 4.4, c: "#ff9e6b", l: 1 });
      for (i = 0; i < k; i++) ns.push(born(G, n.x, n.y, rnd)); }
    function shoot() { ns.push(born(G, G.fuel[Math.floor(G.fuel.length / 2)] + G.p / 2, (Y0 + Y1) / 2 + (rnd() - 0.5) * 120, rnd)); }
    function frame(t) {
      if (!on) return; raf = requestAnimationFrame(frame); var dt = Math.min(0.04, (t - last) / 1000 || 0) * sp, i, n, e; last = t; tm += dt; if (!bg) back();
      rodNow += (P.rods - rodNow) * Math.min(1, dt * 5); var Pn = { e: P.e, vo: P.vo, rods: rodNow };
      for (i = ns.length - 1; i >= 0; i--) { n = ns[i]; e = fly(G, Pn, n, (n.fast ? 330 : 150) * dt, rnd); if (e) { ns.splice(i, 1); if (e === "fission") split(n); else dead.push({ x: n.x, y: n.y, l: 1, e: e }); } }
      if (ns.length > 240) { ns = ns.filter(function (q, j) { return j % 2; }); scale = Math.min(scale * 2, 1 << 20); } else if (ns.length && ns.length < 55 && scale > 1) { ns = ns.concat(ns.map(function (q) { return { x: q.x, y: q.y, dx: -q.dy, dy: q.dx, fast: q.fast, life: 0 }; })); scale /= 2; }
      if (ns.length < 3) { src += dt; if (src > 0.7) { src = 0; shoot(); } }
      /* bubbles */
      var want = P.vo * (G.L.tube ? 1.1 : 1.6); while (bub.length < want) { var f = G.fuel[Math.floor(rnd() * G.fuel.length)], sd = rnd() < 0.5 ? -1 : 1; bub.push({ x: f + sd * (G.L.fw / 2 + 3 + rnd() * (G.L.tube ? G.L.tube - 5 : G.p / 2 - G.L.fw / 2 - 5)), y: Y0 + rnd() * (Y1 - Y0), r: 1.6 + rnd() * (G.L.tube ? 3 : 5) }); } if (bub.length > want) bub.length = Math.floor(want);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(bg, 0, 0); x.setTransform(S, 0, 0, S, OX, OY);
      x.save(); x.beginPath(); x.rect(X0, Y0, X1 - X0, Y1 - Y0); x.clip();
      if (P.vo > 60) { x.fillStyle = "rgba(205,222,232," + (P.vo - 60) / 40 * 0.34 + ")"; if (G.L.tube) G.fuel.forEach(function (f) { x.fillRect(f - G.L.fw / 2 - G.L.tube, Y0, G.L.tube, Y1 - Y0); x.fillRect(f + G.L.fw / 2, Y0, G.L.tube, Y1 - Y0); }); else G.fuel.forEach(function (f) { x.fillRect(f + G.L.fw / 2 + 2, Y0, G.p - G.L.fw - 4, Y1 - Y0); }); }
      bub.forEach(function (b) { b.y -= (34 + b.r * 9) * dt; if (b.y < Y0) b.y = Y1 + 4; x.beginPath(); x.arc(b.x + Math.sin(b.y / 14 + b.r) * 1.2, b.y, b.r, 0, TAU); x.fillStyle = "rgba(214,238,250,.2)"; x.fill(); x.strokeStyle = "rgba(226,244,252,.55)"; x.lineWidth = 0.8; x.stroke(); });
      var len = (Y1 - Y0) * rodNow / 100, w = G.L.rw; G.rods.forEach(function (f) { var y = G.L.from === "top" ? Y0 : Y1 - len, m = x.createLinearGradient(f - w / 2, 0, f + w / 2, 0); m.addColorStop(0, "#15171a"); m.addColorStop(0.35, "#6b7178"); m.addColorStop(1, "#0f1113"); x.fillStyle = m; x.fillRect(f - w / 2, y, w, len); });
      x.globalCompositeOperation = "lighter";
      fl.forEach(function (f) { var r = 12 + (1 - f.l) * 34; x.globalAlpha = f.l; x.drawImage(spr.flash, f.x - r, f.y - r, 2 * r, 2 * r); f.l -= dt * 2.4; }); x.globalAlpha = 1; fl = fl.filter(function (f) { return f.l > 0; });
      ns.forEach(function (q) { var r = q.fast ? 9 : 8; x.drawImage(spr[q.fast ? "fast" : "slow"], q.x - r, q.y - r, 2 * r, 2 * r); if (q.fast) { x.strokeStyle = "rgba(255,176,64,.35)"; x.lineWidth = 1.6; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(q.x - q.dx * 13, q.y - q.dy * 13); x.stroke(); } });
      x.globalCompositeOperation = "source-over";
      frag.forEach(function (f) { x.globalAlpha = Math.max(0, f.l); x.beginPath(); x.arc(f.x, f.y, f.r, 0, TAU); x.fillStyle = f.c; x.fill(); f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.93; f.vy *= 0.93; f.l -= dt * 1.5; }); frag = frag.filter(function (f) { return f.l > 0; });
      dead.forEach(function (f) { x.globalAlpha = Math.max(0, f.l) * 0.8; x.strokeStyle = f.e === "rod" ? "#ff7d6b" : "#9fb0bd"; x.lineWidth = 1.4; x.beginPath(); x.arc(f.x, f.y, 3 + (1 - f.l) * 6, 0, TAU); x.stroke(); f.l -= dt * 2.6; }); dead = dead.filter(function (f) { return f.l > 0; }); x.globalAlpha = 1; x.restore();
      G.rods.forEach(function (f) { x.fillStyle = "#59626b"; x.fillRect(f - 3, G.L.from === "top" ? Y0 - 34 : Y1 + 4, 6, G.L.from === "top" ? 34 : 14); x.fillStyle = "#8a949d"; x.fillRect(f - 11, G.L.from === "top" ? Y0 - 38 : Y1 + 12, 22, 8); });
      if (opt.tick) opt.tick({ live: Math.round(ns.length * scale), fissions: tot, k: K.k, fate: K.fate, fast: ns.filter(function (q) { return q.fast; }).length, slow: ns.filter(function (q) { return !q.fast; }).length }); }
    var seen = 0, api = {
      set: function (o) { var nt = o.type && o.type !== P.type; Object.assign(P, o); if (nt) { G = geom(P.type); bg = null; bub = []; rodNow = P.rods; api.restart(); } K = count(P.type, P, 6000); return K; },
      restart: function () { ns = []; frag = []; fl = []; dead = []; scale = 1; tot = 0; for (var i = 0; i < 26; i++) { var f = G.fuel[Math.floor(rnd() * G.fuel.length)]; ns.push(born(G, f, Y0 + rnd() * (Y1 - Y0), rnd)); } },
      speed: function (v) { sp = v; }, start: function () { if (on) return; on = true; size(); last = performance.now(); raf = requestAnimationFrame(frame); }, stop: function () { on = false; cancelAnimationFrame(raf); }, resize: size, fissions: function () { return seen; }, P: P, defaults: L };
    return api; }

  var api = { layouts: L, count: count, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NPPLAB = api;
})(typeof window !== "undefined" ? window : this);
