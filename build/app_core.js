/* ================= ЭПОХИ — ядро ================= */
var CFG = { HEX: 2.0, TURNS: 40, ERA_LEN: 12, MIN_ERA: 6, ERA_SCI: 45 };

var MAP_SIZES = {
  S: { W: 10, H: 8,  rivals: 1, sub: '10×8 · 1 сосед' },
  M: { W: 14, H: 10, rivals: 2, sub: '14×10 · 2 соседа' },
  L: { W: 18, H: 12, rivals: 3, sub: '18×12 · 3 соседа' }
};

var PLANETS = [
  { id: 'terra', name: 'ТЕРРА', icon: '🌍', law: 'Плодородный мир: +20% еды',
    mult: { food: 1.2, wood: 1, gold: 1, sci: 1, iron: 1 },
    pal: { plain: [0x74ab48, 0x4e7031], forest: [0x2f6b3a, 0x1e4a28], hills: [0x7d6f4c, 0x554a32], water: [0x2f6fb5, 0x1a4270] },
    w: { plain: 0.50, forest: 0.26, hills: 0.14, water: 0.10 }, hazard: null },
  { id: 'cryos', name: 'КРИОС', icon: '❄️', law: 'Мерзлота: −30% еды, +30% железа',
    mult: { food: 0.7, wood: 0.9, gold: 1, sci: 1.1, iron: 1.3 },
    pal: { plain: [0xd6e4ef, 0xa6bacb], forest: [0x4a6f7d, 0x2f4a55], hills: [0x9fb2c2, 0x6d8290], water: [0x5aa0d8, 0x2f6fa0] },
    w: { plain: 0.44, forest: 0.20, hills: 0.26, water: 0.10 }, hazard: 'snow' },
  { id: 'vulcan', name: 'ВУЛКАН', icon: '🌋', law: 'Пепел: +40% руды, −20% дерева',
    mult: { food: 0.9, wood: 0.8, gold: 1.1, sci: 1, iron: 1.4 },
    pal: { plain: [0x8a5a3a, 0x5e3a26], forest: [0x5a3a2a, 0x3a2418], hills: [0x6a5a58, 0x463a38], water: [0xd86a2a, 0x8a3a12] },
    w: { plain: 0.44, forest: 0.12, hills: 0.34, water: 0.10 }, hazard: 'lava' },
  { id: 'rot', name: 'ГНИЛЬ', icon: '☣️', law: 'Споры: +30% науки, −20% еды',
    mult: { food: 0.8, wood: 1.1, gold: 1, sci: 1.3, iron: 1 },
    pal: { plain: [0x6f8a3a, 0x4a5e26], forest: [0x3a5e2a, 0x243c18], hills: [0x7a6f4c, 0x4e4630], water: [0x4a9a6a, 0x2a6a46] },
    w: { plain: 0.42, forest: 0.30, hills: 0.16, water: 0.12 }, hazard: 'spores' }
];

var RELICS = [
  { id: 'ark',    name: 'Ковчег',    icon: '🚀', desc: '+1 город сверх лимита' },
  { id: 'gen',    name: 'Генератор', icon: '⚡', desc: '+30% науки' },
  { id: 'shield', name: 'Щит',       icon: '🛡', desc: '+50% защиты городов' },
  { id: 'nav',    name: 'Навигатор', icon: '⛵', desc: 'Корабли +2 движения' },
  { id: 'bio',    name: 'Симбиоз',   icon: '🌱', desc: '+25% еды' },
  { id: 'vault',  name: 'Хранилище', icon: '💎', desc: '+150 золота на старте' }
];

var TERRAIN = {
  plain:  { name: 'Равнина', top: 0x74ab48, side: 0x4e7031, h: 0.34, food: 2, wood: 0, gold: 0, iron: 0 },
  forest: { name: 'Лес',     top: 0x2f6b3a, side: 0x1e4a28, h: 0.44, food: 1, wood: 2, gold: 0, iron: 0 },
  hills:  { name: 'Холмы',   top: 0x7d6f4c, side: 0x554a32, h: 1.05, food: 0, wood: 0, gold: 0, iron: 1, def: 0.3 },
  water:  { name: 'Вода',    top: 0x2f6fb5, side: 0x1a4270, h: 0.16, food: 1, wood: 0, gold: 0, iron: 0, water: 1 }
};

var BUILD = {
  farm:     { name: 'Ферма',      icon: '🌾', cost: { wood: 25 },            out: { food: 3 },           desc: 'Кормит колонию' },
  sawmill:  { name: 'Лесопилка',  icon: '🪵', cost: { wood: 15, gold: 15 },   out: { wood: 3 },           desc: 'Древесина для строек' },
  market:   { name: 'Рынок',      icon: '💰', cost: { wood: 30 },            out: { gold: 3 },           desc: 'Золото на войска' },
  library:  { name: 'Библиотека', icon: '📚', cost: { wood: 35, gold: 25 },   out: { sci: 4 }, unique: 1,  desc: 'Наука ускоряет эпохи' },
  mine:     { name: 'Шахта',      icon: '⛏',  cost: { wood: 50, gold: 40 },   out: { iron: 3 }, unique: 1, era: 3, desc: 'Железо для конницы' },
  barracks: { name: 'Казармы',    icon: '🛡',  cost: { wood: 40, gold: 30 },   out: { def: 5, gold: 1 }, unique: 1, desc: 'Защита и наёмники' },
  walls:    { name: 'Стены',      icon: '🧱', cost: { wood: 55 },            out: { def: 8 }, unique: 1,   desc: 'Держат осаду' },
  temple:   { name: 'Храм',       icon: '⛩',  cost: { wood: 35, gold: 45 },   out: { sci: 2, mood: 1 }, unique: 1, desc: 'Наука и добрые соседи' },
  port:     { name: 'Порт',       icon: '⚓', cost: { wood: 45, gold: 35 },   out: { gold: 3 }, unique: 1, coastal: 1, desc: 'Корабли и морская торговля' }
};
var BUILD_KEYS = ['farm', 'sawmill', 'market', 'library', 'mine', 'barracks', 'walls', 'temple', 'port'];
var LVL_MUL = [0, 1, 2.2, 3.6, 5.2];
var LVL_COST = [0, 1, 1.9, 3.2, 5.0];

var WONDERS = [
  { id: 'pyramids',  name: 'Пирамиды',           icon: '🔺', cost: { wood: 150, gold: 100 }, desc: '+50% еды до конца планеты', aiRate: 3.0 },
  { id: 'library',   name: 'Великая библиотека', icon: '📜', cost: { wood: 120, sci: 120 },  desc: '+60% науки до конца планеты', aiRate: 2.7 },
  { id: 'colosseum', name: 'Колизей',            icon: '🏛', cost: { gold: 200, wood: 120 }, desc: '+2 настроения, +4 защиты', aiRate: 2.9 }
];
var BEACON = { id: 'beacon', name: 'МАЯК', icon: '🗼', cost: { wood: 220, gold: 180, sci: 120 }, desc: 'Победа на планете' };

var DECREES = [
  { id: 'barn',    name: 'Амбары',          icon: '🌾', desc: '+30% еды' },
  { id: 'saw',     name: 'Пилорамы',        icon: '🪵', desc: '+30% дерева' },
  { id: 'mint',    name: 'Монетный двор',   icon: '💰', desc: '+30% золота' },
  { id: 'acad',    name: 'Академия',        icon: '📚', desc: '+30% науки' },
  { id: 'wallaw',  name: 'Закон стен',      icon: '🧱', desc: '+6 защиты городов' },
  { id: 'roads',   name: 'Каменные дороги', icon: '🛣', desc: '+1 движение войск' },
  { id: 'trade',   name: 'Торговый союз',   icon: '🤝', desc: '+3 золота за пакт' },
  { id: 'levy',    name: 'Дружина',         icon: '⚔️', desc: 'Войска дешевле на 25%' },
  { id: 'mason',   name: 'Каменотёсы',      icon: '⛏', desc: 'Постройки дешевле на 20%' },
  { id: 'harvest', name: 'Богатый урожай',  icon: '🌽', desc: '+2 еды за ферму' },
  { id: 'smith',   name: 'Кузнецы',         icon: '🔨', desc: '+2 к атаке войск' },
  { id: 'watch',   name: 'Дозоры',          icon: '👁', desc: '+3 к защите войск' },
  { id: 'caravan', name: 'Караваны',        icon: '🐫', desc: '+2 золота за рынок' },
  { id: 'scribe',  name: 'Писцы',           icon: '✒️', desc: '+2 науки за библиотеку' },
  { id: 'herd',    name: 'Скотоводы',       icon: '🐑', desc: '+1 еды за равнину' },
  { id: 'miner',   name: 'Рудокопы',        icon: '⛰', desc: '+2 железа за шахту' },
  { id: 'rite',    name: 'Обряд',           icon: '⛩', desc: '+1 настроение соседей' },
  { id: 'tactic',  name: 'Тактика',         icon: '🎯', desc: '+40% урона с холмов' }
];
var DEC_BY_ID = {};
DECREES.forEach(function (d) { DEC_BY_ID[d.id] = d; });

var EVENTS = [
  { t: 'Караван из-за моря', d: 'Купцы предлагают выбор даров.', o: [
    { l: 'Взять золото', e: 'gold', v: 45 }, { l: 'Взять древесину', e: 'wood', v: 45 }, { l: 'Взять знания', e: 'sci', v: 14 } ] },
  { t: 'Переселенцы', d: 'К колонии подошли семьи и просят земли.', o: [
    { l: 'Принять: +1 население, −12 еды', e: 'pop' }, { l: 'Отправить дальше: +20 золота', e: 'gold', v: 20 } ] },
  { t: 'Лесной пожар', d: 'Горит окраина леса.', o: [
    { l: 'Тушить: −25 золота', e: 'gold', v: -25 }, { l: 'Пусть горит: −25 дерева, +10 еды', e: 'burn' } ] },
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
    { l: 'Укрепиться: +6 защиты', e: 'def', v: 6 }, { l: 'Заплатить: −30 золота, уйдут', e: 'gold', v: -30 } ] },
  { t: 'Забытый склад', d: 'В подвале нашли запасы.', o: [
    { l: 'Открыть: +30 дерева, +20 еды', e: 'stash' }, { l: 'Продать: +40 золота', e: 'gold', v: 40 } ] },
  { t: 'Мастер-каменщик', d: 'Просит работу и славу.', o: [
    { l: 'Нанять: −30 золота, +1 уровень здания', e: 'mason' }, { l: 'Отпустить: +15 науки', e: 'sci', v: 15 } ] }
];

var LEADERS = [
  { name: 'Хан Таргун', icon: '🐺', trait: 'warrior', color: 0xd24a4a },
  { name: 'Царица Мира', icon: '🌊', trait: 'trader', color: 0x4aa0d2 },
  { name: 'Консорциум', icon: '⚙️', trait: 'builder', color: 0xc09a4a }
];

var ERAS = [
  { n: 'КАМЕНЬ', sub: 'Каменный век', col: '#a8a29a' },
  { n: 'БРОНЗА', sub: 'Бронзовый век', col: '#d09a55' },
  { n: 'ЖЕЛЕЗО', sub: 'Железный век', col: '#9fb6cc' },
  { n: 'ПАР',    sub: 'Век пара',     col: '#ffcf6a' }
];

var CITY_NAMES = ['Новый Рассвет', 'Северный Вал', 'Тихий Брод', 'Кремень', 'Заря', 'Соляной Мыс',
  'Красный Лог', 'Ветроград', 'Дальний Пост', 'Ключи', 'Каменка', 'Зелёный Дол'];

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
function generateMap(S, planet) {
  var tiles = [], map = {};
  for (var col = 0; col < S.W; col++) {
    for (var row = 0; row < S.H; row++) {
      var q = col, r = row - Math.floor(col / 2);
      var t = { q: q, r: r, terr: 'plain', v: Math.random() };
      tiles.push(t); map[hexKey(q, r)] = t;
    }
  }
  var rawStarts = [
    { col: 1, row: 1, owner: 'me' },
    { col: S.W - 2, row: 1, owner: 'ai' },
    { col: 1, row: S.H - 2, owner: 'ai' },
    { col: S.W - 2, row: S.H - 2, owner: 'ai' }
  ];
  var starts = rawStarts.slice(0, 1 + S.rivals).map(function (s) {
    return { q: s.col, r: s.row - Math.floor(s.col / 2), owner: s.owner };
  });
  function farFromStarts(t) {
    for (var i = 0; i < starts.length; i++) if (hexDist(t, starts[i]) <= 2) return false;
    return true;
  }
  var total = tiles.length;
  var want = {
    forest: Math.round(total * planet.w.forest),
    hills: Math.round(total * planet.w.hills),
    water: Math.round(total * planet.w.water)
  };
  function blob(terr, size) {
    var cands = tiles.filter(function (t) { return t.terr === 'plain' && farFromStarts(t); });
    if (!cands.length) return;
    var cur = pick(cands), placed = 0, guard = 0;
    while (placed < size && guard++ < size * 30) {
      if (cur && cur.terr === 'plain' && farFromStarts(cur)) { cur.terr = terr; placed++; }
      var nbs = NB.map(function (d) { return map[hexKey(cur.q + d[0], cur.r + d[1])]; }).filter(Boolean);
      cur = (nbs.length && Math.random() < 0.82) ? pick(nbs) : pick(cands);
    }
  }
  blob('forest', want.forest);
  blob('hills', want.hills);
  blob('water', want.water);
  starts.forEach(function (s) {
    var t = map[hexKey(s.q, s.r)];
    if (t) { t.terr = 'plain'; t.city = true; }
    NB.forEach(function (d) {
      var n = map[hexKey(s.q + d[0], s.r + d[1])];
      if (n && n.terr === 'water') n.terr = 'plain';
    });
  });
  return { tiles: tiles, map: map, starts: starts, planet: planet, W: S.W, H: S.H };
}

/* ---------- состояние ---------- */
var G = null;

function makeCity(start, owner, aiIdx, name, capital) {
  var c = {
    id: 0, q: start.q, r: start.r, owner: owner, aiIdx: aiIdx,
    name: name, capital: !!capital, pop: 1, hp: 20,
    slots: [], maxSlots: capital ? 8 : 4
  };
  for (var i = 0; i < 8; i++) c.slots.push({ type: null, lvl: 0 });
  return c;
}

function newGame(opts) {
  opts = opts || {};
  var size = opts.size || 'M';
  var planetIdx = opts.planetIdx || 0;
  var planet = PLANETS[planetIdx];
  var S = MAP_SIZES[size];
  var m = generateMap(S, planet);
  G = {
    size: size, planetIdx: planetIdx, planetCount: PLANETS.length,
    relics: opts.relics || [], relicIds: {}, promo: !!opts.promo,
    turn: 1, era: 1, eraStart: 1, eraProg: 0,
    res: { food: 40, wood: 60, gold: 40, sci: 0, iron: 0 },
    cities: [], units: [], raiders: [], ships: [],
    roads: {}, imp: {},
    fog: { explored: {}, visible: {} },
    decrees: [], wb: {}, aw: {},
    ai: [], log: [], over: false, modalQ: [], selectedCity: 0,
    map: m, hintShown: 0
  };
  G.relics.forEach(function (id) { G.relicIds[id] = 1; });
  if (G.relicIds.vault) G.res.gold += 150;

  var names = shuffle(CITY_NAMES);
  var meStart = m.starts[0];
  var cap = makeCity(meStart, 'me', -1, 'Столица', true);
  cap.id = G.cities.length; G.cities.push(cap);

  m.starts.slice(1).forEach(function (s, i) {
    var L = LEADERS[i % LEADERS.length];
    G.ai.push({
      name: L.name, icon: L.icon, trait: L.trait, color: L.color,
      mood: 5, power: 1, peace: 0, gold: 0, defeated: false
    });
    var c = makeCity(s, 'ai', i, L.name.split(' ')[0] + ' · ' + names[i % names.length], false);
    c.id = G.cities.length; G.cities.push(c);
  });

  G.units.push(makeUnit('inf', meStart.q, meStart.r - 1));
  G.units.push(makeUnit('settler', meStart.q + 1, meStart.r - 1));
  G.units.forEach(function (u) { u.mp = 0; });

  log('Высадка на ' + planet.name + '. Карта ' + size + '.');
  computeFog();
  return G;
}

function log(s) {
  if (!G) return;
  G.log.unshift('Х' + G.turn + ' · ' + s);
  if (G.log.length > 40) G.log.pop();
}

function planet() { return PLANETS[G.planetIdx]; }
function myCities() { return G.cities.filter(function (c) { return c.owner === 'me'; }); }
function aiCities() { return G.cities.filter(function (c) { return c.owner === 'ai' && !G.ai[c.aiIdx].defeated; }); }

/* ---------- three ---------- */
var renderer, scene, camera, raycaster = null, clock = 0, lastT = 0;
var camTarget = new THREE.Vector3(0, 0, 0);
var camZoom = 1, camBase = 14;
var tileMeshes = [], tileGroup = null, decorGroup = null, cityGroup = null, unitGroup = null, impGroup = null;
var fogDark = null, fogDim = null, waterMats = [], labelEls = {};
var MAT = {};

function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setClearColor(0x000000, 0);

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b1424, 80, 170);

  camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.1, 700);
  camera.position.set(40, 50, 40);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.HemisphereLight(0xa9c8ff, 0x24301e, 0.62));
  var sun = new THREE.DirectionalLight(0xffe9c2, 1.06);
  sun.position.set(28, 46, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  var sc = sun.shadow.camera;
  sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 160;
  sun.shadow.bias = -0.0012;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0x3a4f6e, 0.28));

  raycaster = new THREE.Raycaster();
  window.addEventListener('resize', onResize);
  onResize();
}

function onResize() {
  if (!renderer) return;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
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

function render(now) {
  requestAnimationFrame(render);
  var dt = Math.min(0.05, ((now || 0) - lastT) / 1000 || 0.016);
  lastT = now || 0;
  clock += dt;
  for (var i = 0; i < waterMats.length; i++) {
    waterMats[i].emissiveIntensity = 0.22 + 0.12 * Math.sin(clock * 1.6 + i);
  }
  tickUnits(dt);
  tickWorld(dt);
  if (G && G.map) updateLabels();
  camera.lookAt(camTarget);
  renderer.render(scene, camera);
}

/* ---------- камера ---------- */
var drag = null, pointers = {}, pinchD = 0;

function setupControls() {
  var c = $('c');
  c.addEventListener('pointerdown', function (e) {
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (Object.keys(pointers).length === 1) drag = { x: e.clientX, y: e.clientY, moved: 0, t: Date.now() };
    try { c.setPointerCapture(e.pointerId); } catch (err) { }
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
      if (pinchD) camZoom = clamp(camZoom * (d / pinchD), 0.55, 3);
      pinchD = d; fitCamera();
      return;
    }
    if (drag) {
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      var k = 0.05 / camZoom * (window.innerHeight / 700);
      camTarget.x -= (dx * 0.7 + dy * 0.7) * k;
      camTarget.z -= (dy * 0.7 - dx * 0.7) * k;
      camTarget.x = clamp(camTarget.x, -40, 40);
      camTarget.z = clamp(camTarget.z, -40, 40);
    }
  });
  function up(e) {
    if (pointers[e.pointerId]) delete pointers[e.pointerId];
    if (Object.keys(pointers).length < 2) pinchD = 0;
    if (drag && drag.moved < 12 && Date.now() - drag.t < 600) handleTap(e.clientX, e.clientY);
    if (Object.keys(pointers).length === 0) drag = null;
  }
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', function (e) {
    e.preventDefault();
    camZoom = clamp(camZoom * (e.deltaY > 0 ? 0.92 : 1.08), 0.55, 3);
    fitCamera();
  }, { passive: false });
}

function refreshCameraBase() {
  camTarget.set(0, 0, 0);
  camBase = 7.5 + G.map.W * 0.55;
  fitCamera();
}
