/* The people of the plant. Part of nuclear-power-plant.html.
   Bodies and movements: Microsoft Rocketbox avatar library, MIT licence, Copyright (c) 2020 Microsoft (assets/npp/people/LICENSE.txt),
   made small for the web by .claude/igcse-src/npp-people (export.py, atlas.py).
   NPPPEOPLE(kit) → { add(parent, list), tick(dt, cam, walking), all }. One of the list: { w: who, c: clip, x, y, z, r: turn, path: [[x, z] …] }.
   Bone places are worked out here (not by three.js), only for people who are near enough to be seen moving. */
(function () {
  "use strict";
  var DIR = "assets/npp/people/";
  window.NPPPEOPLE = function (k, small) {
    var T = k.T, all = [], data = null, bin = null, shapes = {}, mats = {}, HIP = 0.9, V1 = new T.Vector3(1, 1, 1), q0 = new T.Quaternion(), p0 = new T.Vector3(), m0 = new T.Matrix4(), m1 = new T.Matrix4(), wp = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    var blobM = new T.MeshBasicMaterial({ map: k.tex(k.canvas(64, 64, function (g) { var a = g.createRadialGradient(32, 32, 2, 32, 32, 31); a.addColorStop(0, "rgba(0,0,0,.62)"); a.addColorStop(0.45, "rgba(0,0,0,.34)"); a.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = a; g.fillRect(0, 0, 64, 64); })), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), blobG = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

    function arr(C, a) { return new C(bin, a[0], a[1]); }
    function geo(who, lod) { var key = who + lod; if (shapes[key]) return shapes[key]; var d = data.people[who][lod], g = new T.BufferGeometry(), p = arr(Int16Array, d.p), f = new Float32Array(p.length); for (var i = 0; i < p.length; i++) f[i] = p[i] / 8192;
      g.setAttribute("position", new T.BufferAttribute(f, 3)); g.setAttribute("normal", new T.BufferAttribute(arr(Int8Array, d.nm), 3, true)); g.setAttribute("uv", new T.BufferAttribute(arr(Uint16Array, d.uv), 2, true)); g.setAttribute("skinIndex", new T.BufferAttribute(arr(Uint8Array, d.si), 4)); g.setAttribute("skinWeight", new T.BufferAttribute(arr(Uint8Array, d.sw), 4, true)); g.setIndex(new T.BufferAttribute(arr(Uint16Array, d.i), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.25); return shapes[key] = g; }
    function mat(who) { if (mats[who]) return mats[who]; var cut = who === "m_white" || who === "f_jacket", m = new T.MeshStandardMaterial({ roughness: 0.78, metalness: 0, color: "#ffffff", envMapIntensity: 0.9, alphaTest: cut ? 0.45 : 0, side: cut ? T.DoubleSide : T.FrontSide }), L = new T.TextureLoader(); m.map = L.load(DIR + who + ".webp"); m.map.colorSpace = T.SRGBColorSpace; m.map.anisotropy = 4; if (!small) { m.normalMap = L.load(DIR + who + "-n.webp"); } return mats[who] = m; }
    /* where every bone is when the body was made, from the local places in the file */
    var rests = {}; function rest(who) { if (rests[who]) return rests[who]; var a = data.people[who].rest, w = [], l = []; data.parent.forEach(function (p, i) { var o = i * 7, m = new T.Matrix4().compose(p0.set(a[o], a[o + 1], a[o + 2]), q0.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]), V1); l.push([a[o], a[o + 1], a[o + 2]]); if (p >= 0) m.premultiply(w[p]); w.push(m); }); return rests[who] = { l: l, inv: w.map(function (m) { return m.clone().invert(); }), k: data.people[who].hip / HIP }; }

    function build(o) { var r = rest(o.w), bones = r.inv.map(function () { var b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }), sk = new T.Skeleton(bones, r.inv), I = new T.Matrix4(); o.g = new T.Group(); o.bones = bones; o.rest = r; o.sk = sk;
      ["near", "far"].forEach(function (l) { var m = new T.SkinnedMesh(geo(o.w, l), mat(o.w)); m.bindMode = "detached"; m.bind(sk, I); m.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.25); m.receiveShadow = true; m.castShadow = l === "far" && !o.path && o.sun; o.g.add(m); o[l] = m; });
      var b = new T.Mesh(blobG, blobM); b.position.y = 0.015; b.scale.set(o.c.indexOf("sit") ? 0.85 : 0, 1, 0.75); b.visible = !!b.scale.x; o.g.add(b); o.g.position.set(o.x, o.y, o.z); o.g.rotation.y = o.r || 0; o.parent.add(o.g); o.ry = o.r || 0; o.t = (o.x * 7.3 + o.z * 3.1) % 5 + 5; o.late = 9; pose(o, 0); }

    var ia, ib, qa = new T.Quaternion(), NECK, HEAD;
    function pose(o, turn) { var c = data.clips[o.c], n = data.parent.length, u = (o.t / c.dur) % 1 * c.f, i = Math.floor(u) % c.f, j = (i + 1) % c.f, f = u - Math.floor(u), Q = c.qa || (c.qa = arr(Int16Array, c.q)), a = i * n * 4, b = j * n * 4, s, e, w = o.bones;
      for (var h = 0; h < n; h++, a += 4, b += 4) { s = Q[a] * Q[b] + Q[a + 1] * Q[b + 1] + Q[a + 2] * Q[b + 2] + Q[a + 3] * Q[b + 3] < 0 ? -f : f; e = 1 - f; qa.set(Q[a] * e + Q[b] * s, Q[a + 1] * e + Q[b + 1] * s, Q[a + 2] * e + Q[b + 2] * s, Q[a + 3] * e + Q[b + 3] * s).normalize(); var l = o.rest.l[h], P = data.parent[h];
        if (P < 0) { ia = c.t[i]; ib = c.t[j]; p0.set((ia[0] * e + ib[0] * f) * o.rest.k, (ia[1] * e + ib[1] * f) * o.rest.k, (ia[2] * e + ib[2] * f) * o.rest.k); } else p0.set(l[0], l[1], l[2]);
        var M = w[h].matrixWorld.compose(p0, qa, V1); if (P >= 0) M.premultiply(w[P].matrixWorld);
        if (turn && (h === NECK || h === HEAD)) { var x = M.elements[12], y = M.elements[13], z = M.elements[14]; m1.makeRotationAxis(UP, turn / 2); M.setPosition(0, 0, 0).premultiply(m1).setPosition(x, y, z); } } }

    function walk(o, dt, cam, on) { var c = data.clips.walk, p = o.path, a = p[o.i || 0], d = Math.hypot(a[0] - o.x, a[1] - o.z), block = on && Math.hypot(cam.position.x - o.x - Math.sin(o.ry) * 0.9, cam.position.z - o.z - Math.cos(o.ry) * 0.9) < 1.3 && Math.abs(cam.position.y - 1.7 - o.y) < 1.5; if (block) { if (o.c === "walk") { o.c = o.w[0] === "f" ? "fidle" : "breathe"; } return; } o.c = "walk";
      if (d < 0.3) { o.i = ((o.i || 0) + 1) % p.length; return; } var want = Math.atan2(a[0] - o.x, a[1] - o.z), e = Math.atan2(Math.sin(want - o.ry), Math.cos(want - o.ry)); o.ry += Math.max(-2.6 * dt, Math.min(2.6 * dt, e)); var v = c.speed * o.rest.k * dt * (Math.abs(e) > 1 ? 0.35 : 1); o.x += Math.sin(o.ry) * v; o.z += Math.cos(o.ry) * v; o.g.position.set(o.x, o.y, o.z); o.g.rotation.y = o.ry; }

    function shown(g) { while (g) { if (!g.visible) return false; g = g.parent; } return true; }
    function tick(dt, cam, on) { if (!data) return; all.forEach(function (o, n) { if (!shown(o.parent)) return; if (!o.g) build(o); if (o.path) walk(o, dt, cam, on); o.t += dt; var d = cam.position.distanceTo(wp.set(o.x, o.y + 1, o.z)) * cam.fov / 60, near = d < (small ? 9 : 16); o.g.visible = d < 330; o.near.visible = near; o.far.visible = !near; if (!o.g.visible) return;
        var turn = 0; if (on && d < (o.near || 5) && !o.path && o.look !== 0) { var a = Math.atan2(cam.position.x - o.x, cam.position.z - o.z) - o.ry; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.9) turn = Math.max(-1, Math.min(1, a)); } o.turn = (o.turn || 0) + (turn - (o.turn || 0)) * Math.min(1, dt * 3);
        o.late += dt; if (o.late > (d < 25 ? 0 : d < 70 ? 0.07 : 0.4)) { o.late = 0; pose(o, Math.abs(o.turn) > 0.01 ? o.turn : 0); } }); }

    fetch(DIR + "people.json").then(function (r) { return r.json(); }).then(function (j) { return fetch(DIR + "people.bin").then(function (r) { return r.arrayBuffer(); }).then(function (b) { bin = b; NECK = j.bones.indexOf("Neck"); HEAD = j.bones.indexOf("Head"); data = j; setTimeout(k.shadow, 600); }); }).catch(function () { /* no people, the plant still works */ });
    return { add: function (parent, list) { list.forEach(function (o) { o.parent = parent; all.push(o); }); }, tick: tick, all: all, ready: function () { return !!data; } };
  };
})();
