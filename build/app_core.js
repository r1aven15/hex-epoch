/* ================= ЭПОХИ — ядро ================= */
var CFG = { W: 12, H: 9, TURNS: 40, HEX: 2.0, CITY_COL: 6, CITY_ROW: 4, ERA_LEN: 12, MIN_ERA: 6, ERA_SCI: 45 };

var TERRAIN = {
  plain:  { name: 'Равнина', top: 0x74ab48, side: 0x4e7031, h: 0.34, food: 2, wood: 0, gold: 0, iron: 0 },
  forest: { name: 'Лес',     top: 0x2f6b3a, side: 0x1e4a28, h: 0.44, food: 1, wood: 2, gold: 0, iron: 0 },
  hills:  { name: 'Холмы',   top: 0x7d6f4c, side: 0x554a32, h: 1.05, food: 0, wood: 0, gold: 0, iron: 1, def: 0.3 },
  water:  { name: 'Вода',    top: 0x2f6fb5, side: 0x1a4270, h: 0.16, food: 1, wood: 0, gold: 0, iron: 0, water: 1 }
};

var BUILD = {
  farm:     { name: 'Ферма',      icon: '🌾', cost: { wood: 25 },          out: { food: 3 },           desc: 'Кормит империю и растит население' },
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
  var sun = new THREE.DirectionalLight(0xffe9c2, 1.06);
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
  if (scene.userData.dust) scene.userData.dust.rotation.y = clock * 0.01;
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
