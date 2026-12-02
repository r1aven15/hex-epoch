/* ================= ЭПОХИ — мир ================= */
var MAT = {};

function initMaterials() {
  MAT.tile = {};
  ['plain', 'forest', 'hills', 'water'].forEach(function (k) {
    var T = TERRAIN[k];
    var side = new THREE.MeshStandardMaterial({ color: T.side, roughness: 0.95, metalness: 0.02, flatShading: true });
    var top = new THREE.MeshStandardMaterial({
      color: T.top, roughness: k === 'water' ? 0.35 : 0.9,
      metalness: k === 'water' ? 0.35 : 0.03, flatShading: true,
      emissive: k === 'water' ? new THREE.Color(0x1c5aa0) : new THREE.Color(0x000000),
      emissiveIntensity: 0.2
    });
    if (k === 'water') waterMats.push(top);
    MAT.tile[k] = [side, top, top];
  });
  MAT.tree = new THREE.MeshStandardMaterial({ color: 0x2f6b34, roughness: 0.9, flatShading: true });
  MAT.trunk = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 });
  MAT.rock = new THREE.MeshStandardMaterial({ color: 0x655f52, roughness: 1, flatShading: true });
  MAT.road = new THREE.MeshStandardMaterial({ color: 0x5a5346, roughness: 1 });
  MAT.gold = new THREE.MeshStandardMaterial({ color: 0xffcf6a, emissive: 0x6a4a00, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.6 });
  MAT.wall = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, roughness: 0.9, flatShading: true });
}

var BUILD_COLOR = {
  farm: 0xd8c060, sawmill: 0x9a6b3f, market: 0xe0a83a, library: 0x5a8fd8,
  mine: 0x8a8a96, barracks: 0xb05a4a, walls: 0x9aa0aa, temple: 0xb07ad0
};

function clearGroup(g) {
  if (!g) return;
  scene.remove(g);
  g.traverse(function (o) {
    if (o.geometry && !o.geometry.__shared) o.geometry.dispose();
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach(function (m) { if (!m.__shared) m.dispose(); });
      else if (!o.material.__shared) o.material.dispose();
    }
  });
}

function buildWorld() {
  if (tileGroup) clearGroup(tileGroup);
  if (decorGroup) clearGroup(decorGroup);
  if (cityGroup) clearGroup(cityGroup);
  foeGroups.forEach(clearGroup); foeGroups = [];
  tileMeshes = [];
  waterMats = [];

  var map = G.map;
  var center = hexToWorld(map.city.q, map.city.r);

  tileGroup = new THREE.Group();
  decorGroup = new THREE.Group();
  scene.add(tileGroup); scene.add(decorGroup);

  var base = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: 0x0d1626, roughness: 1 })
  );
  base.rotation.x = -Math.PI / 2; base.position.y = -0.65; base.receiveShadow = true;
  tileGroup.add(base);

  var shadowTex = makeRadialTex('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
  var shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(62, 52),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.y = -0.58;
  tileGroup.add(shadowPlane);

  if (!scene.userData.dust) {
    var dustGeo = new THREE.BufferGeometry();
    var pts = new Float32Array(260 * 3);
    for (var i = 0; i < 260; i++) {
      pts[i * 3] = rnd(-30, 30); pts[i * 3 + 1] = rnd(2, 22); pts[i * 3 + 2] = rnd(-26, 26);
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0x9fc8ff, size: 0.16, transparent: true, opacity: 0.5, depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    dust.userData.dust = 1;
    scene.add(dust); scene.userData.dust = dust;
  }

  var hexGeoCache = {};
  map.tiles.forEach(function (t) {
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

  buildDecor(center);
  buildCity(center);
  buildFoes(center);
  syncUnits();
  refreshCameraBase();
}

function buildDecor(center) {
  var forests = [], hills = [];
  G.map.tiles.forEach(function (t) {
    if (t.terr === 'forest') forests.push(t);
    if (t.terr === 'hills') hills.push(t);
  });

  var treeGeo = new THREE.ConeGeometry(0.62, 2.0, 6);
  var trunkGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.45, 5);
  var trees = new THREE.InstancedMesh(treeGeo, MAT.tree, Math.max(1, forests.length * 2));
  var trunks = new THREE.InstancedMesh(trunkGeo, MAT.trunk, Math.max(1, forests.length * 2));
  trees.count = forests.length * 2; trunks.count = forests.length * 2;
  var mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  var idx = 0;
  forests.forEach(function (t) {
    var w = hexToWorld(t.q, t.r);
    for (var k = 0; k < 2; k++) {
      var ox = rnd(-0.7, 0.7), oz = rnd(-0.7, 0.7), s = rnd(0.75, 1.15);
      var y = TERRAIN.forest.h * (0.9 + t.v * 0.25) - 0.55;
      pos.set(w.x - center.x + ox, y + 0.45 * s, w.z - center.z + oz);
      sc.set(s, s, s); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(0, 6.28));
      mtx.compose(pos, q, sc); trees.setMatrixAt(idx, mtx);
      pos.y = y + 0.22 * s;
      mtx.compose(pos, q, sc); trunks.setMatrixAt(idx, mtx);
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
    var y = TERRAIN.hills.h * (0.9 + t.v * 0.25) - 0.55;
    for (var k = 0; k < 1; k++) {
      var s = rnd(0.8, 1.3);
      pos.set(w.x - center.x + rnd(-0.4, 0.4), y + 0.45 * s, w.z - center.z + rnd(-0.4, 0.4));
      sc.set(s, s * rnd(0.8, 1.4), s); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(0, 6.28));
      mtx.compose(pos, q, sc); rocks.setMatrixAt(ri2++, mtx);
    }
  });
  rocks.instanceMatrix.needsUpdate = true;
  rocks.castShadow = true;
  decorGroup.add(rocks);
}

/* ---------- город игрока ---------- */
function buildCity(center) {
  cityGroup = new THREE.Group();
  var w = hexToWorld(G.map.city.q, G.map.city.r);
  cityGroup.position.set(w.x - center.x, 0.34, w.z - center.z);
  cityGroup.scale.setScalar(1.36);
  scene.add(cityGroup);

  var disc = new THREE.Mesh(new THREE.CircleGeometry(3.0, 36), new THREE.MeshStandardMaterial({ color: 0x30364a, roughness: 0.95 }));
  disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true;
  cityGroup.add(disc);

  var ring = new THREE.Mesh(new THREE.TorusGeometry(3.02, 0.07, 6, 48), MAT.gold);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02;
  cityGroup.add(ring);

  rebuildCityMeshes();
}

function rebuildCityMeshes() {
  if (!cityGroup) return;
  for (var i = cityGroup.children.length - 1; i >= 0; i--) {
    var ch = cityGroup.children[i];
    if (ch.userData.dyn) { cityGroup.remove(ch); if (ch.geometry) ch.geometry.dispose(); }
  }
  var era = G.era;
  // дворец
  var palH = 1.1 + era * 0.42;
  var pal = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, palH, 1.55),
    new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.7, emissive: 0x2a2418, emissiveIntensity: 0.35 })
  );
  pal.position.y = palH / 2; pal.castShadow = true; pal.userData.dyn = 1;
  cityGroup.add(pal);
  var roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.7, 4), MAT.gold);
  roof.position.y = palH + 0.35; roof.rotation.y = Math.PI / 4; roof.userData.dyn = 1;
  cityGroup.add(roof);

  // 8 слотов
  for (var s = 0; s < 8; s++) {
    var ang = (s / 8) * Math.PI * 2 + Math.PI / 8;
    var r = 2.15;
    var sx = Math.cos(ang) * r, sz = Math.sin(ang) * r;
    var slot = G.slots[s];
    if (!slot.type) {
      var pad = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.1, 6), new THREE.MeshStandardMaterial({ color: 0x3a4155, roughness: 1 }));
      pad.position.set(sx, 0.05, sz); pad.rotation.y = Math.PI / 6; pad.userData.dyn = 1;
      cityGroup.add(pad);
      continue;
    }
    var bh = 0.55 + slot.lvl * 0.42;
    var b = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, bh, 0.86),
      new THREE.MeshStandardMaterial({
        color: BUILD_COLOR[slot.type], roughness: 0.75,
        emissive: new THREE.Color(BUILD_COLOR[slot.type]).multiplyScalar(0.28),
        emissiveIntensity: 0.6
      })
    );
    b.position.set(sx, bh / 2 + 0.08, sz); b.rotation.y = ang; b.castShadow = true; b.userData.dyn = 1;
    cityGroup.add(b);
    var cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.42, 4), MAT.gold);
    cap.position.set(sx, bh + 0.3, sz); cap.rotation.y = ang + Math.PI / 4; cap.userData.dyn = 1;
    cityGroup.add(cap);
  }
}

/* ---------- города соседей ---------- */
function buildFoes(center) {
  G.map.foes.forEach(function (f, i) {
    var g = new THREE.Group();
    var w = hexToWorld(f.q, f.r);
    g.position.set(w.x - center.x, 0.34, w.z - center.z);
    var disc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24), new THREE.MeshStandardMaterial({ color: 0x3a2530, roughness: 1 }));
    disc.rotation.x = -Math.PI / 2; g.add(disc);
    var h = 1.0 + G.era * 0.42 + G.ai[i].power * 0.05;
    var tower = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, h, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x7a4a52, roughness: 0.8, emissive: 0x300a10, emissiveIntensity: 0.6 })
    );
    tower.position.y = h / 2; tower.castShadow = true; g.add(tower);
    for (var k = 0; k < 3; k++) {
      var a = k * 2.1;
      var sh = 0.6 + G.era * 0.22;
      var side = new THREE.Mesh(new THREE.BoxGeometry(0.6, sh, 0.6), new THREE.MeshStandardMaterial({ color: 0x6a4048, roughness: 0.9 }));
      side.position.set(Math.cos(a) * 1.15, sh / 2, Math.sin(a) * 1.15); side.castShadow = true;
      g.add(side);
    }
    scene.add(g);
    foeGroups.push(g);
  });
}

/* ---------- юниты ---------- */
function unitMesh(u) {
  var g = new THREE.Group();
  var col = u.side === 'me' ? 0x4a90e2 : 0xd24a4a;
  var body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.42, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.25, emissive: new THREE.Color(col).multiplyScalar(0.2), emissiveIntensity: 0.5 })
  );
  body.position.y = 0.28; body.castShadow = true; g.add(body);
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf0e2c8, roughness: 0.8 }));
  head.position.y = 0.68; g.add(head);
  var tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 5), MAT.gold);
  tip.position.y = 0.95; g.add(tip);
  var bg = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.13), new THREE.MeshBasicMaterial({ color: 0x101820 }));
  bg.position.y = 1.16; g.add(bg);
  var fg = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.13), new THREE.MeshBasicMaterial({ color: u.side === 'me' ? 0x66e08a : 0xff7a6a }));
  fg.position.y = 1.16; fg.position.z = 0.01; g.add(fg);
  g.userData.bar = fg;
  return g;
}

function syncUnits() {
  if (unitGroup) clearGroup(unitGroup);
  unitGroup = new THREE.Group();
  scene.add(unitGroup);
  var center = hexToWorld(G.map.city.q, G.map.city.r);
  var all = G.units.concat(G.raiders);
  all.forEach(function (u) {
    var w = hexToWorld(u.q, u.r);
    var m = unitMesh(u);
    m.position.set(w.x - center.x, 0.36, w.z - center.z);
    m.userData.unit = u;
    var k = clamp(u.hp / u.maxHp, 0.05, 1);
    m.userData.bar.scale.x = k;
    m.userData.bar.position.x = -(1 - k) * 0.475;
    unitGroup.add(m);
    u.mesh = m;
  });
  if (selUnit) drawHighlights();
}

/* ---------- подсветка хода ---------- */
var hlGroup = null, selUnit = null, reachTiles = [];

function drawHighlights() {
  if (hlGroup) { clearGroup(hlGroup); hlGroup = null; }
  if (!selUnit) return;
  hlGroup = new THREE.Group();
  var center = hexToWorld(G.map.city.q, G.map.city.r);
  reachTiles = reachable(selUnit);
  reachTiles.forEach(function (t) {
    var w = hexToWorld(t.q, t.r);
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.02, 6),
      new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 6;
    ring.position.set(w.x - center.x, TERRAIN[t.terr].h + 0.06, w.z - center.z);
    hlGroup.add(ring);
  });
  var sw = hexToWorld(selUnit.q, selUnit.r);
  var sel = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.1, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd479, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  sel.rotation.x = -Math.PI / 2; sel.rotation.z = Math.PI / 6;
  sel.position.set(sw.x - center.x, TERRAIN[G.map.map[hexKey(selUnit.q, selUnit.r)] ? G.map.map[hexKey(selUnit.q, selUnit.r)].terr : 'plain'].h + 0.08, sw.z - center.z);
  hlGroup.add(sel);
  scene.add(hlGroup);
}

/* ---------- подписи ---------- */
function ensureLabels() {
  if (labelEls.city) return;
  var l1 = document.createElement('div'); l1.className = 'lbl me'; $('labels').appendChild(l1); labelEls.city = l1;
  var l2 = document.createElement('div'); l2.className = 'lbl foe'; $('labels').appendChild(l2); labelEls.foe0 = l2;
  var l3 = document.createElement('div'); l3.className = 'lbl foe'; $('labels').appendChild(l3); labelEls.foe1 = l3;
}

function project(v) {
  var p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
}

function updateLabels() {
  if (!G || !labelEls.city) return;
  var center = hexToWorld(G.map.city.q, G.map.city.r);
  var cw = hexToWorld(G.map.city.q, G.map.city.r);
  var p1 = project(new THREE.Vector3(cw.x - center.x, 4.1 + G.era * 0.4, cw.z - center.z));
  labelEls.city.style.left = p1.x + 'px'; labelEls.city.style.top = p1.y + 'px';
  labelEls.city.textContent = '🏛 Столица · ' + Math.round(G.cityHp) + '/' + cityMaxHp();
  G.map.foes.forEach(function (f, i) {
    var el = labelEls['foe' + i]; if (!el) return;
    var w = hexToWorld(f.q, f.r);
    var p = project(new THREE.Vector3(w.x - center.x, 2.4 + G.era * 0.4, w.z - center.z));
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    el.textContent = G.ai[i].icon + ' ' + G.ai[i].name.split(' ')[0] + ' · ' + G.ai[i].power.toFixed(0);
  });
}

/* ---------- тап по карте ---------- */
var mouseNDC = new THREE.Vector2();
function screenToTile(x, y) {
  mouseNDC.x = (x / window.innerWidth) * 2 - 1;
  mouseNDC.y = -(y / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouseNDC, camera);
  var hits = raycaster.intersectObjects(tileMeshes, false);
  if (!hits.length) return null;
  return hits[0].object.userData.tile;
}

function unitAt(q, r, list) {
  list = list || G.units.concat(G.raiders);
  for (var i = 0; i < list.length; i++) if (list[i].q === q && list[i].r === r) return list[i];
  return null;
}

function handleTap(x, y) {
  if (!G || G.over || G.paused) return;
  var t = screenToTile(x, y);
  if (!t) { selectUnit(null); return; }
  if (t.city === true) { openCity(); return; }
  if (t.city === 'foe') { toast('🏴 Чужой город — его сила растёт с каждой эпохой'); return; }

  var u = unitAt(t.q, t.r);
  if (selUnit) {
    if (u && u.side !== 'me') {
      if (hexDist(selUnit, u) <= 1) { attack(selUnit, u); selectUnit(null); return; }
    }
    if (!u && reachTiles.some(function (rt) { return rt.q === t.q && rt.r === t.r; })) {
      moveUnit(selUnit, t); return;
    }
  }
  if (u && u.side === 'me') { selectUnit(u); return; }
  if (u && u.side === 'foe') { toast('⚔️ Рейдер: ' + u.hp + '/' + u.maxHp + ' HP'); selectUnit(null); return; }
  selectUnit(null);
}

function selectUnit(u) {
  selUnit = u;
  drawHighlights();
}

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

function makeRadialTex(inner, outer) {
  var c = document.createElement('canvas');
  c.width = c.height = 128;
  var g = c.getContext('2d');
  var grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  var t = new THREE.CanvasTexture(c);
  return t;
}
