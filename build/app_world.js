/* ================= ЭПОХИ — мир ================= */
var BUILD_COLOR = {
  farm: 0xd8c060, sawmill: 0x9a6b3f, market: 0xe0a83a, library: 0x5a8fd8,
  mine: 0x8a8a96, barracks: 0xb05a4a, walls: 0x9aa0aa, temple: 0xb07ad0, port: 0x3fa0c0
};

function initMaterials() {
  var pal = planet().pal;
  waterMats = [];
  MAT.tile = {};
  ['plain', 'forest', 'hills', 'water'].forEach(function (k) {
    var side = new THREE.MeshStandardMaterial({ color: pal[k][1], roughness: 0.95, metalness: 0.02, flatShading: true });
    var top = new THREE.MeshStandardMaterial({
      color: pal[k][0], roughness: k === 'water' ? 0.35 : 0.9,
      metalness: k === 'water' ? 0.35 : 0.03, flatShading: true,
      emissive: k === 'water' ? new THREE.Color(0x1c5aa0) : new THREE.Color(0x000000),
      emissiveIntensity: 0.2
    });
    if (k === 'water') waterMats.push(top);
    MAT.tile[k] = [side, top, top];
  });
  MAT.tree = new THREE.MeshStandardMaterial({ color: G.planetIdx === 1 ? 0x2f5560 : (G.planetIdx === 2 ? 0x3a2418 : 0x2f6b34), roughness: 0.9, flatShading: true });
  MAT.trunk = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 });
  MAT.rock = new THREE.MeshStandardMaterial({ color: 0x655f52, roughness: 1, flatShading: true });
  MAT.gold = new THREE.MeshStandardMaterial({ color: 0xffcf6a, emissive: 0x6a4a00, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.6 });
  MAT.fogDark = new THREE.MeshBasicMaterial({ color: 0x05080f });
  MAT.fogDim = new THREE.MeshBasicMaterial({ color: 0x05080f, transparent: true, opacity: 0.34, depthWrite: false });
}

function clearGroup(g) {
  if (!g) return;
  scene.remove(g);
  g.traverse(function (o) {
    if (o.geometry) o.geometry.dispose();
    if (o.material && !Array.isArray(o.material)) { if (o.material !== MAT.gold) o.material.dispose(); }
  });
}

function tileTopY(t) { return TERRAIN[t.terr].h * (0.9 + t.v * 0.25) - 0.55; }

function buildWorld() {
  [tileGroup, decorGroup, cityGroup, unitGroup, impGroup].forEach(function (g) { if (g) clearGroup(g); });
  tileMeshes = [];
  fogDark = null; fogDim = null;

  var center = hexToWorld(G.map.starts[0].q, G.map.starts[0].r);
  G.worldCenter = center;

  tileGroup = new THREE.Group();
  decorGroup = new THREE.Group();
  cityGroup = new THREE.Group();
  impGroup = new THREE.Group();
  scene.add(tileGroup); scene.add(decorGroup); scene.add(cityGroup); scene.add(impGroup);

  var base = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x0d1626, roughness: 1 }));
  base.rotation.x = -Math.PI / 2; base.position.y = -0.66; base.receiveShadow = true;
  tileGroup.add(base);

  var hexGeoCache = {};
  G.map.tiles.forEach(function (t) {
    var T = TERRAIN[t.terr];
    var h = T.h * (0.9 + t.v * 0.25);
    var key = t.terr + '|' + h.toFixed(2);
    if (!hexGeoCache[key]) hexGeoCache[key] = new THREE.CylinderGeometry(CFG.HEX * 0.945, CFG.HEX * 0.945, h, 6, 1);
    var m = new THREE.Mesh(hexGeoCache[key], MAT.tile[t.terr]);
    var w = hexToWorld(t.q, t.r);
    m.position.set(w.x - center.x, h / 2 - 0.55, w.z - center.z);
    m.rotation.y = Math.PI / 6;
    m.receiveShadow = true;
    m.userData.tile = t;
    tileGroup.add(m);
    tileMeshes.push(m);
  });

  buildFogMeshes(center);
  buildDecor(center);
  buildCities(center);
  buildImprovements(center);
  syncUnits();
  refreshCameraBase();
}

/* ---------- туман войны ---------- */
function buildFogMeshes(center) {
  var geo = new THREE.CylinderGeometry(CFG.HEX * 0.955, CFG.HEX * 0.955, 0.14, 6, 1);
  fogDark = new THREE.InstancedMesh(geo, MAT.fogDark, G.map.tiles.length);
  fogDim = new THREE.InstancedMesh(geo, MAT.fogDim, G.map.tiles.length);
  fogDark.count = 0; fogDim.count = 0;
  fogDark.frustumCulled = false; fogDim.frustumCulled = false;
  tileGroup.add(fogDark); tileGroup.add(fogDim);
  updateFogMeshes();
}

function updateFogMeshes() {
  if (!fogDark) return;
  var center = G.worldCenter;
  var mtx = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 6);
  var pos = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  var nd = 0, nm = 0;
  G.map.tiles.forEach(function (t) {
    var k = hexKey(t.q, t.r);
    var ex = G.fog.explored[k], vis = G.fog.visible[k];
    if (ex && vis) return;
    var w = hexToWorld(t.q, t.r);
    pos.set(w.x - center.x, tileTopY(t) + 0.08, w.z - center.z);
    mtx.compose(pos, q, sc);
    if (!ex) { fogDark.setMatrixAt(nd++, mtx); }
    else { fogDim.setMatrixAt(nm++, mtx); }
  });
  fogDark.count = nd; fogDim.count = nm;
  fogDark.instanceMatrix.needsUpdate = true; fogDim.instanceMatrix.needsUpdate = true;
}

/* ---------- декор ---------- */
function buildDecor(center) {
  var forests = [], hills = [];
  G.map.tiles.forEach(function (t) {
    if (t.terr === 'forest') forests.push(t);
    if (t.terr === 'hills') hills.push(t);
  });
  var treeGeo = new THREE.ConeGeometry(0.62, 2.0, 6);
  var trunkGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.45, 5);
  var n = forests.length * 2;
  var trees = new THREE.InstancedMesh(treeGeo, MAT.tree, Math.max(1, n));
  var trunks = new THREE.InstancedMesh(trunkGeo, MAT.trunk, Math.max(1, n));
  trees.count = n; trunks.count = n;
  var mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  var idx = 0;
  forests.forEach(function (t) {
    var w = hexToWorld(t.q, t.r);
    var y = tileTopY(t);
    for (var k = 0; k < 2; k++) {
      var s = rnd(0.75, 1.15);
      pos.set(w.x - center.x + rnd(-0.7, 0.7), y + 1.0 * s, w.z - center.z + rnd(-0.7, 0.7));
      sc.set(s, s, s); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(0, 6.28));
      mtx.compose(pos, q, sc); trees.setMatrixAt(idx, mtx);
      pos.y = y + 0.22 * s; mtx.compose(pos, q, sc); trunks.setMatrixAt(idx, mtx);
      idx++;
    }
  });
  trees.instanceMatrix.needsUpdate = true; trunks.instanceMatrix.needsUpdate = true;
  trees.castShadow = true;
  decorGroup.add(trees); decorGroup.add(trunks);

  var rockGeo = new THREE.ConeGeometry(0.62, 0.95, 5);
  var rocks = new THREE.InstancedMesh(rockGeo, MAT.rock, Math.max(1, hills.length));
  rocks.count = hills.length;
  var ri2 = 0;
  hills.forEach(function (t) {
    var w = hexToWorld(t.q, t.r);
    var s = rnd(0.85, 1.3);
    pos.set(w.x - center.x + rnd(-0.35, 0.35), tileTopY(t) + 0.45 * s, w.z - center.z + rnd(-0.35, 0.35));
    sc.set(s, s * rnd(0.8, 1.3), s); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(0, 6.28));
    mtx.compose(pos, q, sc); rocks.setMatrixAt(ri2++, mtx);
  });
  rocks.instanceMatrix.needsUpdate = true;
  rocks.castShadow = true;
  decorGroup.add(rocks);
}

/* ---------- города ---------- */
function buildCities(center) {
  G.cities.forEach(function (c) { buildCityMesh(c, center); });
}

function buildCityMesh(c, center) {
  var g = new THREE.Group();
  var w = hexToWorld(c.q, c.r);
  g.position.set(w.x - center.x, 0.34, w.z - center.z);
  g.scale.setScalar(c.owner === 'me' ? (c.capital ? 1.3 : 1.0) : 1.15);
  g.userData.cityId = c.id;
  var mine = c.owner === 'me';
  var disc = new THREE.Mesh(new THREE.CircleGeometry(mine ? 3.0 : 2.2, 32),
    new THREE.MeshStandardMaterial({ color: mine ? 0x30364a : 0x3a2530, roughness: 0.95 }));
  disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true;
  g.add(disc);
  var ring = new THREE.Mesh(new THREE.TorusGeometry(mine ? 3.02 : 2.22, 0.07, 6, 40),
    mine ? MAT.gold : new THREE.MeshStandardMaterial({ color: 0xff7a6a, emissive: 0x401010, emissiveIntensity: 0.6 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02;
  g.add(ring);
  cityGroup.add(g);
  c.mesh = g;
  if (mine) rebuildCityMesh(c);
}

function rebuildCityMesh(c) {
  if (!c.mesh) return;
  var g = c.mesh;
  for (var i = g.children.length - 1; i >= 0; i--) {
    var ch = g.children[i];
    if (ch.userData.dyn) { g.remove(ch); if (ch.geometry) ch.geometry.dispose(); }
  }
  var era = G.era;
  var palH = (c.capital ? 1.1 : 0.85) + era * 0.4;
  var pal = new THREE.Mesh(new THREE.BoxGeometry(1.55, palH, 1.55),
    new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.7, emissive: 0x2a2418, emissiveIntensity: 0.35 }));
  pal.position.y = palH / 2; pal.castShadow = true; pal.userData.dyn = 1;
  g.add(pal);
  var roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.7, 4), MAT.gold);
  roof.position.y = palH + 0.35; roof.rotation.y = Math.PI / 4; roof.userData.dyn = 1;
  g.add(roof);

  var slots = c.maxSlots;
  for (var s = 0; s < slots; s++) {
    var ang = (s / slots) * Math.PI * 2 + Math.PI / 8;
    var r = 2.15;
    var sx = Math.cos(ang) * r, sz = Math.sin(ang) * r;
    var slot = c.slots[s];
    if (!slot.type) {
      var pad = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 6), new THREE.MeshStandardMaterial({ color: 0x3a4155, roughness: 1 }));
      pad.position.set(sx, 0.05, sz); pad.rotation.y = Math.PI / 6; pad.userData.dyn = 1;
      g.add(pad);
      continue;
    }
    var bh = 0.5 + slot.lvl * 0.4;
    var b = new THREE.Mesh(new THREE.BoxGeometry(0.82, bh, 0.82),
      new THREE.MeshStandardMaterial({
        color: BUILD_COLOR[slot.type], roughness: 0.75,
        emissive: new THREE.Color(BUILD_COLOR[slot.type]).multiplyScalar(0.25), emissiveIntensity: 0.55
      }));
    b.position.set(sx, bh / 2 + 0.08, sz); b.rotation.y = ang; b.castShadow = true; b.userData.dyn = 1;
    g.add(b);
    var cap = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.4, 4), MAT.gold);
    cap.position.set(sx, bh + 0.28, sz); cap.rotation.y = ang + Math.PI / 4; cap.userData.dyn = 1;
    g.add(cap);
  }
}

function rebuildAIcity(c) {
  if (!c.mesh) return;
  var g = c.mesh;
  for (var i = g.children.length - 1; i >= 0; i--) {
    var ch = g.children[i];
    if (ch.userData.dyn) { g.remove(ch); if (ch.geometry) ch.geometry.dispose(); }
  }
  var ai = G.ai[c.aiIdx];
  var h = 1.0 + G.era * 0.4 + ai.power * 0.04;
  var tower = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 1.2),
    new THREE.MeshStandardMaterial({ color: ai.color, roughness: 0.8, emissive: 0x200808, emissiveIntensity: 0.5 }));
  tower.position.y = h / 2; tower.castShadow = true; tower.userData.dyn = 1;
  g.add(tower);
  for (var k = 0; k < 3; k++) {
    var a = k * 2.1;
    var sh = 0.6 + G.era * 0.2;
    var side = new THREE.Mesh(new THREE.BoxGeometry(0.6, sh, 0.6),
      new THREE.MeshStandardMaterial({ color: ai.color, roughness: 0.9 }));
    side.position.set(Math.cos(a) * 1.15, sh / 2, Math.sin(a) * 1.15); side.castShadow = true; side.userData.dyn = 1;
    g.add(side);
  }
}

/* ---------- улучшения ---------- */
function buildImprovements(center) {
  if (!impGroup) return;
  for (var i = impGroup.children.length - 1; i >= 0; i--) {
    var ch = impGroup.children[i];
    impGroup.remove(ch);
    if (ch.geometry) ch.geometry.dispose();
  }
  Object.keys(G.imp).forEach(function (key) {
    var imp = G.imp[key];
    var parts = key.split(',');
    var t = G.map.map[key];
    if (!t) return;
    var w = hexToWorld(t.q, t.r);
    var y = tileTopY(t);
    var g = new THREE.Group();
    g.position.set(w.x - center.x, y, w.z - center.z);
    if (imp.type === 'road') {
      var road = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.42), new THREE.MeshStandardMaterial({ color: 0x6a6252, roughness: 1 }));
      road.rotation.y = Math.PI / 6; g.add(road);
    } else if (imp.type === 'farm') {
      var field = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 6), new THREE.MeshStandardMaterial({ color: 0xd8c060, roughness: 0.9 }));
      field.rotation.y = Math.PI / 6; field.position.y = 0.05; g.add(field);
      var barn = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.3), new THREE.MeshStandardMaterial({ color: 0xb06a3a, roughness: 0.9 }));
      barn.position.set(0.35, 0.16, 0.3); barn.castShadow = true; g.add(barn);
    } else if (imp.type === 'sawmill') {
      var box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.42), new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.9 }));
      box.position.y = 0.18; box.castShadow = true; g.add(box);
      var log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 1 }));
      log.rotation.z = Math.PI / 2; log.position.set(0.42, 0.1, 0.2); g.add(log);
    } else if (imp.type === 'mine') {
      var hut = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.4), new THREE.MeshStandardMaterial({ color: 0x7a7a86, roughness: 0.95 }));
      hut.position.y = 0.17; hut.castShadow = true; g.add(hut);
      var shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 8), new THREE.MeshStandardMaterial({ color: 0x14161c }));
      shaft.position.set(-0.4, 0.03, 0.2); g.add(shaft);
    }
    impGroup.add(g);
  });
}

/* ---------- юниты ---------- */
function unitMesh(u) {
  var g = new THREE.Group();
  var col = u.side === 'me' ? (u.type === 'settler' ? 0x62c07a : (u.type === 'scout' ? 0x9ad0ff : 0x4a90e2)) : 0xd24a4a;
  var bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, metalness: 0.15 });
  var legMat = new THREE.MeshStandardMaterial({ color: 0x2a3446, roughness: 0.95 });
  var skinMat = new THREE.MeshStandardMaterial({ color: 0xf0d2b0, roughness: 0.95 });

  var torso = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.19), bodyMat);
  torso.position.y = 0.52; torso.castShadow = true; g.add(torso);
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), skinMat);
  head.position.y = 0.78; head.castShadow = true; g.add(head);
  var helm = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), bodyMat);
  helm.position.y = 0.8; g.add(helm);

  var legL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.09), legMat);
  legL.position.set(-0.07, 0.2, 0); legL.castShadow = true; g.add(legL);
  var legR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.09), legMat);
  legR.position.set(0.07, 0.2, 0); legR.castShadow = true; g.add(legR);
  var armL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.07), bodyMat);
  armL.position.set(-0.17, 0.52, 0); g.add(armL);
  var armR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.07), bodyMat);
  armR.position.set(0.17, 0.52, 0); g.add(armR);

  if (u.type === 'settler') {
    var pack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.14), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 1 }));
    pack.position.set(0, 0.55, -0.16); g.add(pack);
  } else if (u.type === 'arch') {
    var bow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 10, Math.PI), new THREE.MeshStandardMaterial({ color: 0x8a5a2a }));
    bow.position.set(0.22, 0.52, 0.05); bow.rotation.y = Math.PI / 2; g.add(bow);
  } else {
    var spear = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 5), new THREE.MeshStandardMaterial({ color: 0x9a8a6a }));
    spear.position.set(0.22, 0.6, 0); spear.rotation.z = 0.15; g.add(spear);
  }

  var bg = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.12), new THREE.MeshBasicMaterial({ color: 0x101820 }));
  bg.position.y = 1.05; g.add(bg);
  var fg = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.12), new THREE.MeshBasicMaterial({ color: u.side === 'me' ? 0x66e08a : 0xff7a6a }));
  fg.position.set(0, 1.05, 0.01); g.add(fg);
  g.userData.bar = fg;
  g.userData.parts = { legL: legL, legR: legR, armL: armL, armR: armR, torso: torso };
  return g;
}

function shipMesh(s) {
  var g = new THREE.Group();
  var hull = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.9 }));
  hull.position.y = 0.12; hull.castShadow = true; g.add(hull);
  var deck = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.3), new THREE.MeshStandardMaterial({ color: 0x9a7a4a }));
  deck.position.y = 0.24; g.add(deck);
  var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 5), new THREE.MeshStandardMaterial({ color: 0x8a6a3a }));
  mast.position.y = 0.6; g.add(mast);
  var sail = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xf0ead8, roughness: 0.9, side: THREE.DoubleSide }));
  sail.position.set(0.06, 0.66, 0); g.add(sail);
  var flag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12), new THREE.MeshBasicMaterial({ color: s.side === 'me' ? 0x66e08a : 0xff7a6a, side: THREE.DoubleSide }));
  flag.position.set(0.02, 1.0, 0); g.add(flag);
  return g;
}

function syncUnits() {
  if (unitGroup) clearGroup(unitGroup);
  unitGroup = new THREE.Group();
  scene.add(unitGroup);
  var center = G.worldCenter;
  var all = G.units.concat(G.raiders, G.ships);
  all.forEach(function (u) {
    var w = hexToWorld(u.q, u.r);
    var m = (u.kind === 'sea') ? shipMesh(u) : unitMesh(u);
    if (u.kind !== 'sea') m.scale.setScalar(1.35);
    m.position.set(w.x - center.x, tileTopY(G.map.map[hexKey(u.q, u.r)] || { terr: 'plain', v: 0.5 }) + 0.05, w.z - center.z);
    m.userData.unit = u;
    var k = clamp(u.hp / u.maxHp, 0.05, 1);
    if (m.userData.bar) { m.userData.bar.scale.x = k; m.userData.bar.position.x = -(1 - k) * 0.475; }
    unitGroup.add(m);
    u.mesh = m;
  });
  applyFogToUnits();
  if (selUnit) drawHighlights();
}

function applyFogToUnits() {
  (G.raiders || []).forEach(function (u) {
    if (u.mesh) u.mesh.visible = !!G.fog.visible[hexKey(u.q, u.r)];
  });
  G.cities.forEach(function (c) {
    if (c.owner === 'ai' && c.mesh) c.mesh.visible = !!G.fog.explored[hexKey(c.q, c.r)];
  });
}

function tickUnits(dt) {
  if (!G) return;
  var all = G.units.concat(G.raiders, G.ships);
  all.forEach(function (u) {
    if (!u.mesh) return;
    if (u.anim) {
      u.anim.t += dt / u.anim.dur;
      var k = clamp(u.anim.t, 0, 1);
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      var center = G.worldCenter;
      var fx = hexToWorld(u.anim.fq, u.anim.fr), tx = hexToWorld(u.anim.tq, u.anim.tr);
      u.mesh.position.x = (fx.x - center.x) + (tx.x - fx.x) * e;
      u.mesh.position.z = (fx.z - center.z) + (tx.z - fx.z) * e;
      var t = G.map.map[hexKey(u.anim.tq, u.anim.tr)];
      u.mesh.position.y = tileTopY(t || { terr: 'plain', v: 0.5 }) + 0.05;
      if (u.mesh.userData.parts) {
        var ph = clock * 11;
        u.mesh.userData.parts.legL.rotation.x = Math.sin(ph) * 0.7;
        u.mesh.userData.parts.legR.rotation.x = -Math.sin(ph) * 0.7;
        u.mesh.userData.parts.armL.rotation.x = -Math.sin(ph) * 0.5;
        u.mesh.userData.parts.armR.rotation.x = Math.sin(ph) * 0.5;
        u.mesh.position.y += Math.abs(Math.sin(ph)) * 0.04;
      }
      if (k >= 1) {
        u.mesh.userData.parts && ['legL', 'legR', 'armL', 'armR'].forEach(function (p) { u.mesh.userData.parts[p].rotation.x = 0; });
        u.anim = null;
      }
    } else if (u.mesh.userData.parts) {
      var idle = Math.sin(clock * 2 + (u.q + u.r)) * 0.02;
      u.mesh.userData.parts.torso.position.y = 0.52 + idle;
    }
  });
}

/* ---------- подсветка ---------- */
var hlGroup = null, selUnit = null, reachTiles = [];

function drawHighlights() {
  if (hlGroup) { clearGroup(hlGroup); hlGroup = null; }
  if (!selUnit) return;
  hlGroup = new THREE.Group();
  var center = G.worldCenter;
  reachTiles = reachable(selUnit);
  reachTiles.forEach(function (t) {
    var w = hexToWorld(t.q, t.r);
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.02, 6),
      new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 6;
    ring.position.set(w.x - center.x, tileTopY(t) + 0.06, w.z - center.z);
    hlGroup.add(ring);
  });
  var sw = hexToWorld(selUnit.q, selUnit.r);
  var st = G.map.map[hexKey(selUnit.q, selUnit.r)] || { terr: 'plain', v: 0.5 };
  var sel = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.12, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd479, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  sel.rotation.x = -Math.PI / 2; sel.rotation.z = Math.PI / 6;
  sel.position.set(sw.x - center.x, tileTopY(st) + 0.09, sw.z - center.z);
  hlGroup.add(sel);
  scene.add(hlGroup);
}

/* ---------- подписи ---------- */
function ensureLabels() {
  if (labelEls.ready) return;
  labelEls.ready = 1;
  labelEls.cities = [];
  labelEls.cityEls = [];
}

function updateLabels() {
  if (!G || !G.map) return;
  if (!labelEls.cityEls) labelEls.cityEls = [];
  var center = G.worldCenter;
  var list = G.cities.filter(function (c) { return c.owner === 'me' || G.fog.explored[hexKey(c.q, c.r)]; });
  while (labelEls.cityEls.length < list.length) {
    var el = document.createElement('div');
    el.className = 'lbl me';
    $('labels').appendChild(el);
    labelEls.cityEls.push(el);
  }
  labelEls.cityEls.forEach(function (el, i) {
    var c = list[i];
    if (!c) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.className = 'lbl ' + (c.owner === 'me' ? 'me' : 'foe');
    var w = hexToWorld(c.q, c.r);
    var p = project(new THREE.Vector3(w.x - center.x, 3.6 + G.era * 0.3, w.z - center.z));
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    el.textContent = c.owner === 'me'
      ? '🏛 ' + c.name + ' · ' + Math.round(c.hp) + '/' + cityMaxHp(c)
      : G.ai[c.aiIdx].icon + ' ' + c.name;
  });
}

function project(v) {
  var p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
}

/* ---------- тап ---------- */
var mouseNDC = new THREE.Vector2();
function screenToTile(x, y) {
  mouseNDC.x = (x / window.innerWidth) * 2 - 1;
  mouseNDC.y = -(y / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouseNDC, camera);
  var hits = raycaster.intersectObjects(tileMeshes, false);
  if (!hits.length) return null;
  return hits[0].object.userData.tile;
}

function unitAt(q, r) {
  var all = G.units.concat(G.raiders, G.ships);
  for (var i = 0; i < all.length; i++) if (all[i].q === q && all[i].r === r) return all[i];
  return null;
}

function cityAt(q, r) {
  for (var i = 0; i < G.cities.length; i++) if (G.cities[i].q === q && G.cities[i].r === r) return G.cities[i];
  return null;
}

function handleTap(x, y) {
  if (!G || G.over || G.paused) return;
  var t = screenToTile(x, y);
  if (!t) { selectUnit(null); return; }
  var c = cityAt(t.q, t.r);
  if (c) {
    if (c.owner === 'me') openCity(c.id);
    else toast('🏴 ' + c.name + ' · защита ' + Math.round(c.hp) + '/' + cityMaxHp(c) + ' — возьми её войсками');
    return;
  }
  if (!G.fog.explored[hexKey(t.q, t.r)]) { toast('🌫 Не разведано'); return; }

  var u = unitAt(t.q, t.r);
  if (selUnit) {
    if (u && u.side !== 'me' && u !== selUnit) {
      if (hexDist(selUnit, u) <= attackRange(selUnit)) { attack(selUnit, u); selectUnit(null); return; }
    }
    if (!u && reachTiles.some(function (rt) { return rt.q === t.q && rt.r === t.r; })) {
      moveUnit(selUnit, t); return;
    }
  }
  if (u && u.side === 'me') { selectUnit(u); return; }
  if (u && u.side === 'foe') { toast('⚔️ ' + (u.kind === 'sea' ? 'Корабль' : 'Рейдер') + ': ' + u.hp + '/' + u.maxHp + ' HP'); selectUnit(null); return; }
  selectUnit(null);
  openTile(t);
}

function selectUnit(u) {
  selUnit = u;
  drawHighlights();
}

/* ---------- всплывающий текст ---------- */
function floatAt(pos, text, color) {
  var el = document.createElement('div');
  el.className = 'lbl';
  el.textContent = text;
  el.style.color = color || '#fff';
  el.style.transition = 'transform 1s ease-out, opacity 1s';
  $('labels').appendChild(el);
  var p = project(pos);
  el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  requestAnimationFrame(function () { el.style.transform = 'translate(-50%,-220%)'; el.style.opacity = '0'; });
  setTimeout(function () { el.remove(); }, 1100);
}

function spawnFx(target, dmg) {
  if (!target.mesh) return;
  floatAt(target.mesh.position.clone().setY(target.mesh.position.y + 1.5), '−' + dmg, '#ff9a9a');
}
