/* Reactor model for the nuclear power plant page (nuclear-power-plant.html).
   One small model drives the control room, the 3D plant and the "What if?" mistakes, so nothing on screen is a fixed animation.
   It is a teaching model: point kinetics with one group of delayed neutrons, fuel / coolant / steam temperatures, bubbles ("void"),
   the water level and decay heat. The signs and sizes of the feedbacks follow the real designs; times are shortened a lot.
   Power 1 = 3000 MW of heat. Reactivity is in dollars ($). Runs in Node too: scratch tests in .claude/igcse-src/npp-tests/. */
(function (root) {
  "use strict";
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var TYPES = {
    PWR: { id: "PWR", name: "Pressurised water reactor", short: "PWR", direct: false, rod0: 30, worth: 12, scramT: 2, aF: -0.0035, aT: -0.046, aV: -14, void0: 0, bl: 12, Tc0: 305, Tsat: 345, P0: 15.5, tip: 0, moderator: "water", contain: "dome" },
    BWR: { id: "BWR", name: "Boiling water reactor", short: "BWR", direct: true, rod0: 30, worth: 12, scramT: 3, aF: -0.0035, aT: -0.01, aV: -9, void0: 0.4, bl: 12, Tc0: 286, Tsat: 286, P0: 7, tip: 0, moderator: "water", contain: "small" },
    RBMK: { id: "RBMK", name: "Graphite reactor", short: "RBMK", direct: true, rod0: 30, worth: 12, scramT: 14, aF: -0.0018, aT: 0, aV: 4.6, void0: 0.4, bl: 7, Tc0: 284, Tsat: 284, P0: 7, tip: 1.2, moderator: "graphite", contain: "none" }
  };
  var DK = [[0.02, 8], [0.02, 60], [0.026, 1000]];                 // decay heat: share of full power, time constant (shortened)
  var s = function (x) { x = clamp(x, 0, 1); return x - Math.sin(2 * Math.PI * x) / (2 * Math.PI); };
  var voidEq = function (q) { return 0.9 * q / (q + 1.25); };
  var psat = function (T) { return Math.pow(Math.max(T, 100) / 100, 4) * 0.101; };   // MPa, good to a few % from 100 to 350 °C

  function Reactor(type, opt) {
    opt = opt || {};
    var R = TYPES[type], S = {}, log = [];
    function reset(o) {
      o = o || {};
      var p = o.power == null ? 1 : o.power;
      Object.assign(S, { t: 0, type: type, n: p, c: p, rods: o.rods == null ? R.rod0 : o.rods, rodSet: 0, pump: 100, pumpSet: 100, valve: 100 * p, cool: 100,
        d: DK.map(function (g) { return p * g[0]; }), Tc: R.Tc0, Ts: R.direct ? R.Tc0 : 280, Tf: 0, vo: 0, L: 1, sg: 1, scram: false, tScram: 0, auto: true, ecc: false, eccAuto: true, eccOk: true,
        leak: 0, grid: true, backup: true, feed: true, ox: 0, H2: 0, melt: 0, clad: 0, exploded: false, h2boom: false, breach: false, release: 0, peak: p, peakT: 0, bias: 0, relief: 0, turb: 1, rho: 0, rodStart: null });
      S.rodSet = S.rods; S.Tf = S.Tc + 595 * p; S.vo = R.direct ? voidEq(p) : 0; S.peakT = S.Tf;
      S.bias = -feedback(); log.length = 0;                          // the state it starts in is steady
    }
    function rodRho() { return -R.worth * (s(S.rods / 100) - s(R.rod0 / 100)); }
    function tipRho() {                                             // RBMK: graphite tips go in first and push water out
      if (!R.tip || !S.scram || S.rodStart == null || S.rodStart > 14) return 0;
      var x = (S.rods - S.rodStart) / 26; return x > 0 && x < 1 ? R.tip * Math.sin(Math.PI * x) : 0; }
    function feedback() { return rodRho() + tipRho() + R.aF * (S.Tf - (R.Tc0 + 595)) + R.aT * (S.Tc - R.Tc0) + R.aV * (S.vo - (R.direct ? R.void0 : 0)); }
    function say(k) { if (!log.some(function (e) { return e.k === k; })) log.push({ k: k, t: S.t }); }
    function has(k) { return log.some(function (e) { return e.k === k; }); }
    function scram(why) { if (S.scram) return; S.scram = true; S.tScram = S.t; S.rodStart = S.rods; S.rodSet = 100; S.why = why || "you"; say("scram"); }
    function heat() { var q = S.n * (1 - 0.066); S.d.forEach(function (x) { q += x; }); return q; }

    function sub(h) {
      var i;
      S.t += h;
      /* rods and pumps move at a real speed, not at once */
      var v = S.scram ? 100 / R.scramT : 6, dr = S.rodSet - S.rods; if (!S.exploded) S.rods += clamp(dr, -v * h, v * h);
      var power = S.grid || S.backup, pt = power ? S.pumpSet : 0; S.pump += (pt - S.pump) * h / 3;
      var flow = Math.max(S.pump / 100, 0.06);                      // a little water still moves by convection
      /* neutrons */
      if (!S.exploded) {
        S.rho = S.bias + feedback(); if (S.L < 0.6 && R.moderator === "water") S.rho -= 8 * (0.6 - S.L) / 0.5;
        var a = R.bl * (S.rho - 1), b = R.bl * S.c, e = Math.exp(clamp(a * h, -50, 4));
        S.n = Math.abs(a) < 1e-6 ? S.n + b * h : S.n * e + b * (e - 1) / a;
        S.n = clamp(S.n, 1e-7, 150); S.c += 0.08 * (S.n - S.c) * h;
      } else { S.n *= Math.exp(-3 * h); S.c *= Math.exp(-3 * h); }
      for (i = 0; i < 3; i++) S.d[i] += (Math.min(S.n, 3) * DK[i][0] - S.d[i]) * h / DK[i][1];
      var Q = heat();
      /* fuel → water */
      var film = 1, cov = clamp((S.L - 0.1) / 0.5, 0, 1), ff = 0.35 + 0.65 * Math.pow(flow, 0.8), hc = cov * ff;
      if (Q / flow > 2.6 && Q > 0.35) { film = clamp(1 - (Q / flow - 2.6) / 2.2, 0.16, 1); hc *= film; }        // a film of steam: the water can no longer carry the heat away
      hc += (1 - cov) * 0.004;
      var Qfc = hc * (S.Tf - S.Tc) / 595, dry = 1 - cov;
      var zr = S.Tf > 1150 && dry > 0.15 && S.ox < 1 ? 0.045 * clamp((S.Tf - 1150) / 500, 0, 1) * dry : 0;   // hot cladding + steam → hydrogen + more heat
      S.ox = clamp(S.ox + zr * h * 0.5, 0, 1); S.H2 = S.ox;
      S.Tf += (Q + zr - Qfc) * 595 / 6 * h * (1 + 9 * dry);
      S.Tf = Math.min(S.Tf, 3600);
      /* water → steam → turbine */
      var turbineSteam, sink, ac = S.scram && S.n < 0.05 && !(power && S.feed) ? 8 : 1;     // after shutdown with no power: hours pass, so the clock runs faster
      if (!S.grid) S.turb = 0;
      var vt = S.turb ? S.valve / 100 : 0, byp = !S.turb && power && S.feed ? 0.12 : 0;
      if (R.direct) {
        turbineSteam = vt * psat(S.Tc) / psat(R.Tc0);
        S.relief = clamp((S.Tc - R.Tc0 - 6) / 6, 0, 3); sink = turbineSteam + byp * psat(S.Tc) / psat(R.Tc0) + S.relief;
        S.Tc += clamp((Qfc - sink) * 2.2, -30, 30) * h; S.Ts = S.Tc;
        var qv = clamp((0.95 * Qfc + 0.05 * S.n) / flow, 0, 12); S.vo += (voidEq(qv) - S.vo) * h / (S.n > 2 ? 0.35 : 1.2);   // a few % of the heat goes straight into the water
        if (!(power && S.feed)) S.L -= 0.5 * Math.min(sink, 0.06) * h;       // steam leaves and nothing replaces it
      } else {
        var Qsg = (S.Tc - S.Ts) / 25 * (0.95 * Math.pow(flow, 0.8) + 0.05) * (S.sg > 0.05 ? 1 : 0.02) * clamp(S.L * 1.6, 0, 1);
        turbineSteam = vt * psat(S.Ts) / psat(280); S.relief = clamp((S.Ts - 288) / 6, 0, 3); var out = turbineSteam + byp * psat(S.Ts) / psat(280) + S.relief;
        S.Ts += clamp((Qsg - out) * 2.5 * ac, -30, 30) * h;
        if (!(power && S.feed)) S.sg = Math.max(0, S.sg - 0.9 * Math.min(out, 0.06) * h);
        var over = clamp((S.Tc - R.Tsat + 2) / 4, 0, 3);                       // the pressuriser relief valve lets steam out
        S.Tc += clamp((Qfc - Qsg - over) * 2.2 * ac, -30, 30) * h; S.L -= 0.5 * Math.min(over, 0.06) * h;
        var vb = clamp((S.Tc - R.Tsat + 6) / 30, 0, 0.6) + clamp((Qfc / flow - 2.2) / 6, 0, 0.6); S.vo += (Math.min(vb, 0.8) - S.vo) * h / 1.2;
      }
      S.Tc = clamp(S.Tc, 60, 400); S.Ts = clamp(S.Ts, 60, 380);
      S.steam = turbineSteam; S.eff = 0.18 + 0.153 * Math.pow(clamp(S.cool / 100, 0, 1), 0.6);
      /* leaks and emergency cooling */
      if (S.leak) S.L -= S.leak * h * clamp(S.L * 1.3, 0.25, 1);
      if (S.eccAuto && S.eccOk && power && S.L < 0.8) { S.ecc = true; say("ecc"); }
      if (S.ecc && power && S.eccOk) { S.L += 0.055 * h; if (S.L > 0.98 && !S.leak) S.ecc = false; if (S.sg < 1) S.sg = Math.min(1, S.sg + 0.04 * h); if (S.Tf > 300) S.Tc -= 1.5 * h * clamp((S.Tc - 120) / 100, 0, 1) * (S.n < 0.05 ? 1 : 0); }
      S.L = clamp(S.L, 0, 1);
      /* automatic shutdown */
      if (S.auto && !S.scram) {
        if (S.n > 1.18) scram("power"); else if (S.pump < 60) scram("flow"); else if (S.L < 0.82) scram("level"); else if (!S.grid) scram("grid"); else if (S.Tc > R.Tc0 + 25) scram("hot"); }
      if (S.scram && S.t - S.tScram > 1.5 && S.turb && S.n < 0.3) S.turb = 0;
      /* damage */
      if (S.Tf > 1500 && dry > 0.15 || S.Tf > 2200 || film < 0.5 && S.Tf > 1200) S.clad = clamp(S.clad + h * (S.Tf > 2200 ? 0.3 : 0.05), 0, 1);
      if (S.clad > 0.3) say("clad");
      if (S.Tf > 2750) S.melt = clamp(S.melt + h * (S.Tf - 2650) / 100 * 0.02, 0, 1); if (S.melt > 0.02) say("melt");
      if (dry > 0.3) say("dry"); if (S.H2 > 0.12) say("h2"); if (S.n > 1.3) say("high"); if (S.n > 6) say("surge");
      if (!S.exploded && S.n > 8 && S.Tf > 2300 && S.pumpSet >= 0) { S.exploded = true; S.breach = true; S.melt = Math.max(S.melt, 0.4); S.L = 0; S.clad = 1; say("boom"); }
      if (!S.breach && S.melt > 0.75) { S.breach = true; say("breach"); }
      if (!S.h2boom && !S.exploded && R.contain === "small" && S.H2 > 0.42) { S.h2boom = true; say("h2boom"); }
      if (S.exploded) S.release = clamp(S.release + h * 0.2, 0, 1); else if (S.h2boom || R.contain === "none" && S.breach) S.release = clamp(S.release + h * 0.05, 0, 0.45); else if (S.clad > 0.5) S.release = Math.max(S.release, 0.02);
      S.peak = Math.max(S.peak, S.n); S.peakT = Math.max(S.peakT, S.Tf);
    }
    function step(dt) { var k = Math.max(1, Math.ceil(dt / 0.01)), h = dt / k; while (k--) sub(h); return S; }
    function view() {
      if (S.eff == null || S.eff !== S.eff) { S.eff = 0.333; if (S.steam == null || S.steam !== S.steam) S.steam = S.turb ? S.valve / 100 : 0; } var Q = heat(), e = S.turb ? S.steam * S.eff * 3000 : 0;
      return { power: S.n * 100, heat: Q * 3000, elec: e, waste: Math.max(0, (R.direct || S.turb ? S.steam : 0) * 3000 - e), fuel: S.Tf, water: S.Tc, steam: S.Ts, eff: S.eff * 100,
        press: R.direct ? psat(S.Tc) * R.P0 / psat(R.Tc0) : S.L < 0.7 ? psat(S.Tc) : clamp(R.P0 + (S.Tc - R.Tc0) * 0.045, 1, 17.6), level: S.L * 100, voids: S.vo * 100, rods: S.rods, pump: S.pump, decay: S.d[0] + S.d[1] + S.d[2] }; }
    /* the four barriers that keep radioactive material in: ok / warn / broken */
    function barriers() {
      return [
        { n: "Fuel pellets", s: S.melt > 0.02 ? 2 : S.Tf > 1800 ? 1 : 0 },
        { n: "Metal cladding", s: S.clad > 0.3 ? 2 : S.Tf > 1150 && S.L < 0.6 || S.clad > 0 ? 1 : 0 },
        { n: "Cooling circuit", s: S.breach || S.exploded ? 2 : S.leak > 0 ? 2 : S.L < 0.6 ? 1 : 0 },
        R.contain === "none" ? { n: "No strong containment", s: S.exploded || S.breach ? 2 : 1, none: true } : { n: "Containment building", s: S.h2boom || S.exploded ? 2 : S.breach || S.H2 > 0.12 ? 1 : 0 }]; }
    function outcome() {
      if (S.exploded) return "explosion"; if (S.h2boom || S.release > 0.1) return "release"; if (S.melt > 0.02) return "melt"; if (S.clad > 0.3) return "damage";
      return S.scram && !(S.peakT > 1180) ? "safe" : S.n > 1.12 || S.peakT > 1180 ? "hot" : "steady"; }
    reset(opt);
    return { R: R, S: S, log: log, has: has, reset: reset, step: step, scram: scram, view: view, barriers: barriers, outcome: outcome, heat: heat };
  }

  /* ---------- What if? the mistakes ----------
     layers: the safety layers that are switched on at the start of the run (the student can change them).
     start(r): the state just before; at(r, t): what goes wrong; stop(r): is the plant safe again? */
  var MISTAKES = [
    { id: "rods", title: "Rods pulled out too far", line: "An operator pulls the control rods almost completely out.", type: "PWR", time: 60,
      off: ["auto"], start: function (r) { r.reset(); }, events: [[3, function (r) { r.S.rodSet = 4; }, "The control rods are pulled out. Fewer neutrons are absorbed."]] },
    { id: "pumps", title: "Coolant pumps stop", line: "The pumps that push water through the core lose power.", type: "PWR", time: 90,
      off: ["auto"], start: function (r) { r.reset(); }, events: [[3, function (r) { r.S.pumpSet = 0; }, "The pumps stop. Almost no water flows past the hot fuel."]] },
    { id: "valve", title: "A valve sticks open", line: "Cooling water escapes, and an operator turns the emergency cooling off by mistake.", type: "PWR", time: 170, real: "tmi",
      off: ["ecc"], start: function (r) { r.reset(); }, events: [[3, function (r) { r.S.leak = 0.024; }, "A relief valve opens and does not close again. Cooling water escapes."]] },
    { id: "blackout", title: "All power is lost", line: "A giant wave floods the site. The rods drop in, but every pump stops.", type: "BWR", time: 250, real: "fuk",
      off: ["backup"], start: function (r) { r.reset(); }, events: [[3, function (r) { r.S.grid = false; }, "The electricity supply is cut off. The rods go in and the chain reaction stops."]] },
    { id: "test", title: "A test at low power", line: "Safety systems are switched off for a test, with nearly all the rods out.", type: "RBMK", time: 70, real: "che",
      off: ["auto", "ecc"], start: function (r) { r.reset({ power: 0.07, rods: 3 }); }, events: [[3, function (r) { r.S.pumpSet = 30; }, "The test begins. The pumps slow down, so more water boils in the core."], [22, function (r) { if (!r.S.scram && r.R.id === "RBMK") r.scram("test"); }, null]] }];
  function setup(m, type, layers) {                                   // layers: {auto, ecc, backup}
    var r = Reactor(type); m.start(r); r.S.auto = !!layers.auto; r.S.eccAuto = !!layers.ecc; r.S.backup = !!layers.backup; r.S.eccOk = true; return r; }

  var api = { TYPES: TYPES, Reactor: Reactor, MISTAKES: MISTAKES, setup: setup, clamp: clamp };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NPPSIM = api;
})(typeof window !== "undefined" ? window : this);
