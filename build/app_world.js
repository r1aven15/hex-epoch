/* ================= ЭПОХИ — мир ================= */
var BUILD_COLOR = {
  farm: 0xd8c060, sawmill: 0x9a6b3f, market: 0xe0a83a, library: 0x5a8fd8,
  mine: 0x8a8a96, barracks: 0xb05a4a, walls: 0x9aa0aa, temple: 0xb07ad0, port: 0x3fa0c0
};
var BIRDS = [], ANIMALS = [], CLOUDS = [], lifeGroup = null;

function windify(mat, amp, speed) {
  mat.onBeforeCompile = function (shader) {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uAmp = { value: amp };
    shader.uniforms.uSpeed = { value: speed };
    shader.vertexShader = 'uniform float uTime;uniform float uAmp;uniform float uSpeed;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', [
      '#include <begin_vertex>',
      '#ifdef USE_INSTANCING',
      '  float wph = instanceMatrix[3].x * 0.6 + instanceMatrix[3].z * 0.6;',
      '#else',
      '  float wph = 0.0;',
      '#endif',
      '  float wsw = sin(uTime * uSpeed + wph);',
      '  float wamt = uAmp * max(position.y + 0.5, 0.0);',
      '  transformed.x += wsw * wamt;',
      '  transformed.z += cos(uTime * uSpeed * 0.75 + wph) * wamt * 0.6;'
    ].join('\n'));
    mat.userData.shader = shader;
  };
  mat.customProgramCacheKey = function () { return 'wind' + amp + '_' + speed; };
}

function initMaterials() {
  var pal = planet().pal;
  waterMats = [];
  MAT.tile = {};
  ['plain', 'forest', 'hills', 'water'].forEach(function (k) {
    var side = new THREE.MeshStandardMaterial({ color: pal[k][1], roughness: 0.95, metalness: 0.02, flatShading: true });
    var top = new THREE.MeshStandardMaterial({
      color: pal[k][0], roughness: k === 'water' ? 0.32 : 0.9,
      metalness: k === 'water' ? 0.4 : 0.03, flatShading: true,
      emissive: k === 'water' ? new THREE.Color(0x1c5aa0) : new THREE.Color(0x000000),
      emissiveIntensity: 0.2
    });
    if (k === 'water') waterMats.push(top);
    MAT.tile[k] = [side, top, top];
  });
  MAT.tree = new THREE.MeshStandardMaterial({ color: G.planetIdx === 1 ? 0x2f5560 : (G.planetIdx === 2 ? 0x3a2418 : 0x2f6b34), roughness: 0.9, flatShading: true });
  windify(MAT.tree, 0.055, 1.5);
  MAT.grass = new THREE.MeshStandardMaterial({ color: G.planetIdx === 1 ? 0xb9d2df : 0x6fae44, roughness: 1, flatShading: true });
  windify(MAT.grass, 0.16, 2.2);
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
    if (o.material && !Array.isArray(o.material)) {
      if (o.material !== MAT.gold && o.material !== MAT.tree && o.material !== MAT.grass) o.material.dispose();
    }
  });
}

function tileTopY(t) { return TERRAIN[t.terr].h * (0.9 + t.v * 0.25) - 0.55; }

function mergeIndexed(entries) {
  var pos = [], nor = [], buckets = {}, voff = 0;
  entries.forEach(function (e) {
    var g = e.geo.clone();
    if (e.m) g.applyMatrix4(e.m);
    var p = g.attributes.position.array, n = g.attributes.normal.array;
    for (var i = 0; i < p.length; i++) pos.push(p[i]);
    for (var i = 0; i < n.length; i++) nor.push(n[i]);
    var ix = g.index ? g.index.array : null;
    var groups = (g.groups && g.groups.length) ? g.groups : [{ start: 0, count: ix ? ix.length : (p.length / 3), materialIndex: 0 }];
    groups.forEach(function (gr) {
      var b = buckets[gr.materialIndex] || (buckets[gr.materialIndex] = []);
      for (var j = gr.start; j < gr.start + gr.count; j++) b.push((ix ? ix[j] : j) + voff);
    });
    voff += p.length / 3;
    g.dispose();
  });
  var out = [];
  Object.keys(buckets).forEach(function (mi) {
    var bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    bg.setIndex(buckets[mi]);
    out.push({ geo: bg, mi: parseInt(mi, 10) });
  });
  return out;
}

function worldToHex(x, z) {
  var q = (2 / 3 * x) / CFG.HEX;
  var r = (-1 / 3 * x + Math.sqrt(3) / 3 * z) / CFG.HEX;
  var s = -q - r;
  var rq = Math.round(q), rr = Math.round(r), rs = Math.round(s);
  var dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return { q: rq, r: rr };
}

function buildWorld() {
  [tileGroup, decorGroup, cityGroup, unitGroup, impGroup, lifeGroup].forEach(function (g) { if (g) clearGroup(g); });
  tileMeshes = [];
  BIRDS = []; ANIMALS = []; CLOUDS = [];
  fogDark = null; fogDim = null;

  var center = hexToWorld(G.map.starts[0].q, G.map.starts[0].r);
  G.worldCenter = center;

  tileGroup = new THREE.Group();
  lifeGroup = new THREE.Group();
  scene.add(lifeGroup);
  decorGroup = new THREE.Group();
  cityGroup = new THREE.Group();
  impGroup = new THREE.Group();
  scene.add(tileGroup); scene.add(decorGroup); scene.add(cityGroup); scene.add(impGroup);

  var base = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({ color: 0x0d1626, roughness: 1 }));
  base.rotation.x = -Math.PI / 2; base.position.y = -0.66; base.receiveShadow = true;
  tileGroup.add(base);

  var buckets = { plain: [], forest: [], hills: [], water: [] };
  var hexGeoCache = {};
  G.map.tiles.forEach(function (t) {
    var T = TERRAIN[t.terr];
    var h = T.h * (0.9 + t.v * 0.25);
    var key = h.toFixed(2);
    if (!hexGeoCache[key]) hexGeoCache[key] = new THREE.CylinderGeometry(CFG.HEX * 0.945, CFG.HEX * 0.945, h, 6, 1);
    var w = hexToWorld(t.q, t.r);
    var mtx = new THREE.Matrix4().makeTranslation(w.x - center.x, h / 2 - 0.55, w.z - center.z);
    mtx.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 6));
    buckets[t.terr].push({ geo: hexGeoCache[key], m: mtx });
  });
  Object.keys(buckets).forEach(function (k) {
    if (!buckets[k].length) return;
    mergeIndexed(buckets[k]).forEach(function (part) {
      var mesh = new THREE.Mesh(part.geo, MAT.tile[k][part.mi] || MAT.tile[k][1]);
      mesh.receiveShadow = true;
      tileGroup.add(mesh);
      tileMeshes.push(mesh);
    });
  });

  buildFogMeshes(center);
  buildDecor(center);
  buildCities(center);
  buildImprovements(center);
  buildSkyLife(center);
  syncUnits();
  refreshCameraBase();
}

/* ---------- туман ---------- */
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

/* ---------- декор: деревья, трава, камни ---------- */
function buildDecor(center) {
  var forests = [], hills = [], plains = [];
  G.map.tiles.forEach(function (t) {
    if (t.terr === 'forest') forests.push(t);
    if (t.terr === 'hills') hills.push(t);
    if (t.terr === 'plain' && !t.city) plains.push(t);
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

  // трава
  var bladeGeo = new THREE.ConeGeometry(0.075, 0.42, 4);
  var gn = plains.length * 4;
  var grass = new THREE.InstancedMesh(bladeGeo, MAT.grass, Math.max(1, gn));
  grass.count = gn;
  var gi = 0;
  plains.forEach(function (t) {
    var w = hexToWorld(t.q, t.r);
    var y = tileTopY(t);
    for (var k = 0; k < 4; k++) {
      var s = rnd(0.7, 1.25);
      pos.set(w.x - center.x + rnd(-0.95, 0.95), y + 0.21 * s, w.z - center.z + rnd(-0.95, 0.95));
      sc.set(s, s, s); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(0, 6.28));
      mtx.compose(pos, q, sc); grass.setMatrixAt(gi++, mtx);
    }
  });
  grass.instanceMatrix.needsUpdate = true;
  decorGroup.add(grass);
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

  var flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x6fd0ff, emissive: 0x1a4a70, emissiveIntensity: 0.6, side: THREE.DoubleSide }));
  flag.position.set(0.3, palH + 0.95, 0); flag.userData.dyn = 1;
  g.add(flag);
  var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5), MAT.gold);
  pole.position.set(0, palH + 0.85, 0); pole.userData.dyn = 1;
  g.add(pole);
  g.userData.flag = flag;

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

  // дым из города
  var puffs = [];
  for (var p = 0; p < 3; p++) {
    var pm = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xcfd8e6, transparent: true, opacity: 0.35, depthWrite: false }));
    pm.position.set(rnd(-0.4, 0.4), palH + 0.6, rnd(-0.4, 0.4));
    pm.userData.dyn = 1; pm.userData.ph = p / 3;
    g.add(pm); puffs.push(pm);
  }
  g.userData.smoke = puffs;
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

/* ---------- птицы, звери, облака ---------- */
function buildSkyLife(center) {
  var wingMat = new THREE.MeshStandardMaterial({ color: 0x2a3446, roughness: 0.9, side: THREE.DoubleSide });
  for (var i = 0; i < 5; i++) {
    var b = new THREE.Group();
    var wl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), wingMat);
    var wr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), wingMat);
    wl.position.x = -0.26; wr.position.x = 0.26;
    b.add(wl); b.add(wr);
    var body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), wingMat);
    b.add(body);
    b.userData = { wl: wl, wr: wr, r: rnd(4, 11), y: rnd(7, 11), a: rnd(0, 6.28), sp: rnd(0.12, 0.3) * (Math.random() < 0.5 ? -1 : 1) };
    b.position.set(0, b.userData.y, 0);
    lifeGroup.add(b);
    BIRDS.push(b);
  }

  // звери
  for (var k = 0; k < 3; k++) {
    var cands = G.map.tiles.filter(function (t) { return t.terr === 'plain' && !t.city; });
    if (!cands.length) break;
    var start = pick(cands);
    var deer = makeDeer();
    var w = hexToWorld(start.q, start.r);
    deer.position.set(w.x - center.x, tileTopY(start) + 0.02, w.z - center.z);
    deer.userData = { q: start.q, r: start.r, tx: w.x - center.x, tz: w.z - center.z, wait: rnd(0, 3), legPh: rnd(0, 6) };
    lifeGroup.add(deer);
    ANIMALS.push(deer);
  }

  // облака-тени
  var cloudMat = new THREE.MeshBasicMaterial({ map: makeRadialTex('rgba(0,0,0,0.30)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false });
  for (var c2 = 0; c2 < 3; c2++) {
    var cl = new THREE.Mesh(new THREE.PlaneGeometry(rnd(16, 26), rnd(12, 20)), cloudMat);
    cl.rotation.x = -Math.PI / 2;
    cl.position.set(rnd(-18, 18), 6.5, rnd(-16, 16));
    cl.userData = { sp: rnd(0.25, 0.6) };
    lifeGroup.add(cl);
    CLOUDS.push(cl);
  }
}

function makeDeer() {
  var g = new THREE.Group();
  var mat = new THREE.MeshStandardMaterial({ color: 0x9a6b45, roughness: 0.95, flatShading: true });
  var body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.24), mat);
  body.position.y = 0.32; body.castShadow = true; g.add(body);
  var neck = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), mat);
  neck.position.set(0.2, 0.5, 0); g.add(neck);
  var head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.13), mat);
  head.position.set(0.3, 0.6, 0); g.add(head);
  var legs = [];
  [[-0.14, 0.08], [0.14, 0.08], [-0.14, -0.08], [0.14, -0.08]].forEach(function (p) {
    var l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.06), mat);
    l.position.set(p[0], 0.12, p[1]); g.add(l); legs.push(l);
  });
  g.userData.legs = legs;
  return g;
}

function makeRadialTex(inner, outer) {
  var c = document.createElement('canvas');
  c.width = c.height = 128;
  var g = c.getContext('2d');
  var grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/* ---------- юниты ---------- */
function humanRig(u) {
  var g = new THREE.Group();
  var mine = u.side === 'me';
  var cloth = mine ? (u.type === 'settler' ? 0x62c07a : (u.type === 'scout' ? 0x8ad0ff : 0x3f86e0)) : 0xd24a4a;
  var clothMat = new THREE.MeshStandardMaterial({ color: cloth, roughness: 0.62, metalness: 0.18 });
  var skinMat = new THREE.MeshStandardMaterial({ color: 0xf0cfa8, roughness: 0.95 });
  var metalMat = new THREE.MeshStandardMaterial({ color: 0xc8d2de, roughness: 0.35, metalness: 0.75 });
  var darkMat = new THREE.MeshStandardMaterial({ color: 0x2a3446, roughness: 0.95 });

  var legL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.5, 0.17), darkMat);
  legL.position.set(-0.14, 0.25, 0); legL.castShadow = true; g.add(legL);
  var legR = legL.clone(); legR.position.x = 0.14; g.add(legR);
  var bootL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.28), darkMat);
  bootL.position.set(-0.14, 0.07, 0.05); g.add(bootL);
  var bootR = bootL.clone(); bootR.position.x = 0.14; g.add(bootR);

  var torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.32), clothMat);
  torso.position.y = 0.76; torso.castShadow = true; g.add(torso);
  var belt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.36), darkMat);
  belt.position.y = 0.54; g.add(belt);
  var shL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), metalMat);
  shL.position.set(-0.29, 0.96, 0); g.add(shL);
  var shR = shL.clone(); shR.position.x = 0.29; g.add(shR);

  var armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.12), clothMat);
  armL.position.set(-0.32, 0.74, 0); g.add(armL);
  var armR = armL.clone(); armR.position.x = 0.32; g.add(armR);

  var head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skinMat);
  head.position.y = 1.16; head.castShadow = true; g.add(head);
  var helm = new THREE.Mesh(new THREE.SphereGeometry(0.215, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), metalMat);
  helm.position.y = 1.19; g.add(helm);
  var crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.3), clothMat);
  crest.position.y = 1.38; g.add(crest);
  var visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.06), new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.4, metalness: 0.4 }));
  visor.position.set(0, 1.17, 0.17); g.add(visor);

  var cape = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.6),
    new THREE.MeshStandardMaterial({ color: cloth, roughness: 0.9, side: THREE.DoubleSide }));
  cape.position.set(0, 0.78, -0.19); g.add(cape);

  var weapon = null;
  if (u.type === 'arch') {
    weapon = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 6, 12, Math.PI * 1.2), new THREE.MeshStandardMaterial({ color: 0x8a5a2a }));
    weapon.position.set(0.4, 0.78, 0.06); weapon.rotation.y = Math.PI / 2; g.add(weapon);
  } else if (u.type === 'settler') {
    weapon = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.2), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 1 }));
    weapon.position.set(0, 0.8, -0.3); g.add(weapon);
  } else if (u.type === 'scout') {
    weapon = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), new THREE.MeshStandardMaterial({ color: 0x8a7a5a }));
    weapon.position.set(0.36, 0.62, 0); weapon.rotation.z = 0.2; g.add(weapon);
  } else {
    var shield = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 10), clothMat);
    shield.rotation.z = Math.PI / 2; shield.position.set(-0.38, 0.72, 0.06); g.add(shield);
    weapon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), metalMat);
    weapon.position.set(0.4, 0.78, 0.04); weapon.rotation.z = -0.15; g.add(weapon);
  }

  var base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.07, 14),
    new THREE.MeshStandardMaterial({ color: mine ? 0x2f6fd0 : 0xb03a3a, emissive: mine ? 0x102040 : 0x300808, emissiveIntensity: 0.8 }));
  base.position.y = 0.04; g.add(base);

  var barBg = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.22), new THREE.MeshBasicMaterial({ color: 0x0b1220 }));
  barBg.position.y = 1.7; g.add(barBg);
  var bar = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.15), new THREE.MeshBasicMaterial({ color: mine ? 0x66e08a : 0xff7a6a }));
  bar.position.set(0, 1.7, 0.012); g.add(bar);
  g.userData.bar = bar;

  g.userData.parts = {
    legL: legL, legR: legR, bootL: bootL, bootR: bootR,
    armL: armL, armR: armR, torso: torso, head: head, cape: cape, weapon: weapon, crest: crest
  };
  return g;
}

function horseRig(u) {
  var g = new THREE.Group();
  var mine = u.side === 'me';
  var hide = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.9, flatShading: true });
  var body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.42, 0.36), hide);
  body.position.y = 0.62; body.castShadow = true; g.add(body);
  var neck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.24), hide);
  neck.position.set(0.48, 0.86, 0); neck.rotation.z = -0.35; g.add(neck);
  var head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.2), hide);
  head.position.set(0.7, 1.02, 0); g.add(head);
  var tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), hide);
  tail.position.set(-0.52, 0.72, 0); tail.rotation.z = 0.4; g.add(tail);
  var legs = [];
  [[-0.34, 0.14], [0.34, 0.14], [-0.34, -0.14], [0.34, -0.14]].forEach(function (p) {
    var l = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.5, 0.11), hide);
    l.position.set(p[0], 0.26, p[1]); l.castShadow = true; g.add(l); legs.push(l);
  });

  var rider = humanRig({ type: 'inf', side: u.side });
  rider.scale.setScalar(0.8);
  rider.position.set(-0.05, 0.86, 0);
  var rp = rider.userData.parts;
  rp.legL.visible = false; rp.legR.visible = false;
  rp.bootL.visible = false; rp.bootR.visible = false;
  g.add(rider);

  var base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.07, 14),
    new THREE.MeshStandardMaterial({ color: mine ? 0x2f6fd0 : 0xb03a3a, emissive: mine ? 0x102040 : 0x300808, emissiveIntensity: 0.8 }));
  base.position.y = 0.04; g.add(base);

  var barBg = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.22), new THREE.MeshBasicMaterial({ color: 0x0b1220 }));
  barBg.position.y = 1.95; g.add(barBg);
  var bar = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.15), new THREE.MeshBasicMaterial({ color: mine ? 0x66e08a : 0xff7a6a }));
  bar.position.set(0, 1.95, 0.012); g.add(bar);
  g.userData.bar = bar;
  g.userData.parts = { horseLegs: legs, rider: rider, torso: body, legL: rider.userData.parts.legL, legR: rider.userData.parts.legR, armL: rider.userData.parts.armL, armR: rider.userData.parts.armR };
  return g;
}

function shipMesh(s) {
  var g = new THREE.Group();
  var mine = s.side === 'me';
  var wood = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.9 });
  var hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.26, 0.5), wood);
  hull.position.y = 0.16; hull.castShadow = true; g.add(hull);
  var bow = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 4), wood);
  bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.set(0.92, 0.16, 0); g.add(bow);
  var deck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.42), new THREE.MeshStandardMaterial({ color: 0x9a7a4a }));
  deck.position.y = 0.3; g.add(deck);
  var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.15, 6), wood);
  mast.position.y = 0.85; g.add(mast);
  var sail = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.7),
    new THREE.MeshStandardMaterial({ color: 0xf0ead8, roughness: 0.9, side: THREE.DoubleSide }));
  sail.position.set(0.1, 0.95, 0); g.add(sail);
  var flag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2),
    new THREE.MeshBasicMaterial({ color: mine ? 0x66e08a : 0xff7a6a, side: THREE.DoubleSide }));
  flag.position.set(0.05, 1.5, 0); g.add(flag);
  g.userData.parts = { sail: sail, flag: flag, hull: hull };
  return g;
}

function unitMesh(u) {
  if (u.type === 'cav') return horseRig(u);
  return humanRig(u);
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
    var t = G.map.map[hexKey(u.q, u.r)] || { terr: 'plain', v: 0.5 };
    m.position.set(w.x - center.x, tileTopY(t) + 0.03, w.z - center.z);
    m.rotation.y = u.face || 0;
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
    var parts = u.mesh.userData.parts || {};
    if (u.anim) {
      u.anim.t += dt / u.anim.dur;
      var k = clamp(u.anim.t, 0, 1);
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      var center = G.worldCenter;
      var fx = hexToWorld(u.anim.fq, u.anim.fr), tx = hexToWorld(u.anim.tq, u.anim.tr);
      u.mesh.position.x = (fx.x - center.x) + (tx.x - fx.x) * e;
      u.mesh.position.z = (fx.z - center.z) + (tx.z - fx.z) * e;
      var t = G.map.map[hexKey(u.anim.tq, u.anim.tr)];
      u.mesh.position.y = tileTopY(t || { terr: 'plain', v: 0.5 }) + 0.03;
      var dir = Math.atan2(tx.x - fx.x, tx.z - fx.z);
      u.face = dir;
      u.mesh.rotation.y = dir;
      if (parts.legL) {
        var ph = clock * 12;
        parts.legL.rotation.x = Math.sin(ph) * 0.75;
        parts.legR.rotation.x = -Math.sin(ph) * 0.75;
        if (parts.bootL) { parts.bootL.position.z = 0.05 + Math.sin(ph) * 0.12; parts.bootR.position.z = 0.05 - Math.sin(ph) * 0.12; }
        if (parts.armL) { parts.armL.rotation.x = -Math.sin(ph) * 0.55; parts.armR.rotation.x = Math.sin(ph) * 0.55; }
        if (parts.horseLegs) parts.horseLegs.forEach(function (l, i) { l.rotation.x = Math.sin(ph + i * 1.6) * 0.55; });
        u.mesh.position.y += Math.abs(Math.sin(ph)) * 0.05;
      }
      if (k >= 1) u.anim = null;
    } else {
      var idle = Math.sin(clock * 2 + (u.q + u.r)) * 0.012;
      if (parts.torso) parts.torso.scale.y = 1 + idle;
      if (parts.head) parts.head.position.y = 1.16 + idle * 0.6;
      if (parts.cape) parts.cape.rotation.x = -0.12 + Math.sin(clock * 1.6 + u.q) * 0.07;
      if (parts.legL && !parts.horseLegs) { parts.legL.rotation.x *= 0.86; parts.legR.rotation.x *= 0.86; }
      if (parts.armL) { parts.armL.rotation.x *= 0.86; parts.armR.rotation.x *= 0.86; }
      if (parts.weapon) parts.weapon.rotation.z = (u.type === 'inf' ? -0.15 : 0) + Math.sin(clock * 1.4 + u.r) * 0.06;
      if (u.kind === 'sea') {
        u.mesh.position.y += Math.sin(clock * 1.8 + u.q) * 0.04;
        if (parts.sail) parts.sail.rotation.y = Math.sin(clock * 1.2 + u.r) * 0.14;
        if (parts.flag) parts.flag.rotation.y = Math.sin(clock * 2.4) * 0.3;
      }
    }
    if (u.mesh.userData.bar) u.mesh.userData.bar.rotation.y = Math.PI / 4 - u.mesh.rotation.y;
    if (u.hitT > 0) {
      u.hitT -= dt;
      var s2 = 1 + Math.sin(u.hitT * 40) * 0.08;
      u.mesh.scale.set(s2, s2, s2);
      if (u.hitT <= 0) u.mesh.scale.set(1, 1, 1);
    }
  });
}

/* ---------- жизнь мира ---------- */
function tickWorld(dt) {
  if (!G || !G.worldCenter) return;
  var center = G.worldCenter;

  for (var i = 0; i < BIRDS.length; i++) {
    var b = BIRDS[i], d = b.userData;
    d.a += d.sp * dt;
    b.position.x = Math.cos(d.a) * d.r;
    b.position.z = Math.sin(d.a) * d.r;
    b.position.y = d.y + Math.sin(clock * 0.8 + i) * 0.6;
    b.rotation.y = -d.a + (d.sp > 0 ? Math.PI : 0);
    var flap = Math.sin(clock * 9 + i) * 0.7;
    d.wl.rotation.z = flap; d.wr.rotation.z = -flap;
  }

  for (var k = 0; k < ANIMALS.length; k++) {
    var a = ANIMALS[k], ua = a.userData;
    a.visible = !!G.fog.explored[hexKey(ua.q, ua.r)];
    var dx = ua.tx - a.position.x, dz = ua.tz - a.position.z;
    var dist = Math.hypot(dx, dz);
    if (dist > 0.06) {
      var sp = 0.55 * dt;
      a.position.x += dx / dist * Math.min(sp, dist);
      a.position.z += dz / dist * Math.min(sp, dist);
      a.rotation.y = Math.atan2(dx, dz);
      ua.legPh += dt * 9;
      if (a.userData.legs) a.userData.legs.forEach(function (l, li) { l.rotation.x = Math.sin(ua.legPh + li * 1.6) * 0.5; });
    } else {
      ua.wait -= dt;
      if (ua.wait <= 0) {
        ua.wait = rnd(1.5, 4);
        var nbs = NB.map(function (d2) { return G.map.map[hexKey(ua.q + d2[0], ua.r + d2[1])]; })
          .filter(function (t) { return t && !TERRAIN[t.terr].water && !t.city; });
        if (nbs.length) {
          var nt = pick(nbs);
          ua.q = nt.q; ua.r = nt.r;
          var w = hexToWorld(nt.q, nt.r);
          ua.tx = w.x - center.x + rnd(-0.4, 0.4);
          ua.tz = w.z - center.z + rnd(-0.4, 0.4);
        }
      }
    }
  }

  for (var c = 0; c < CLOUDS.length; c++) {
    var cl = CLOUDS[c];
    cl.position.x += cl.userData.sp * dt;
    if (cl.position.x > 26) cl.position.x = -26;
  }

  // дым из городов и флаги
  for (var ci = 0; ci < G.cities.length; ci++) {
    var city = G.cities[ci];
    if (!city.mesh) continue;
    var smoke = city.mesh.userData.smoke;
    if (smoke) {
      for (var s = 0; s < smoke.length; s++) {
        var p = smoke[s];
        p.userData.ph = (p.userData.ph + dt * 0.22) % 1;
        var t2 = p.userData.ph;
        p.position.y = 1.4 + t2 * 3.0;
        p.scale.setScalar(0.5 + t2 * 1.9);
        p.material.opacity = 0.32 * (1 - t2);
      }
    }
    if (city.mesh.userData.flag) {
      city.mesh.userData.flag.rotation.y = Math.sin(clock * 2.2 + city.id) * 0.4;
      city.mesh.userData.flag.scale.x = 1 + Math.sin(clock * 3.1 + city.id) * 0.06;
    }
  }

  if (MAT.tree.userData.shader) MAT.tree.userData.shader.uniforms.uTime.value = clock;
  if (MAT.grass.userData.shader) MAT.grass.userData.shader.uniforms.uTime.value = clock;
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
      new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 6;
    ring.position.set(w.x - center.x, tileTopY(t) + 0.06, w.z - center.z);
    hlGroup.add(ring);
  });
  var sw = hexToWorld(selUnit.q, selUnit.r);
  var st = G.map.map[hexKey(selUnit.q, selUnit.r)] || { terr: 'plain', v: 0.5 };
  var sel = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.14, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd479, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }));
  sel.rotation.x = -Math.PI / 2; sel.rotation.z = Math.PI / 6;
  sel.position.set(sw.x - center.x, tileTopY(st) + 0.09, sw.z - center.z);
  hlGroup.add(sel);
  scene.add(hlGroup);
}

/* ---------- подписи ---------- */
function ensureLabels() {
  if (labelEls.ready) return;
  labelEls.ready = 1;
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
    var p = project(new THREE.Vector3(w.x - center.x, 4.4 + G.era * 0.3, w.z - center.z));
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
  var ray = raycaster.ray;
  var plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  var hit = new THREE.Vector3();
  var best = null, bestY = -1e9;
  for (var i = 0; i < G.map.tiles.length; i++) {
    var t = G.map.tiles[i];
    var top = tileTopY(t);
    plane.constant = -top;
    if (!ray.intersectPlane(plane, hit)) continue;
    var h = worldToHex(hit.x + G.worldCenter.x, hit.z + G.worldCenter.z);
    if (h.q === t.q && h.r === t.r && top > bestY) { bestY = top; best = t; }
  }
  return best;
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
  target.hitT = 0.25;
  floatAt(target.mesh.position.clone().setY(target.mesh.position.y + 2.0), '−' + dmg, '#ff9a9a');
}
