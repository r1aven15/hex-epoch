/* ================= ЭПОХИ — ядро ================= */
var CFG = { W: 12, H: 9, TURNS: 40, HEX: 2.0, CITY_COL: 6, CITY_ROW: 4, ERA_LEN: 12, MIN_ERA: 6, ERA_SCI: 45 };

var TERRAIN = {
  plain:  { name: 'Равнина', top: 0x7fb84e, side: 0x557a35, h: 0.34, food: 2, wood: 0, gold: 0, iron: 0 },
  forest: { name: 'Лес',     top: 0x2f6b3a, side: 0x1e4a28, h: 0.44, food: 1, wood: 2, gold: 0, iron: 0 },
  hills:  { name: 'Холмы',   top: 0x8a7c56, side: 0x5e5439, h: 1.05, food: 0, wood: 0, gold: 0, iron: 1, def: 0.3 },
  water:  { name: 'Вода',    top: 0x2f6fb5, side: 0x1a4270, h: 0.16, food: 1, wood: 0, gold: 0, iron: 0, water: 1 }
};

var BUILD = {
  farm:     { name: 'Ферма',      icon: '🌾', cost: { wood: 25 },          out: { food: 4 },           desc: 'Кормит империю и растит население' },
  sawmill:  { name: 'Лесопилка',  icon: '🪵', cost: { wood: 15, gold: 15 }, out: { wood: 4 },           desc: 'Древесина для построек' },
  market:   { name: 'Рынок',      icon: '💰', cost: { wood: 30 },          out: { gold: 4 },           desc: 'Золото на наёмников и подарки' },
  library:  { name: 'Библиотека', icon: '📚', cost: { wood: 35, gold: 25 }, out: { sci: 4 }, unique: 1,  desc: 'Наука ускоряет смену эпох' },
  mine:     { name: 'Шахта',      icon: '⛏',  cost: { wood: 50, gold: 40 }, out: { iron: 3 }, unique: 1, era: 3, desc: 'Железо для конницы и чудес' },
  barracks: { name: 'Казармы',    icon: '🛡',  cost: { wood: 40, gold: 30 }, out: { def: 5, gold: 1 }, unique: 1, desc: 'Защита города и дешёвые войска' },
  walls:    { name: 'Стены',      icon: '🧱', cost: { wood: 55 },          out: { def: 8 }, unique: 1,   desc: 'Держат осаду рейдеров' },
  temple:   { name: 'Храм',       icon: '⛩',  cost: { wood: 35, gold: 45 }, out: { sci: 2, mood: 1 }, unique: 1, desc: 'Наука и добрые соседи' }
};
var BUILD_KEYS = ['farm', 'sawmill', 'market', 'library', 'mine', 'barracks', 'walls', 'temple'];
var LVL_MUL = [0, 1, 2.2, 3.6, 5.2];
var LVL_COST = [0, 1, 1.9, 3.2, 5.0];

var WONDERS = [
  { id: 'pyramids',  name: 'Пирамиды',            icon: '🔺', cost: { wood: 150, gold: 100 }, desc: '+50% еды навсегда',        aiRate: 3.0 },
  { id: 'library',   name: 'Великая библиотека',  icon: '📜', cost: { wood: 120, sci: 120 },  desc: '+60% науки навсегда',      aiRate: 2.7 },
  { id: 'colosseum', name: 'Колизей',             icon: '🏛', cost: { gold: 200, wood: 120 }, desc: '+2 настроения, +4 защиты', aiRate: 2.9 }
];

var DECREES = [
  { id: 'barn',    name: 'Амбары',          icon: '🌾', desc: '+30% еды' },
  { id: 'saw',     name: 'Пилорамы',        icon: '🪵', desc: '+30% дерева' },
  { id: 'mint',    name: 'Монетный двор',   icon: '💰', desc: '+30% золота' },
  { id: 'acad',    name: 'Академия',        icon: '📚', desc: '+30% науки' },
  { id: 'wallaw',  name: 'Закон стен',      icon: '🧱', desc: '+6 защиты города' },
  { id: 'roads',   name: 'Каменные дороги', icon: '🛣', desc: '+1 движение войск' },
  { id: 'trade',   name: 'Торговый союз',   icon: '🤝', desc: '+3 золота за каждый пакт' },
  { id: 'levy',    name: 'Дружина',         icon: '⚔️', desc: 'Войска дешевле на 25%' },
  { id: 'mason',   name: 'Каменотёсы',      icon: '⛏', desc: 'Постройки дешевле на 20%' },
  { id: 'harvest', name: 'Богатый урожай',  icon: '🌽', desc: '+2 еды за каждую ферму' },
  { id: 'smith',   name: 'Кузнецы',         icon: '🔨', desc: '+2 к атаке войск' },
  { id: 'watch',   name: 'Дозоры',          icon: '👁', desc: '+3 к защите войск' },
  { id: 'caravan', name: 'Караваны',        icon: '🐫', desc: '+2 золота за каждый рынок' },
  { id: 'scribe',  name: 'Писцы',           icon: '✒️', desc: '+2 науки за библиотеку' },
  { id: 'herd',    name: 'Скотоводы',       icon: '🐑', desc: '+1 еды за каждую равнину' },
  { id: 'miner',   name: 'Рудокопы',        icon: '⛰', desc: '+2 железа за шахту' },
  { id: 'rite',    name: 'Обряд',           icon: '⛩', desc: '+1 настроение соседей' },
  { id: 'tactic',  name: 'Тактика',         icon: '🎯', desc: '+40% урона с холмов' }
];
var DEC_BY_ID = {};
DECREES.forEach(function (d) { DEC_BY_ID[d.id] = d; });

var EVENTS = [
  { t: 'Караван из-за моря', d: 'Купцы предлагают выбор даров.', o: [
    { l: 'Взять золото', e: 'gold', v: 45 }, { l: 'Взять древесину', e: 'wood', v: 45 }, { l: 'Взять знания', e: 'sci', v: 14 } ] },
  { t: 'Переселенцы', d: 'К городу подошли семьи и просят земли.', o: [
    { l: 'Принять: +1 население, −12 еды', e: 'pop' }, { l: 'Отправить дальше: +20 золота', e: 'gold', v: 20 } ] },
  { t: 'Лесной пожар', d: 'Горит окраина леса.', o: [
    { l: 'Тушить: −25 золота', e: 'gold', v: -25 }, { l: 'Пусть горит: −25 дерева, +10 еды (пепел)', e: 'burn' } ] },
  { t: 'Находка руды', d: 'Разведчики нашли жилу.', o: [
    { l: 'Добыть: +12 железа', e: 'iron', v: 12 }, { l: 'Продать: +35 золота', e: 'gold', v: 35 } ] },
  { t: 'Эпидемия', d: 'В городе хворь.', o: [
    { l: 'Лечить: −40 золота', e: 'gold', v: -40 }, { l: 'Переждать: −15 еды', e: 'food', v: -15 } ] },
  { t: 'Странник-мудрец', d: 'Старик просит ночлег и рассказывает о звёздах.', o: [
    { l: 'Слушать: +25 науки', e: 'sci', v: 25 }, { l: 'Дать кров: +1 настроение', e: 'mood', v: 1 } ] },
  { t: 'Наёмники', d: 'Отряд предлагает службу.', o: [
    { l: 'Нанять за 45 золота', e: 'merc' }, { l: 'Отказаться: +10 науки', e: 'sci', v: 10 } ] },
  { t: 'Наводнение', d: 'Река вышла из берегов.', o: [
    { l: 'Ремонт: −30 дерева', e: 'wood', v: -30 }, { l: 'Пострадало здание (−1 уровень)', e: 'flood' } ] },
  { t: 'Праздник урожая', d: 'Народ хочет гулять.', o: [
    { l: 'Устроить: −20 еды, +2 настроения', e: 'feast' }, { l: 'Отменить: +10 науки', e: 'sci', v: 10 } ] },
  { t: 'Дозор на горизонте', d: 'Замечены чужие отряды.', o: [
    { l: 'Укрепиться: +6 защиты города', e: 'def', v: 6 }, { l: 'Заплатить: −30 золота, уйдут', e: 'gold', v: -30 } ] },
  { t: 'Забытый склад', d: 'В подвале нашли запасы.', o: [
    { l: 'Открыть: +30 дерева, +20 еды', e: 'stash' }, { l: 'Продать: +40 золота', e: 'gold', v: 40 } ] },
  { t: 'Мастер-каменщик', d: 'Просит работу и славу.', o: [
    { l: 'Нанять: −30 золота, +1 уровень здания', e: 'mason' }, { l: 'Отпустить: +15 науки', e: 'sci', v: 15 } ] }
];

var LEADERS = [
  { name: 'Хан Таргун', icon: '🐺', trait: 'warrior', desc: 'Уважает силу. Слабых грабит.' },
  { name: 'Царица Мира', icon: '🌊', trait: 'trader', desc: 'Ценит золото и договоры.' }
];

var ERAS = [
  { n: 'КАМЕНЬ', sub: 'Каменный век', col: '#a8a29a' },
  { n: 'БРОНЗА', sub: 'Бронзовый век', col: '#d09a55' },
  { n: 'ЖЕЛЕЗО', sub: 'Железный век', col: '#9fb6cc' },
  { n: 'ПАР',    sub: 'Век пара',     col: '#ffcf6a' }
];

/* ---------- helpers ---------- */
function $(id) { return document.getElementById(id); }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function ri(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function fmt(n) { n = Math.round(n); return n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(n); }
function hexKey(q, r) { return q + ',' + r; }
var NB = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
function hexDist(a, b) { var dq = a.q - b.q, dr = a.r - b.r; return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; }
function hexToWorld(q, r) { return { x: CFG.HEX * 1.5 * q, z: CFG.HEX * Math.sqrt(3) * (r + q / 2) }; }

/* ---------- карта ---------- */
function cityHex() { return { q: CFG.CITY_COL, r: CFG.CITY_ROW - Math.floor(CFG.CITY_COL / 2) }; }

function generateMap() {
  var tiles = [], map = {};
  for (var col = 0; col < CFG.W; col++) {
    for (var row = 0; row < CFG.H; row++) {
      var q = col, r = row - Math.floor(col / 2);
      var t = { q: q, r: r, terr: 'plain', v: Math.random() };
      tiles.push(t); map[hexKey(q, r)] = t;
    }
  }
  var city = cityHex();
  function far(t) { return hexDist(t, city) > 2; }
  function blob(terr, size) {
    var starts = tiles.filter(far);
    var cur = pick(starts), placed = 0, guard = 0;
    while (placed < size && guard++ < 500) {
      if (cur && cur.terr === 'plain' && !cur.city) { cur.terr = terr; placed++; }
      var nbs = NB.map(function (d) { return map[hexKey(cur.q + d[0], cur.r + d[1])]; }).filter(Boolean);
      cur = (nbs.length && Math.random() < 0.85) ? pick(nbs) : pick(starts);
    }
  }
  blob('forest', 24); blob('forest', 12);
  blob('hills', 12); blob('hills', 8);
  blob('water', 9);
  var ct = map[hexKey(city.q, city.r)];
  ct.terr = 'plain'; ct.city = true;
  NB.forEach(function (d) {
    var n = map[hexKey(city.q + d[0], city.r + d[1])];
    if (n && n.terr === 'water') n.terr = 'plain';
  });
  var foeA = { q: 1, r: (CFG.H - 2) - Math.floor(1 / 2) };
  var foeB = { q: CFG.W - 2, r: 1 - Math.floor((CFG.W - 2) / 2) };
  [foeA, foeB].forEach(function (f) {
    var t = map[hexKey(f.q, f.r)];
    if (t) { t.terr = 'plain'; t.city = 'foe'; }
  });
  return { tiles: tiles, map: map, city: city, foes: [foeA, foeB] };
}

/* ---------- состояние ---------- */
var G = null;

function newGame() {
  var m = generateMap();
  G = {
    turn: 1, era: 1, eraStart: 1, eraProg: 0,
    res: { food: 30, wood: 45, gold: 30, sci: 0, iron: 0 },
    pop: 1, foodStore: 0,
    cityHp: 20, cityMaxBonus: 0,
    slots: [],
    units: [],
    raiders: [],
    decrees: [],
    wb: {}, aw: { pyramids: 0, library: 0, colosseum: 0 },
    ai: [
      { name: LEADERS[0].name, icon: LEADERS[0].icon, trait: 'warrior', mood: 5, power: 1, peace: 0, gold: 0 },
      { name: LEADERS[1].name, icon: LEADERS[1].icon, trait: 'trader', mood: 5, power: 1, peace: 0, gold: 0 }
    ],
    log: [], over: false, paused: false,
    map: m, modalQ: [], nextEvent: 4, nextDecree: 5,
    raidTimer: 6, spawned: 0
  };
  for (var i = 0; i < 8; i++) G.slots.push({ type: null, lvl: 0 });
  G.units.push(makeUnit('inf', cityHex().q, cityHex().r - 1));
  log('Эпоха началась. Строй город и переживи 40 ходов.');
  return G;
}

function log(s) {
  G.log.unshift('Х' + G.turn + ' · ' + s);
  if (G.log.length > 40) G.log.pop();
}

/* ---------- three ---------- */
var renderer, scene, camera, raycaster = null, clock = 0;
var camTarget = new THREE.Vector3(0, 0, 0);
var camZoom = 1, camBase = 30;
var tileMeshes = [], tileGroup = null, decorGroup = null, cityGroup = null, foeGroups = [], unitGroup = null, fxGroup = null;
var waterMats = [], labelEls = {};

function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setClearColor(0x000000, 0);

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b1424, 70, 150);

  camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.1, 600);
  camera.position.set(34, 42, 34);
  camera.lookAt(0, 0, 0);

  var hemi = new THREE.HemisphereLight(0xa9c8ff, 0x24301e, 0.62);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffe9c2, 1.18);
  sun.position.set(28, 46, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  var sc = sun.shadow.camera;
  sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 140;
  sun.shadow.bias = -0.0012;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0x3a4f6e, 0.28));

  raycaster = new THREE.Raycaster();
  window.addEventListener('resize', onResize);
  onResize();
}

function onResize() {
  if (!renderer) return;
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  fitCamera();
}

function fitCamera() {
  var w = window.innerWidth, h = window.innerHeight;
  var aspect = w / h;
  var half = camBase / camZoom;
  var vh = half, vw = half * aspect;
  if (aspect < 1.25) { vw = half * 1.25; vh = vw / aspect; }
  camera.left = -vw; camera.right = vw;
  camera.top = vh; camera.bottom = -vh;
  camera.updateProjectionMatrix();
}

function render() {
  requestAnimationFrame(render);
  clock += 0.016;
  if (waterMats.length) {
    for (var i = 0; i < waterMats.length; i++) {
      var mm = waterMats[i];
      mm.emissiveIntensity = 0.22 + 0.12 * Math.sin(clock * 1.6 + i);
    }
  }
  if (cityGroup) cityGroup.position.y = Math.sin(clock * 1.2) * 0.02;
  camera.lookAt(camTarget);
  updateLabels();
  renderer.render(scene, camera);
}

/* ---------- камера: перетаскивание и зум ---------- */
var drag = null, pointers = {};
function setupControls() {
  var c = $('c');
  c.addEventListener('pointerdown', function (e) {
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (Object.keys(pointers).length === 1) drag = { x: e.clientX, y: e.clientY, moved: 0, t: Date.now() };
    c.setPointerCapture(e.pointerId);
  });
  c.addEventListener('pointermove', function (e) {
    if (!pointers[e.pointerId]) return;
    var n = Object.keys(pointers).length;
    var prev = pointers[e.pointerId];
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (n >= 2) {
      var ids = Object.keys(pointers);
      var a = pointers[ids[0]], b = pointers[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchD) camZoom = clamp(camZoom * (d / pinchD), 0.6, 2.6);
      pinchD = d; fitCamera();
      return;
    }
    if (drag) {
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      var k = 0.045 / camZoom * (window.innerHeight / 700);
      camTarget.x -= (dx * 0.7 + dy * 0.7) * k;
      camTarget.z -= (dy * 0.7 - dx * 0.7) * k;
      camTarget.x = clamp(camTarget.x, -26, 26);
      camTarget.z = clamp(camTarget.z, -22, 22);
    }
  });
  function up(e) {
    if (pointers[e.pointerId]) delete pointers[e.pointerId];
    if (Object.keys(pointers).length < 2) pinchD = 0;
    if (drag && drag.moved < 12 && Date.now() - drag.t < 600) {
      handleTap(e.clientX, e.clientY);
    }
    if (Object.keys(pointers).length === 0) drag = null;
  }
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', function (e) {
    e.preventDefault();
    camZoom = clamp(camZoom * (e.deltaY > 0 ? 0.92 : 1.08), 0.6, 2.6);
    fitCamera();
  }, { passive: false });
}
var pinchD = 0;

function refreshCameraBase() {
  camTarget.set(0, 0, 0);
  camBase = 13.6;
  fitCamera();
}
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
  MAT.rock = new THREE.MeshStandardMaterial({ color: 0x6f6a5c, roughness: 1, flatShading: true });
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
  cityGroup.scale.setScalar(1.18);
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
  var p1 = project(new THREE.Vector3(cw.x - center.x, 3.4 + G.era * 0.35, cw.z - center.z));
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
/* ================= ЭПОХИ — правила ================= */

var UNITS = {
  inf:  { name: 'Пехотинец', icon: '🛡', cost: { gold: 40 }, atk: 5, def: 5, hp: 12, mp: 2, range: 1 },
  arch: { name: 'Лучник',    icon: '🏹', cost: { gold: 55, wood: 20 }, atk: 7, def: 3, hp: 10, mp: 2, range: 2 },
  cav:  { name: 'Конница',   icon: '🐎', cost: { gold: 70, iron: 20 }, atk: 9, def: 4, hp: 14, mp: 3, range: 1 }
};

function cityMaxHp() {
  var m = mods();
  var def = 0;
  G.slots.forEach(function (s) { if (s.type && BUILD[s.type].out.def) def += BUILD[s.type].out.def * LVL_MUL[s.lvl]; });
  return Math.round(20 + def * 0.7 + m.defFlat);
}

function mods() {
  var m = {
    foodMult: 1, woodMult: 1, goldMult: 1, sciMult: 1, defFlat: 0, moveFlat: 0, pactGold: 0,
    unitCost: 1, buildCost: 1, farmBonus: 0, marketBonus: 0, libBonus: 0, plainBonus: 0,
    mineBonus: 0, moodFlat: 0, atkFlat: 0, unitDef: 0, hillAtk: 1
  };
  var has = {};
  G.decrees.forEach(function (id) { has[id] = 1; });
  if (has.barn) m.foodMult *= 1.3;
  if (has.saw) m.woodMult *= 1.3;
  if (has.mint) m.goldMult *= 1.3;
  if (has.acad) m.sciMult *= 1.3;
  if (has.wallaw) m.defFlat += 6;
  if (has.roads) m.moveFlat += 1;
  if (has.trade) m.pactGold += 3;
  if (has.levy) m.unitCost *= 0.75;
  if (has.mason) m.buildCost *= 0.8;
  if (has.harvest) m.farmBonus += 2;
  if (has.smith) m.atkFlat += 2;
  if (has.watch) m.unitDef += 3;
  if (has.caravan) m.marketBonus += 2;
  if (has.scribe) m.libBonus += 2;
  if (has.herd) m.plainBonus += 1;
  if (has.miner) m.mineBonus += 2;
  if (has.rite) m.moodFlat += 1;
  if (has.tactic) m.hillAtk = 1.4;
  if (G.wb.pyramids) m.foodMult *= 1.5;
  if (G.wb.library) m.sciMult *= 1.6;
  if (G.wb.colosseum) { m.moodFlat += 2; m.defFlat += 4; }
  return m;
}

function tilesInRange(q, r, rad) {
  var out = [];
  for (var dq = -rad; dq <= rad; dq++) {
    for (var dr = Math.max(-rad, -dq - rad); dr <= Math.min(rad, -dq + rad); dr++) {
      var t = G.map.map[hexKey(q + dq, r + dr)];
      if (t) out.push(t);
    }
  }
  return out;
}

function yieldsPerTurn() {
  var m = mods();
  var y = { food: 2, wood: 2, gold: 2, sci: 1, iron: 0 };
  var rad = 2;
  tilesInRange(G.map.city.q, G.map.city.r, rad).forEach(function (t) {
    var T = TERRAIN[t.terr];
    y.food += T.food; y.wood += T.wood;
    if (G.era >= 3) y.iron += T.iron;
    if (t.terr === 'plain') y.food += m.plainBonus;
  });
  G.slots.forEach(function (s) {
    if (!s.type) return;
    var B = BUILD[s.type], mul = LVL_MUL[s.lvl];
    for (var k in B.out) {
      var v = B.out[k] * mul;
      if (k === 'food') y.food += v;
      else if (k === 'wood') y.wood += v;
      else if (k === 'gold') y.gold += v;
      else if (k === 'sci') y.sci += v;
      else if (k === 'iron') y.iron += v;
    }
    if (s.type === 'farm') y.food += m.farmBonus * s.lvl;
    if (s.type === 'market') y.gold += m.marketBonus * s.lvl;
    if (s.type === 'library') y.sci += m.libBonus * s.lvl;
    if (s.type === 'mine') y.iron += m.mineBonus * s.lvl;
  });
  var popBonus = 1 + (G.pop - 1) * 0.05;
  y.food *= m.foodMult * popBonus;
  y.food -= G.pop * 1.6;
  y.wood *= m.woodMult * popBonus;
  y.gold *= m.goldMult * popBonus;
  y.sci *= m.sciMult * popBonus;
  y.iron *= popBonus;
  if (G.era < 3) y.iron = 0;
  return y;
}

/* ---------- ресурсы ---------- */
function canAfford(cost) {
  for (var k in cost) if ((G.res[k] || 0) < cost[k]) return false;
  return true;
}
function pay(cost) {
  for (var k in cost) G.res[k] -= cost[k];
}
function costText(cost) {
  var ic = { food: '🌾', wood: '🪵', gold: '💰', sci: '📚', iron: '⛏' };
  var out = [];
  for (var k in cost) out.push(ic[k] + Math.round(cost[k]));
  return out.join(' ');
}
function scaledCost(base, mult) {
  var o = {};
  for (var k in base) o[k] = Math.round(base[k] * mult);
  return o;
}
function buildCostFor(type, lvl) {
  var m = mods();
  var base = BUILD[type].cost;
  var mult = (lvl === 0 ? 1 : LVL_COST[lvl] * 0.85);
  return scaledCost(base, mult * m.buildCost);
}
function unitCost(type) {
  var m = mods();
  var c = {};
  for (var k in UNITS[type].cost) c[k] = Math.round(UNITS[type].cost[k] * m.unitCost);
  return c;
}

/* ---------- город ---------- */
function buildInSlot(i, type) {
  var s = G.slots[i];
  if (s.type) return false;
  var B = BUILD[type];
  if (B.era && G.era < B.era) { toast('⛔ ' + B.name + ' откроется в эпохе «' + ERAS[B.era - 1].n + '»'); return false; }
  if (B.unique && G.slots.some(function (x) { return x.type === type; })) { toast('Такое здание уже есть'); return false; }
  var cost = buildCostFor(type, 0);
  if (!canAfford(cost)) { toast('Не хватает: ' + costText(cost)); return false; }
  pay(cost);
  s.type = type; s.lvl = 1;
  log('Построено: ' + B.name);
  toast('🏗 ' + B.icon + ' ' + B.name + ' построен');
  refreshWorld(); refreshSheet();
  return true;
}

function upgradeSlot(i) {
  var s = G.slots[i];
  if (!s.type) return false;
  if (s.lvl >= G.era) { toast('⛔ Уровень ограничен эпохой (' + G.era + ')'); return false; }
  var cost = buildCostFor(s.type, s.lvl);
  if (!canAfford(cost)) { toast('Не хватает: ' + costText(cost)); return false; }
  pay(cost);
  s.lvl++;
  log('Улучшено: ' + BUILD[s.type].name + ' → ' + s.lvl);
  toast('⬆️ ' + BUILD[s.type].icon + ' ' + BUILD[s.type].name + ' ур.' + s.lvl);
  refreshWorld(); refreshSheet();
  return true;
}

/* ---------- войска ---------- */
function makeUnit(type, q, r) {
  var U = UNITS[type];
  return { type: type, side: 'me', q: q, r: r, hp: U.hp, maxHp: U.hp, mp: U.mp };
}
function unitMp(u) { return UNITS[u.type].mp + mods().moveFlat; }
function unitAtk(u) { return UNITS[u.type].atk + mods().atkFlat; }
function unitDef(u) { return UNITS[u.type].def + mods().unitDef; }

function freeAdjacent(q, r) {
  for (var i = 0; i < NB.length; i++) {
    var t = G.map.map[hexKey(q + NB[i][0], r + NB[i][1])];
    if (t && !TERRAIN[t.terr].water && !unitAt(t.q, t.r) && !t.city) return t;
  }
  return null;
}

function recruit(type) {
  if (G.units.length >= 6) { toast('Максимум 6 отрядов'); return false; }
  var cost = unitCost(type);
  if (!canAfford(cost)) { toast('Не хватает: ' + costText(cost)); return false; }
  var spot = freeAdjacent(G.map.city.q, G.map.city.r);
  if (!spot) { toast('Нет свободной клетки у города'); return false; }
  pay(cost);
  var u = makeUnit(type, spot.q, spot.r);
  G.units.push(u);
  log('Нанят: ' + UNITS[type].name);
  toast('⚔️ ' + UNITS[type].icon + ' ' + UNITS[type].name + ' в строю');
  refreshWorld(); refreshSheet();
  return true;
}

function reachable(u) {
  var start = G.map.map[hexKey(u.q, u.r)];
  var seen = {}; seen[hexKey(u.q, u.r)] = 0;
  var q = [start], out = [];
  while (q.length) {
    var cur = q.shift();
    var d = seen[hexKey(cur.q, cur.r)];
    if (d >= u.mp) continue;
    for (var i = 0; i < NB.length; i++) {
      var n = G.map.map[hexKey(cur.q + NB[i][0], cur.r + NB[i][1])];
      if (!n || TERRAIN[n.terr].water) continue;
      var k = hexKey(n.q, n.r);
      if (seen[k] !== undefined) continue;
      if (unitAt(n.q, n.r)) continue;
      seen[k] = d + 1;
      out.push(n); q.push(n);
    }
  }
  return out;
}

function moveUnit(u, t) {
  u.q = t.q; u.r = t.r;
  u.mp = 0;
  selUnit = null;
  drawHighlights();
  syncUnits();
}

function attack(a, b) {
  var def = b.side === 'me' ? unitDef(b) : b.def;
  var bt = G.map.map[hexKey(b.q, b.r)];
  if (bt && bt.terr === 'hills') def *= 1.3;
  var atk = a.side === 'me' ? unitAtk(a) : a.atk;
  if (a.side === 'me') {
    var at = G.map.map[hexKey(a.q, a.r)];
    if (at && at.terr === 'hills') atk *= mods().hillAtk;
  }
  var dmg = Math.max(1, Math.round(atk * 1.25 - def * 0.45));
  b.hp -= dmg;
  a.mp = 0;
  spawnFx(b, dmg);
  if (b.hp <= 0) {
    if (b.side === 'me') {
      G.units = G.units.filter(function (x) { return x !== b; });
      toast('💀 Отряд погиб');
    } else {
      G.raiders = G.raiders.filter(function (x) { return x !== b; });
      G.res.gold += 25;
      toast('☠️ Рейдер уничтожен · +25 💰');
      log('Уничтожен рейдер');
    }
  }
  syncUnits();
}

function spawnFx(target, dmg) {
  if (!target.mesh) return;
  var el = document.createElement('div');
  el.className = 'lbl foe';
  el.textContent = '−' + dmg;
  el.style.transition = 'transform .6s ease-out, opacity .6s';
  $('labels').appendChild(el);
  var p = project(target.mesh.position.clone().setY(target.mesh.position.y + 1.5));
  el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  requestAnimationFrame(function () { el.style.transform = 'translate(-50%,-160%)'; el.style.opacity = '0'; });
  setTimeout(function () { el.remove(); }, 700);
}

/* ---------- рейдеры ---------- */
function spawnRaid(n) {
  for (var i = 0; i < n; i++) {
    var cands = G.map.tiles.filter(function (t) {
      return !TERRAIN[t.terr].water && !t.city && !unitAt(t.q, t.r) && hexDist(t, G.map.city) >= 4;
    });
    if (!cands.length) return;
    var t = pick(cands);
    var hp = 10 + G.era * 3;
    G.raiders.push({ type: 'raid', side: 'foe', q: t.q, r: t.r, hp: hp, maxHp: hp, atk: 4 + G.era, def: 3 + G.era });
  }
  toast('🏴 На горизонте рейдеры!');
  log('Появились рейдеры');
}

function raidersTick() {
  G.raiders.forEach(function (r) {
    var city = G.map.city;
    var d = hexDist(r, city);
    if (d <= 1) {
      var dmg = Math.max(1, Math.round(r.atk - cityMaxHp() * 0.04));
      G.cityHp -= dmg;
      if (G.cityHp <= 0) {
        G.cityHp = Math.round(cityMaxHp() * 0.5);
        var lost = {};
        ['food', 'wood', 'gold'].forEach(function (k) { var v = Math.floor(G.res[k] * 0.3); G.res[k] -= v; });
        toast('🔥 Город разграблен! Потеряно 30% запасов');
        log('Город разграблен');
      }
      return;
    }
    // атакует ближайший отряд
    var near = null;
    G.units.forEach(function (u) { if (hexDist(r, u) <= 1) near = u; });
    if (near) { attack(r, near); return; }
    // шаг к городу
    var best = null, bd = 999;
    NB.forEach(function (d2) {
      var t = G.map.map[hexKey(r.q + d2[0], r.r + d2[1])];
      if (!t || TERRAIN[t.terr].water) return;
      if (unitAt(t.q, t.r)) return;
      var dd = hexDist(t, city);
      if (dd < bd) { bd = dd; best = t; }
    });
    if (best) { r.q = best.q; r.r = best.r; }
  });
  G.raiders = G.raiders.filter(function (r) { return r.hp > 0; });
}

/* ---------- ИИ ---------- */
function aiTurn() {
  var m = mods();
  G.ai.forEach(function (a) {
    a.power += 0.45 + G.era * 0.22;
    a.mood = clamp(a.mood + (a.mood < 5 ? 0.12 : -0.06), 0, 10);
    if (a.peace > 0) { a.peace--; G.res.gold += 2 + m.pactGold; }
    if (a.mood <= 2 && Math.random() < 0.3) spawnRaid(1);
  });
  if (G.ai[0].mood <= 3 && G.ai[1].mood <= 3 && Math.random() < 0.25) spawnRaid(1);
}

function aiWondersTick() {
  WONDERS.forEach(function (w) {
    if (G.wb[w.id] || G.aiWon && G.aiWon[w.id]) return;
    G.aw[w.id] = (G.aw[w.id] || 0) + w.aiRate;
    if (G.aw[w.id] >= 100) {
      G.aiWon = G.aiWon || {};
      G.aiWon[w.id] = 1;
      G.ai[0].power += 3;
      toast('🏴 Соседи построили «' + w.name + '» — упущено!');
      log('Соседи построили ' + w.name);
    }
  });
}

function buildWonder(id) {
  var w = null;
  WONDERS.forEach(function (x) { if (x.id === id) w = x; });
  if (!w) return;
  if (G.wb[id]) { toast('Уже построено'); return; }
  if (G.aiWon && G.aiWon[id]) { toast('Уже построили соседи'); return; }
  if (!canAfford(w.cost)) { toast('Не хватает: ' + costText(w.cost)); return; }
  pay(w.cost);
  G.wb[id] = 1;
  toast('🏆 Чудо света: ' + w.name + '!');
  log('Построено чудо: ' + w.name);
  refreshWorld(); refreshSheet();
}

/* ---------- ход ---------- */
function endTurn() {
  if (!G || G.over || modalOpen) return;
  var y = yieldsPerTurn();
  G.res.food += y.food; G.res.wood += y.wood; G.res.gold += y.gold;
  G.res.sci += y.sci; G.res.iron += y.iron;

  if (y.food > 0) {
    G.foodStore += y.food;
    if (G.foodStore >= 30 + G.pop * 12) {
      G.foodStore = 0; G.pop++;
      toast('👥 Население выросло: ' + G.pop);
      log('Население ' + G.pop);
    }
  } else if (G.res.food <= 0 && G.pop > 1) {
    G.pop--;
    toast('⚠️ Голод: население упало до ' + G.pop);
    log('Голод, население ' + G.pop);
  }
  G.eraProg += y.sci;
  G.cityHp = Math.min(cityMaxHp(), G.cityHp + 2);

  G.units.forEach(function (u) { u.mp = unitMp(u); });
  raidersTick();
  aiTurn();
  aiWondersTick();

  G.turn++;

  if (G.turn >= 8 && G.turn % 6 === 0) spawnRaid(1 + (G.era >= 3 ? 1 : 0));

  var sinceEra = G.turn - G.eraStart;
  if (G.era < 4 && sinceEra >= CFG.MIN_ERA && G.eraProg >= CFG.ERA_SCI) advanceEra();
  else if (G.era < 4 && sinceEra >= CFG.ERA_LEN) advanceEra();

  if (G.turn % 4 === 0) queueEvent();
  if (G.turn % 5 === 0) queueDecree();

  if (G.turn > CFG.TURNS) { finishGame(); }

  refreshWorld();
  updateHUD();
  floatIncome(y);
  saveGame();
}

function floatIncome(y) {
  var w = hexToWorld(G.map.city.q, G.map.city.r);
  var c = hexToWorld(G.map.city.q, G.map.city.r);
  var txt = '🌾' + (y.food >= 0 ? '+' : '') + Math.round(y.food) + '  🪵+' + Math.round(y.wood) + '  💰+' + Math.round(y.gold) + '  📚+' + Math.round(y.sci);
  floatAt(new THREE.Vector3(w.x - c.x, 4.2 + G.era * 0.3, w.z - c.z), txt, '#bfe0a0');
}

/* ---------- эпохи ---------- */
function advanceEra() {
  if (G.era >= 4) return;
  G.era++;
  G.eraStart = G.turn;
  G.eraProg = 0;
  G.res.sci = Math.max(0, G.res.sci - 20);

  // карта меняется: лес вырубается, появляются дороги
  var forests = G.map.tiles.filter(function (t) { return t.terr === 'forest'; });
  shuffle(forests).slice(0, 3).forEach(function (t) { t.terr = 'plain'; });
  if (G.era >= 3) {
    var hills = G.map.tiles.filter(function (t) { return t.terr === 'hills'; });
    shuffle(hills).slice(0, 2).forEach(function (t) { t.iron = true; });
  }
  G.cityHp = cityMaxHp();
  log('Новая эпоха: ' + ERAS[G.era - 1].n);
  refreshWorld();
  queueModal({ type: 'era' });
}

/* ---------- модалки ---------- */
var modalOpen = false;
function queueModal(o) { G.modalQ.push(o); if (!modalOpen) nextModal(); }
function nextModal() {
  if (modalOpen) return;
  var o = G.modalQ.shift();
  if (!o) return;
  modalOpen = true;
  if (o.type === 'event') renderEvent(o.data);
  else if (o.type === 'decree') renderDecree(o.data);
  else if (o.type === 'era') renderEra();
  else if (o.type === 'end') renderEnd(o.data);
  else { modalOpen = false; nextModal(); }
}
function closeModal() {
  modalOpen = false;
  $('modalWrap').classList.remove('on');
  setTimeout(function () { nextModal(); updateHUD(); }, 80);
}

function queueEvent() {
  var pool = EVENTS.filter(function (e) { return !e.used; });
  if (!pool.length) return;
  var e = pick(pool);
  e.used = true;
  queueModal({ type: 'event', data: e });
}
function queueDecree() {
  var have = {};
  G.decrees.forEach(function (d) { have[d] = 1; });
  var pool = DECREES.filter(function (d) { return !have[d.id]; });
  var opts = shuffle(pool).slice(0, 3);
  if (!opts.length) return;
  queueModal({ type: 'decree', data: opts });
}

function applyEvent(o) {
  var m = mods();
  switch (o.e) {
    case 'gold': G.res.gold = Math.max(0, G.res.gold + o.v); break;
    case 'wood': G.res.wood = Math.max(0, G.res.wood + o.v); break;
    case 'food': G.res.food = Math.max(0, G.res.food + o.v); break;
    case 'sci': G.res.sci = Math.max(0, G.res.sci + o.v); break;
    case 'iron': G.res.iron += o.v; break;
    case 'mood': G.ai.forEach(function (a) { a.mood = clamp(a.mood + o.v, 0, 10); }); break;
    case 'def': G.cityHp = Math.min(cityMaxHp() + 6, G.cityHp + o.v); break;
    case 'pop': G.pop++; G.res.food = Math.max(0, G.res.food - 12); break;
    case 'burn': G.res.wood = Math.max(0, G.res.wood - 25); G.res.food += 10; break;
    case 'merc': if (G.res.gold >= 45) { G.res.gold -= 45; var sp = freeAdjacent(G.map.city.q, G.map.city.r); if (sp) G.units.push(makeUnit('inf', sp.q, sp.r)); } break;
    case 'flood': var built = G.slots.filter(function (s) { return s.type; }); if (built.length) { var b = pick(built); b.lvl = Math.max(1, b.lvl - 1); toast('🌊 ' + BUILD[b.type].name + ' повреждён'); } break;
    case 'feast': G.res.food = Math.max(0, G.res.food - 20); G.ai.forEach(function (a) { a.mood = clamp(a.mood + 2, 0, 10); }); break;
    case 'stash': G.res.wood += 30; G.res.food += 20; break;
    case 'mason': if (G.res.gold >= 30) { G.res.gold -= 30; var up = G.slots.filter(function (s) { return s.type && s.lvl < G.era; }); if (up.length) { var b2 = pick(up); b2.lvl++; toast('⬆️ ' + BUILD[b2.type].name + ' улучшен'); } } break;
  }
}

/* ---------- финал ---------- */
function score() {
  var s = 0;
  s += Math.round((G.res.food + G.res.wood + G.res.gold + G.res.iron) / 3);
  G.slots.forEach(function (x) { if (x.type) s += x.lvl * 14; });
  Object.keys(G.wb).forEach(function () { s += 120; });
  s += Math.round(G.cityHp * 1.5);
  s += G.pop * 12;
  G.ai.forEach(function (a) { s += Math.round(a.mood * 4); });
  s += G.units.length * 8;
  return s;
}

function rankFor(s) {
  if (s >= 900) return { r: 'S', t: 'ЛЕГЕНДА ЭПОХ', c: '#ffd479' };
  if (s >= 650) return { r: 'A', t: 'ВЕЛИКИЙ ПРАВИТЕЛЬ', c: '#8fe0ff' };
  if (s >= 450) return { r: 'B', t: 'КРЕПКАЯ ДЕРЖАВА', c: '#9fe08a' };
  if (s >= 280) return { r: 'C', t: 'МОЛОДОЕ ЦАРСТВО', c: '#d8d8d8' };
  return { r: 'D', t: 'СКРОМНОЕ СЕЛЕНИЕ', c: '#c8a07a' };
}

function finishGame() {
  G.over = true;
  var s = score();
  var best = parseInt(localStorage.getItem('epoch_best') || '0', 10);
  if (s > best) localStorage.setItem('epoch_best', String(s));
  queueModal({ type: 'end', data: { s: s, best: Math.max(best, s) } });
}

/* ---------- сохранение ---------- */
function saveGame() {
  try {
    var copy = JSON.parse(JSON.stringify(G, function (k, v) {
      if (k === 'mesh' || k === 'bar') return undefined;
      return v;
    }));
    localStorage.setItem('epoch_save', JSON.stringify(copy));
  } catch (e) { }
}
function loadGame() {
  try {
    var raw = localStorage.getItem('epoch_save');
    if (!raw) return false;
    var data = JSON.parse(raw);
    if (!data || !data.map) return false;
    G = data;
    G.modalQ = G.modalQ || [];
    G.units.forEach(function (u) { u.maxHp = u.maxHp || UNITS[u.type].hp; });
    return true;
  } catch (e) { return false; }
}
function hasSave() { return !!localStorage.getItem('epoch_save'); }
/* ================= ЭПОХИ — интерфейс ================= */
var currentSheet = null;

function toast(msg) {
  var el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('toasts').appendChild(el);
  setTimeout(function () { el.classList.add('out'); }, 1800);
  setTimeout(function () { el.remove(); }, 2200);
}

function updateHUD() {
  if (!G) return;
  var era = ERAS[G.era - 1];
  var prog = G.era < 4 ? Math.min(100, Math.round(G.eraProg / CFG.ERA_SCI * 100)) : 100;
  var html = '';
  html += '<div class="chip era">⏳ <b>' + ['I', 'II', 'III', 'IV'][G.era - 1] + ' ' + era.n + '</b>' + (G.era < 4 ? ' · ' + prog + '%' : '') + '</div>';
  html += '<div class="chip">🎯 <b>' + G.turn + '</b>/' + CFG.TURNS + '</div>';
  html += '<div class="chip">🌾 <b>' + fmt(G.res.food) + '</b></div>';
  html += '<div class="chip">🪵 <b>' + fmt(G.res.wood) + '</b></div>';
  html += '<div class="chip">💰 <b>' + fmt(G.res.gold) + '</b></div>';
  html += '<div class="chip">📚 <b>' + fmt(G.res.sci) + '</b></div>';
  if (G.era >= 3) html += '<div class="chip">⛏ <b>' + fmt(G.res.iron) + '</b></div>';
  html += '<div class="chip">👥 <b>' + G.pop + '</b></div>';
  html += '<div class="chip">🛡 <b>' + Math.round(G.cityHp) + '</b>/' + cityMaxHp() + '</div>';
  if (G.raiders.length) html += '<div class="chip" style="border-color:rgba(255,110,110,.5);color:#ffb3b3">🏴 <b>' + G.raiders.length + '</b></div>';
  $('chips').innerHTML = html;
  var off = modalOpen || G.over;
  $('bTurn').classList.toggle('off', !!off);
}

function openSheet(title, html) {
  $('sheetTitle').textContent = title;
  $('sheetBody').innerHTML = html;
  $('sheet').classList.add('on');
}
function closeSheet() {
  $('sheet').classList.remove('on');
  currentSheet = null;
}
function refreshSheet() {
  if (currentSheet === 'city') openCity();
  else if (currentSheet === 'court') openCourt();
  else if (currentSheet === 'wonders') openWonders();
}

/* ---------- ГОРОД ---------- */
function openCity() {
  currentSheet = 'city';
  var y = yieldsPerTurn();
  var html = '';
  html += '<div class="row"><div class="av">🏛</div><div class="nm">Столица · население ' + G.pop +
    '<div class="sub">Доход: 🌾' + Math.round(y.food) + ' · 🪵' + Math.round(y.wood) + ' · 💰' + Math.round(y.gold) +
    ' · 📚' + Math.round(y.sci) + (G.era >= 3 ? ' · ⛏' + Math.round(y.iron) : '') + '</div></div>' +
    '<div class="mini">🛡 ' + Math.round(G.cityHp) + '/' + cityMaxHp() + '</div></div>';

  html += '<div class="sec">РАЙОНЫ · ' + G.slots.filter(function (s) { return s.type; }).length + '/8</div><div class="grid2">';
  G.slots.forEach(function (s, i) {
    if (!s.type) {
      html += '<div class="card"><div class="t" style="opacity:.45">+ Свободно</div><div class="d">Выбери постройку ниже</div></div>';
      return;
    }
    var B = BUILD[s.type];
    var canUp = s.lvl < G.era;
    var cost = buildCostFor(s.type, s.lvl);
    var afford = canAfford(cost);
    html += '<div class="card built"><div class="t">' + B.icon + ' ' + B.name +
      ' <span class="lv">ур.' + s.lvl + '</span></div><div class="d">' + B.desc + '</div>' +
      (canUp
        ? '<div class="cost' + (afford ? '' : ' no') + '">⬆️ ' + costText(cost) + '</div><button data-up="' + i + '"' + (afford ? '' : ' disabled') + '>УЛУЧШИТЬ</button>'
        : '<div class="cost">максимум для эпохи</div>') + '</div>';
  });
  html += '</div>';

  var freeSlot = G.slots.some(function (s) { return !s.type; });
  html += '<div class="sec">ПОСТРОИТЬ</div><div class="grid2">';
  BUILD_KEYS.forEach(function (k) {
    var B = BUILD[k];
    var locked = B.era && G.era < B.era;
    var dup = B.unique && G.slots.some(function (s) { return s.type === k; });
    var cost = buildCostFor(k, 0);
    var afford = canAfford(cost);
    var can = afford && freeSlot && !locked && !dup;
    html += '<div class="card"><div class="t">' + B.icon + ' ' + B.name + '</div><div class="d">' + B.desc + '</div>' +
      '<div class="cost' + (afford ? '' : ' no') + '">' + costText(cost) + (locked ? ' · 🔒 ' + ERAS[B.era - 1].n : '') + '</div>' +
      '<button data-build="' + k + '"' + (can ? '' : ' disabled') + '>' + (dup ? 'УЖЕ ЕСТЬ' : locked ? 'ЗАКРЫТО' : 'ПОСТРОИТЬ') + '</button></div>';
  });
  html += '</div>';

  html += '<div class="sec">ВОЙСКО · ' + G.units.length + '/6</div>';
  ['inf', 'arch', 'cav'].forEach(function (t) {
    var U = UNITS[t], c = unitCost(t), aff = canAfford(c);
    html += '<div class="row"><div class="av">' + U.icon + '</div><div class="nm">' + U.name +
      '<div class="sub">⚔' + (U.atk + mods().atkFlat) + ' · 🛡' + (U.def + mods().unitDef) + ' · ❤' + U.hp + ' · 👣' + (U.mp + mods().moveFlat) + '</div></div>' +
      '<button class="mini gold" data-recruit="' + t + '"' + (aff ? '' : ' disabled') + '>' + costText(c) + '</button></div>';
  });

  if (G.decrees.length) {
    html += '<div class="sec">УКАЗЫ ИМПЕРИИ</div><div class="row" style="flex-wrap:wrap;gap:6px">';
    G.decrees.forEach(function (id) {
      var d = DEC_BY_ID[id];
      html += '<span class="chip">' + d.icon + ' <b>' + d.name + '</b></span>';
    });
    html += '</div>';
  }

  html += '<div class="sec">ЖУРНАЛ</div><div style="font-size:11.5px;line-height:1.6;opacity:.62;padding:0 4px 10px">' +
    G.log.slice(0, 8).map(function (l) { return '· ' + l; }).join('<br>') + '</div>';

  openSheet('Город', html);
}

/* ---------- ДВОР ---------- */
function openCourt() {
  currentSheet = 'court';
  var html = '<div class="sec">СОСЕДИ</div>';
  G.ai.forEach(function (a, i) {
    var col = a.mood >= 7 ? '#7fe08a' : a.mood >= 4 ? '#ffd479' : '#ff7a6a';
    html += '<div class="row"><div class="av">' + a.icon + '</div><div class="nm">' + a.name +
      '<div class="sub">Сила ' + a.power.toFixed(0) + ' · Настроение ' + a.mood.toFixed(1) + '/10' + (a.peace > 0 ? ' · 🕊 мир ' + a.peace : '') + '</div>' +
      '<div class="mood" style="height:8px"><i style="width:' + (a.mood * 10) + '%;background:' + col + '"></i></div></div></div>' +
      '<div style="display:flex;gap:6px;margin:-2px 0 10px 4px">' +
      '<button class="mini" data-gift="' + i + '">🎁 Подарок · 25💰</button>' +
      '<button class="mini ' + (a.mood >= 6 ? 'gold' : '') + '" data-pact="' + i + '"' + (a.mood >= 6 ? '' : ' disabled') + '>🕊 Пакт</button></div>';
  });
  html += '<div class="sec">КАК ЭТО РАБОТАЕТ</div><div style="font-size:12px;line-height:1.65;opacity:.72;padding:0 4px 8px">' +
    'Подарок поднимает настроение на +2. При настроении 6+ можно заключить пакт: 10 ходов мира и торговля (+золото каждый ход). ' +
    'Чем ниже настроение, тем чаще приходят рейдеры. Война не объявляется кнопкой — она приходит сама, если соседи тебя не уважают.</div>';
  openSheet('Двор', html);
}

function giftTo(i) {
  if (G.res.gold < 25) { toast('Нужно 25 золота'); return; }
  G.res.gold -= 25;
  G.ai[i].mood = clamp(G.ai[i].mood + 2 + mods().moodFlat, 0, 10);
  toast('🎁 ' + G.ai[i].name + ' доволен (+2)');
  log('Подарок ' + G.ai[i].name);
  updateHUD(); refreshSheet();
}

function pactWith(i) {
  var a = G.ai[i];
  if (a.mood < 6) { toast('Нужно настроение 6+ (сейчас ' + a.mood.toFixed(1) + ')'); return; }
  a.peace = 10;
  a.mood = clamp(a.mood + 1, 0, 10);
  toast('🕊 Пакт с ' + a.name + ' на 10 ходов');
  log('Пакт с ' + a.name);
  updateHUD(); refreshSheet();
}

/* ---------- ЧУДЕСА ---------- */
function openWonders() {
  currentSheet = 'wonders';
  var html = '<div class="sec">ЧУДЕСА СВЕТА · гонка с соседями</div><div class="grid2">';
  WONDERS.forEach(function (w) {
    var mine = !!G.wb[w.id];
    var lost = !!(G.aiWon && G.aiWon[w.id]);
    var prog = Math.min(100, Math.round((G.aw[w.id] || 0)));
    var aff = canAfford(w.cost);
    html += '<div class="card' + (mine ? ' built' : '') + '"><div class="t">' + w.icon + ' ' + w.name + '</div>' +
      '<div class="d">' + w.desc + '</div>' +
      '<div class="cost' + (aff ? '' : ' no') + '">' + costText(w.cost) + '</div>' +
      (mine ? '<div class="cost" style="color:#8fe08a">✔ ПОСТРОЕНО</div>'
        : lost ? '<div class="cost no">✖ УПУЩЕНО</div>'
          : '<div class="cost">Соседи: ' + prog + '%</div>' +
            '<div class="mood" style="margin:4px 0 0"><i style="width:' + prog + '%;background:#ff7a6a"></i></div>' +
            '<button data-wonder="' + w.id + '"' + (aff ? '' : ' disabled') + '>ПОСТРОИТЬ</button>') +
      '</div>';
  });
  html += '</div><div class="sec">ЗАЧЕМ</div><div style="font-size:12px;line-height:1.65;opacity:.72;padding:0 4px 8px">' +
    'Чудо даёт бонус до конца партии, но стоит дорого. Соседи строят свои — если не успеешь, бонус уйдёт им.</div>';
  openSheet('Чудеса', html);
}

/* ---------- модалки ---------- */
function showModal(html) {
  $('modalBox').innerHTML = html;
  $('modalWrap').classList.add('on');
}

function renderEvent(e) {
  var html = '<h3>' + e.t + '</h3><div class="sub">' + e.d + '</div>';
  e.o.forEach(function (o, i) {
    html += '<button class="opt" data-ev="' + i + '">' + o.l + '</button>';
  });
  showModal(html);
  $('modalBox').querySelectorAll('[data-ev]').forEach(function (b) {
    b.onclick = function () {
      applyEvent(e.o[parseInt(b.getAttribute('data-ev'), 10)]);
      log(e.t);
      refreshWorld(); updateHUD(); closeModal();
    };
  });
}

function renderDecree(opts) {
  var html = '<h3>Новый указ</h3><div class="sub">Выбери закон, который изменит империю до конца партии.</div>';
  opts.forEach(function (d, i) {
    html += '<button class="opt" data-dec="' + i + '">' + d.icon + ' ' + d.name + '<span class="e">' + d.desc + '</span></button>';
  });
  showModal(html);
  $('modalBox').querySelectorAll('[data-dec]').forEach(function (b) {
    b.onclick = function () {
      var d = opts[parseInt(b.getAttribute('data-dec'), 10)];
      G.decrees.push(d.id);
      log('Указ: ' + d.name);
      toast('📜 Указ принят: ' + d.name);
      G.cityHp = Math.min(cityMaxHp(), G.cityHp + 2);
      updateHUD(); closeModal();
    };
  });
}

function renderEra() {
  var e = ERAS[G.era - 1];
  var next = G.era < 4 ? ERAS[G.era].n : null;
  var html = '<h3 style="color:' + e.col + '">ЭПОХА ' + ['I', 'II', 'III', 'IV'][G.era - 1] + ' · ' + e.n + '</h3>' +
    '<div class="sub">' + e.sub + ' наступил.<br><br>' +
    '⬆️ Здания можно улучшать до уровня <b>' + G.era + '</b><br>' +
    (G.era === 3 ? '⛏ На холмах открылось <b>железо</b>, доступна <b>шахта</b><br>' : '') +
    (G.era === 2 ? '🌲 Часть лесов вырублена — равнины дают больше еды<br>' : '') +
    (G.era === 4 ? '💰 Рынки и торговля достигли пика<br>' : '') +
    '🏙 Город отстроился и восстановил защиту' + (next ? '<br><br>До следующей эпохи: «' + next + '»' : '') + '</div>' +
    '<button class="opt" data-ok="1" style="text-align:center;font-weight:900">ПРОДОЛЖИТЬ</button>';
  showModal(html);
  $('modalBox').querySelector('[data-ok]').onclick = function () { closeModal(); };
}

function renderEnd(d) {
  var rk = rankFor(d.s);
  var html = '<h3>Итоги 40 ходов</h3>' +
    '<div style="font-size:44px;font-weight:900;color:' + rk.c + ';letter-spacing:.1em;text-align:center;margin:6px 0">' + rk.r + '</div>' +
    '<div style="text-align:center;font-size:12px;letter-spacing:.18em;opacity:.7;margin-bottom:12px">' + rk.t + '</div>' +
    '<div class="row"><div class="av">🎯</div><div class="nm">Очки<div class="sub">из 900+ на ранг S</div></div><b style="font-size:18px">' + d.s + '</b></div>' +
    '<div class="row"><div class="av">🏛</div><div class="nm">Районы<div class="sub">' + G.slots.filter(function (s) { return s.type; }).length + ' из 8 · население ' + G.pop + '</div></div></div>' +
    '<div class="row"><div class="av">🏆</div><div class="nm">Чудеса<div class="sub">' + Object.keys(G.wb).length + ' из 3</div></div></div>' +
    '<div class="row"><div class="av">📜</div><div class="nm">Указы<div class="sub">' + G.decrees.length + ' принято</div></div></div>' +
    '<div class="row"><div class="av">🥇</div><div class="nm">Лучший результат<div class="sub">' + d.best + '</div></div></div>' +
    '<button class="opt" data-again="1" style="text-align:center;font-weight:900;margin-top:10px">НОВАЯ ПАРТИЯ</button>';
  showModal(html);
  $('modalBox').querySelector('[data-again]').onclick = function () {
    localStorage.removeItem('epoch_save');
    newGame(); buildWorld(); updateHUD(); closeModal();
  };
}

/* ---------- обновление мира ---------- */
function refreshWorld() {
  if (!G) return;
  if (!cityGroup) buildWorld();
  else { rebuildCityMeshes(); syncUnits(); }
  updateHUD();
}

/* ---------- запуск ---------- */
function startGame() {
  $('menu').classList.add('off');
  buildWorld();
  ensureLabels();
  updateHUD();
  closeSheet();
  if (!window.__loopStarted) { window.__loopStarted = true; render(); }
}

function init() {
  if (typeof THREE === 'undefined') {
    document.body.innerHTML = '<div style="padding:40px;font-size:16px;line-height:1.6">Не удалось загрузить Three.js.<br>Проверь интернет и перезагрузи страницу.</div>';
    return;
  }
  initThree();
  initMaterials();
  setupControls();

  $('btnPlay').onclick = function () {
    newGame();
    saveGame();
    startGame();
  };
  $('btnContinue').onclick = function () {
    if (loadGame()) startGame();
    else { newGame(); saveGame(); startGame(); }
  };
  if (hasSave()) $('btnContinue').style.display = 'inline-block';

  $('bTurn').onclick = function () { endTurn(); };
  $('bCity').onclick = function () { openCity(); };
  $('bCourt').onclick = function () { openCourt(); };
  $('bWonders').onclick = function () { openWonders(); };
  $('sheetClose').onclick = closeSheet;
  $('sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') closeSheet(); });

  $('sheetBody').addEventListener('click', function (e) {
    var t = e.target;
    if (t.tagName !== 'BUTTON') t = t.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-up')) upgradeSlot(parseInt(t.getAttribute('data-up'), 10));
    else if (t.hasAttribute('data-build')) buildInSlot(G.slots.findIndex(function (s) { return !s.type; }), t.getAttribute('data-build'));
    else if (t.hasAttribute('data-recruit')) recruit(t.getAttribute('data-recruit'));
    else if (t.hasAttribute('data-gift')) giftTo(parseInt(t.getAttribute('data-gift'), 10));
    else if (t.hasAttribute('data-pact')) pactWith(parseInt(t.getAttribute('data-pact'), 10));
    else if (t.hasAttribute('data-wonder')) buildWonder(t.getAttribute('data-wonder'));
  });

  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!modalOpen) endTurn(); }
    if (e.code === 'Escape') { closeSheet(); }
  });

  // демо-мир за меню
  newGame();
  buildWorld();
  updateHUD();
  render();
}

window.addEventListener('load', init);
