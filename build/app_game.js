/* ================= ЭПОХИ — правила ================= */
var UNITS = {
  inf:     { name: 'Пехотинец', icon: '🛡', cost: { gold: 40 }, atk: 5, def: 5, hp: 12, mp: 2, range: 1, kind: 'land' },
  arch:    { name: 'Лучник',    icon: '🏹', cost: { gold: 55, wood: 20 }, atk: 7, def: 3, hp: 10, mp: 2, range: 2, kind: 'land' },
  cav:     { name: 'Конница',   icon: '🐎', cost: { gold: 70, iron: 20 }, atk: 9, def: 4, hp: 14, mp: 3, range: 1, kind: 'land' },
  scout:   { name: 'Разведчик', icon: '🔭', cost: { gold: 30 }, atk: 3, def: 3, hp: 8, mp: 3, range: 1, kind: 'land', vision: 3 },
  settler: { name: 'Колонист',  icon: '👷', cost: { gold: 50, food: 30 }, atk: 1, def: 2, hp: 6, mp: 2, range: 1, kind: 'land', settle: 1 },
  ship:    { name: 'Ладья',     icon: '⛵', cost: { gold: 60, wood: 40 }, atk: 6, def: 4, hp: 14, mp: 3, range: 1, kind: 'sea' }
};

var IMPROVE = {
  farm:    { name: 'Ферма',    icon: '🌾', cost: { wood: 20 },            desc: '+2 еды', yield: { food: 2 } },
  sawmill: { name: 'Лесопилка', icon: '🪵', cost: { wood: 15, gold: 10 },  desc: '+2 дерева', yield: { wood: 2 } },
  mine:    { name: 'Шахта',    icon: '⛏',  cost: { wood: 30, gold: 20 },   desc: '+2 железа (с III эпохи)', yield: { iron: 2 }, era: 3 },
  road:    { name: 'Дорога',   icon: '🛣',  cost: { wood: 5 },             desc: '+1 золота, быстрее войска', yield: { gold: 1 } }
};

/* ---------- модификаторы ---------- */
function mods() {
  var m = {
    foodMult: 1, woodMult: 1, goldMult: 1, sciMult: 1, defFlat: 0, moveFlat: 0, pactGold: 0,
    unitCost: 1, buildCost: 1, farmBonus: 0, marketBonus: 0, libBonus: 0, plainBonus: 0,
    mineBonus: 0, moodFlat: 0, atkFlat: 0, unitDef: 0, hillAtk: 1, cityLimit: 0, shipMp: 0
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
  var p = planet();
  m.foodMult *= p.mult.food; m.woodMult *= p.mult.wood; m.goldMult *= p.mult.gold;
  m.sciMult *= p.mult.sci; m.ironMult = p.mult.iron;
  if (G.wb.pyramids) m.foodMult *= 1.5;
  if (G.wb.library) m.sciMult *= 1.6;
  if (G.wb.colosseum) { m.moodFlat += 2; m.defFlat += 4; }
  if (G.relicIds.gen) m.sciMult *= 1.3;
  if (G.relicIds.bio) m.foodMult *= 1.25;
  if (G.relicIds.ark) m.cityLimit += 1;
  if (G.relicIds.nav) m.shipMp += 2;
  return m;
}

function totalPop() {
  var s = 0;
  myCities().forEach(function (c) { s += c.pop; });
  return Math.max(1, s);
}

function cityMaxHp(c) {
  var m = mods();
  var def = 0;
  c.slots.slice(0, c.maxSlots).forEach(function (s) { if (s.type && BUILD[s.type].out.def) def += BUILD[s.type].out.def * LVL_MUL[s.lvl]; });
  var base = 20 + def * 0.7 + m.defFlat;
  if (G.relicIds.shield) base *= 1.5;
  return Math.round(base);
}

function territory(c) {
  var out = [];
  G.map.tiles.forEach(function (t) {
    if (t.city) return;
    if (hexDist(t, c) > 2) return;
    var other = null;
    G.cities.forEach(function (o) { if (o !== c && hexDist(t, o) < hexDist(t, c)) other = o; });
    if (!other) out.push(t);
  });
  return out;
}

function cityTerritoryTiles(c) { return territory(c); }

function inTerritory(t) {
  var best = null, bd = 99;
  myCities().forEach(function (c) { var d = hexDist(t, c); if (d < bd) { bd = d; best = c; } });
  if (!best || bd > 2) return null;
  var foeCloser = false;
  aiCities().forEach(function (c) { if (hexDist(t, c) < bd) foeCloser = true; });
  return foeCloser ? null : best;
}

/* ---------- экономика ---------- */
function yieldsPerTurn() {
  var m = mods();
  var y = { food: 0, wood: 0, gold: 0, sci: 0, iron: 0 };
  myCities().forEach(function (c) {
    y.food += 2; y.wood += 2; y.gold += 2; y.sci += 1;
    var tiles = cityTerritoryTiles(c).map(function (t) {
      var T = TERRAIN[t.terr];
      return { t: t, sc: T.food * 1.2 + T.wood + T.iron * 1.6 };
    }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 3 + c.pop);
    tiles.forEach(function (o) {
      var t = o.t, T = TERRAIN[t.terr];
      y.food += T.food; y.wood += T.wood;
      if (G.era >= 3) y.iron += T.iron;
      if (t.terr === 'plain') y.food += m.plainBonus;
    });
    c.slots.slice(0, c.maxSlots).forEach(function (s) {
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
  });
  Object.keys(G.imp).forEach(function (k) {
    var imp = G.imp[k], I = IMPROVE[imp.type];
    if (!I || !I.yield) return;
    for (var r in I.yield) {
      if (r === 'iron' && G.era < 3) { y.gold += 1; continue; }
      y[r] += I.yield[r];
    }
  });
  var popBonus = 1 + (totalPop() - 1) * 0.04;
  y.food *= m.foodMult * popBonus;
  y.wood *= m.woodMult * popBonus;
  y.gold *= m.goldMult * popBonus;
  y.sci *= m.sciMult * popBonus;
  y.iron *= (m.ironMult || 1) * popBonus;
  y.food -= totalPop() * 2.4;
  if (G.era < 3) y.iron = 0;
  return y;
}

function canAfford(cost) {
  if (G.promo) return true;
  for (var k in cost) if ((G.res[k] || 0) < cost[k]) return false;
  return true;
}
function pay(cost) {
  if (G.promo) return;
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
  return scaledCost(BUILD[type].cost, (lvl === 0 ? 1 : LVL_COST[lvl] * 0.85) * m.buildCost);
}
function unitCost(type) {
  var m = mods();
  var c = {};
  for (var k in UNITS[type].cost) c[k] = Math.round(UNITS[type].cost[k] * m.unitCost);
  return c;
}

/* ---------- город ---------- */
function cityById(id) { for (var i = 0; i < G.cities.length; i++) if (G.cities[i].id === id) return G.cities[i]; return null; }

function isCoastal(c) {
  for (var i = 0; i < NB.length; i++) {
    var t = G.map.map[hexKey(c.q + NB[i][0], c.r + NB[i][1])];
    if (t && t.terr === 'water') return true;
  }
  return false;
}

function buildInSlot(c, i, type) {
  if (!c || c.owner !== 'me') return false;
  var s = c.slots[i];
  if (!s || s.type) return false;
  if (i >= c.maxSlots) { toast('В колонии только ' + c.maxSlots + ' участка'); return false; }
  var B = BUILD[type];
  if (B.era && G.era < B.era) { toast('⛔ ' + B.name + ' откроется в эпохе «' + ERAS[B.era - 1].n + '»'); return false; }
  if (B.coastal && !isCoastal(c)) { toast('⛔ Порт нужен у воды'); return false; }
  if (B.unique && c.slots.some(function (x) { return x.type === type; })) { toast('Такое здание уже есть'); return false; }
  var cost = buildCostFor(type, 0);
  if (!canAfford(cost)) { toast('Не хватает: ' + costText(cost)); return false; }
  pay(cost);
  s.type = type; s.lvl = 1;
  log('Построено: ' + B.name + ' в ' + c.name);
  toast('🏗 ' + B.icon + ' ' + B.name);
  rebuildCityMesh(c); updateHUD(); refreshSheet();
  return true;
}

function upgradeSlot(c, i) {
  var s = c.slots[i];
  if (!s || !s.type) return false;
  if (s.lvl >= G.era) { toast('⛔ Уровень ограничен эпохой (' + G.era + ')'); return false; }
  var cost = buildCostFor(s.type, s.lvl);
  if (!canAfford(cost)) { toast('Не хватает: ' + costText(cost)); return false; }
  pay(cost);
  s.lvl++;
  log('Улучшено: ' + BUILD[s.type].name + ' → ' + s.lvl);
  toast('⬆️ ' + BUILD[s.type].icon + ' ур.' + s.lvl);
  rebuildCityMesh(c); updateHUD(); refreshSheet();
  return true;
}

/* ---------- войска ---------- */
function makeUnit(type, q, r) {
  var U = UNITS[type];
  return {
    type: type, side: 'me', q: q, r: r, hp: U.hp, maxHp: U.hp, mp: U.mp,
    kind: U.kind, id: 'u' + Math.random().toString(36).slice(2, 8)
  };
}
function unitMp(u) {
  var base = UNITS[u.type].mp + mods().moveFlat;
  if (u.kind === 'sea') base += mods().shipMp;
  var t = G.map.map[hexKey(u.q, u.r)];
  if (t && G.roads[hexKey(t.q, t.r)]) base += 1;
  return base;
}
function unitAtk(u) { return UNITS[u.type].atk + mods().atkFlat; }
function unitDef(u) { return UNITS[u.type].def + mods().unitDef; }
function attackRange(u) { return UNITS[u.type].range || 1; }

function freeAdjacent(q, r, sea) {
  for (var i = 0; i < NB.length; i++) {
    var t = G.map.map[hexKey(q + NB[i][0], r + NB[i][1])];
    if (!t || t.city) continue;
    var isWater = !!TERRAIN[t.terr].water;
    if (sea && !isWater) continue;
    if (!sea && isWater) continue;
    if (unitAt(t.q, t.r)) continue;
    return t;
  }
  return null;
}

function recruit(type) {
  if (type === 'ship') {
    var port = myCities().some(function (c) { return c.slots.some(function (s) { return s.type === 'port'; }); });
    if (!port) { toast('⛔ Нужен порт'); return false; }
  }
  if (G.units.length + G.ships.length >= 8) { toast('Максимум 8 отрядов'); return false; }
  var cost = unitCost(type);
  if (!canAfford(cost)) { toast('Не хватает: ' + costText(cost)); return false; }
  var isSea = UNITS[type].kind === 'sea';
  var spot = null;
  if (isSea) {
    var ports = myCities().filter(function (c) { return c.slots.some(function (s) { return s.type === 'port'; }); });
    if (ports.length) spot = freeAdjacent(ports[0].q, ports[0].r, true);
  } else {
    spot = freeAdjacent(myCities()[0].q, myCities()[0].r, false);
  }
  if (!spot) { toast('Нет свободной клетки'); return false; }
  pay(cost);
  var u = makeUnit(type, spot.q, spot.r);
  if (isSea) { u.kind = 'sea'; G.ships.push(u); }
  else G.units.push(u);
  u.mp = 0;
  log('Нанят: ' + UNITS[type].name);
  toast('⚔️ ' + UNITS[type].icon + ' ' + UNITS[type].name);
  syncUnits(); updateHUD(); refreshSheet();
  return true;
}

function cityLimit() { return 2 + G.era + mods().cityLimit; }

function canFoundCity(u) {
  if (!u || u.type !== 'settler') return false;
  var t = G.map.map[hexKey(u.q, u.r)];
  if (!t || TERRAIN[t.terr].water || t.city) return false;
  for (var i = 0; i < G.cities.length; i++) if (hexDist(G.cities[i], u) < 3) return false;
  return myCities().length < cityLimit();
}

function foundCity(u) {
  if (!canFoundCity(u)) {
    if (myCities().length >= cityLimit()) toast('Лимит городов: ' + cityLimit() + ' (растёт с эпохой)');
    else toast('Слишком близко к другому городу (нужно 3 гекса)');
    return false;
  }
  var cost = { food: 40, wood: 40 };
  if (!canAfford(cost)) { toast('Нужно: ' + costText(cost)); return false; }
  pay(cost);
  var name = CITY_NAMES[(G.cities.length * 3) % CITY_NAMES.length];
  var c = makeCity({ q: u.q, r: u.r }, 'me', -1, name, false);
  c.id = G.cities.length;
  G.cities.push(c);
  G.units = G.units.filter(function (x) { return x !== u; });
  var t = G.map.map[hexKey(c.q, c.r)];
  t.city = true; t.terr = 'plain';
  log('Основан город: ' + name);
  toast('🏙 Основан город: ' + name);
  buildCityMesh(c, G.worldCenter);
  rebuildCityMesh(c);
  computeFog(); updateFogMeshes(); syncUnits(); updateHUD();
  return true;
}

function reachable(u) {
  var start = G.map.map[hexKey(u.q, u.r)];
  var seen = {}; seen[hexKey(u.q, u.r)] = 0;
  var q = [start], out = [];
  var sea = u.kind === 'sea';
  while (q.length) {
    var cur = q.shift();
    var d = seen[hexKey(cur.q, cur.r)];
    if (d >= u.mp) continue;
    for (var i = 0; i < NB.length; i++) {
      var n = G.map.map[hexKey(cur.q + NB[i][0], cur.r + NB[i][1])];
      if (!n) continue;
      var isWater = !!TERRAIN[n.terr].water;
      if (sea && !isWater) continue;
      if (!sea && isWater) continue;
      var k = hexKey(n.q, n.r);
      if (seen[k] !== undefined) continue;
      if (unitAt(n.q, n.r)) continue;
      if (n.city) continue;
      seen[k] = d + 1;
      out.push(n); q.push(n);
    }
  }
  return out;
}

function moveUnit(u, t) {
  u.anim = { fq: u.q, fr: u.r, tq: t.q, tr: t.r, t: 0, dur: 0.35 };
  u.q = t.q; u.r = t.r;
  u.mp = 0;
  selUnit = null;
  drawHighlights();
  computeFog();
  updateFogMeshes();
  applyFogToUnits();
  updateHUD();
}

function attack(a, b) {
  var def = b.side === 'me' ? unitDef(b) : (b.def || 3);
  var bt = G.map.map[hexKey(b.q, b.r)];
  if (bt && bt.terr === 'hills') def *= 1.3;
  var atk = a.side === 'me' ? unitAtk(a) : (a.atk || 5);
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
      G.ships = G.ships.filter(function (x) { return x !== b; });
      toast('💀 Отряд погиб');
    } else if (b.kind === 'sea') {
      G.ships = G.ships.filter(function (x) { return x !== b; });
      G.res.gold += 25;
      toast('☠️ Корабль потоплен · +25 💰');
    } else {
      G.raiders = G.raiders.filter(function (x) { return x !== b; });
      G.res.gold += 25;
      toast('☠️ Рейдер уничтожен · +25 💰');
    }
  }
  syncUnits(); updateHUD();
}

/* ---------- осада городов ---------- */
function attackCity(a, c) {
  var def = cityMaxHp(c) * 0.06 + 3;
  var dmg = Math.max(2, Math.round(unitAtk(a) * 1.1 - def));
  c.hp -= dmg;
  a.mp = 0;
  spawnFx(c.mesh, dmg);
  toast('🏹 ' + c.name + ': ' + Math.max(0, Math.round(c.hp)) + ' защиты');
  if (c.hp <= 0) captureCity(c);
  syncUnits(); updateHUD();
}

function captureCity(c) {
  if (c.owner === 'me') return;
  var ai = G.ai[c.aiIdx];
  ai.defeated = true;
  ai.power = 0;
  c.owner = 'me';
  c.aiIdx = -1;
  c.hp = 30;
  c.maxSlots = 4;
  c.name = c.name + ' (наш)';
  toast('🏴 Город взят: ' + c.name);
  log('Город взят: ' + c.name);
  G.res.gold += 60;
  if (c.mesh) { clearGroup(c.mesh); cityGroup.remove(c.mesh); }
  buildCityMesh(c, G.worldCenter);
  rebuildCityMesh(c);
  checkPlanetWin();
}

function grantCityUnit(c) {
  if (G.units.length >= 10) return false;
  var pool = G.era >= 3 ? ['cav', 'arch', 'inf'] : (G.era >= 2 ? ['arch', 'inf'] : ['inf', 'scout']);
  var spot = freeAdjacent(c.q, c.r, false);
  if (!spot) return false;
  var type = pick(pool);
  var u = makeUnit(type, spot.q, spot.r);
  u.free = 1; u.mp = 0;
  G.units.push(u);
  syncUnits();
  toast('⚔️ ' + c.name + ' вырастил ' + UNITS[type].name);
  log('Город дал войско: ' + UNITS[type].name);
  return true;
}

/* ---------- рейдеры ---------- */
function spawnRaid(n) {
  for (var i = 0; i < n; i++) {
    var cands = G.map.tiles.filter(function (t) {
      return !TERRAIN[t.terr].water && !t.city && !unitAt(t.q, t.r) && hexDist(t, G.map.starts[0]) >= 4;
    });
    if (!cands.length) return;
    var t = pick(cands);
    var hp = 10 + G.era * 3;
    G.raiders.push({ type: 'raid', side: 'foe', kind: 'land', q: t.q, r: t.r, hp: hp, maxHp: hp, atk: 4 + G.era, def: 3 + G.era });
  }
  toast('🏴 На горизонте рейдеры!');
  log('Появились рейдеры');
}

function raidersTick() {
  G.raiders.forEach(function (r) {
    var city = null, cd = 99;
    myCities().forEach(function (c) { var d = hexDist(r, c); if (d < cd) { cd = d; city = c; } });
    if (!city) return;
    if (cd <= 1) {
      city.hp -= Math.max(1, Math.round(r.atk - cityMaxHp(city) * 0.04));
      if (city.hp <= 0) {
        city.hp = Math.round(cityMaxHp(city) * 0.5);
        ['food', 'wood', 'gold'].forEach(function (k) { G.res[k] -= Math.floor(G.res[k] * 0.25); });
        toast('🔥 ' + city.name + ' разграблен');
        log('Разграблен ' + city.name);
      }
      return;
    }
    var near = null;
    G.units.forEach(function (u) { if (hexDist(r, u) <= 1) near = u; });
    if (near) { attack(r, near); return; }
    var best = null, bd = 999;
    NB.forEach(function (d2) {
      var t = G.map.map[hexKey(r.q + d2[0], r.r + d2[1])];
      if (!t || TERRAIN[t.terr].water || t.city) return;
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
  G.ai.forEach(function (a, i) {
    if (a.defeated) return;
    a.power += 0.45 + G.era * 0.22;
    a.mood = clamp(a.mood + (a.mood < 5 ? 0.12 : -0.06), 0, 10);
    if (a.peace > 0) { a.peace--; G.res.gold += 2 + m.pactGold; }
    if (a.mood <= 2 && Math.random() < 0.3) spawnRaid(1);
    var c = G.cities.filter(function (x) { return x.owner === 'ai' && x.aiIdx === i; })[0];
    if (c) { c.hp = Math.min(cityMaxHp(c), c.hp + 2); rebuildAIcity(c); }
  });
}

function aiWondersTick() {
  WONDERS.forEach(function (w) {
    if (G.wb[w.id] || (G.aiWon && G.aiWon[w.id])) return;
    G.aw[w.id] = (G.aw[w.id] || 0) + w.aiRate;
    if (G.aw[w.id] >= 100) {
      G.aiWon = G.aiWon || {};
      G.aiWon[w.id] = 1;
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
  updateHUD(); refreshSheet();
}

/* ---------- маяк и победа ---------- */
function buildBeacon() {
  if (!canAfford(BEACON.cost)) { toast('Не хватает: ' + costText(BEACON.cost)); return; }
  pay(BEACON.cost);
  G.beacon = 1;
  log('Построен МАЯК');
  toast('🗼 МАЯК построен! Планета наша');
  setTimeout(function () { winPlanet(); }, 700);
}

function checkPlanetWin() {
  if (G.over) return;
  if (G.beacon) { winPlanet(); return; }
  if (aiCities().length === 0) winPlanet();
}

function winPlanet() {
  if (G.over) return;
  G.over = true;
  saveGame();
  queueModal({ type: 'planetwin' });
}

function nextPlanet(relicId) {
  if (relicId) G.relics.push(relicId);
  var next = G.planetIdx + 1;
  if (next >= G.planetCount) { queueModal({ type: 'runend' }); return; }
  var promo = G.promo, size = G.size, relics = G.relics.slice();
  newGame({ size: size, planetIdx: next, relics: relics, promo: promo });
  initMaterials();
  buildWorld();
  updateHUD();
  toast('🚀 Высадка на ' + planet().name + ': ' + planet().law);
}

/* ---------- улучшения ---------- */
function improveCost(type) {
  var m = mods();
  return scaledCost(IMPROVE[type].cost, m.buildCost);
}

function improveTile(t, type) {
  var I = IMPROVE[type];
  if (!I) return;
  if (I.era && G.era < I.era) { toast('⛔ Откроется в эпохе «' + ERAS[I.era - 1].n + '»'); return; }
  if (G.imp[hexKey(t.q, t.r)]) { toast('Здесь уже есть улучшение'); return; }
  if (TERRAIN[t.terr].water) { toast('В воду не построить'); return; }
  if (!inTerritory(t)) { toast('Вне территории города'); return; }
  var cost = improveCost(type);
  if (!canAfford(cost)) { toast('Не хватает: ' + costText(cost)); return; }
  pay(cost);
  G.imp[hexKey(t.q, t.r)] = { type: type };
  if (type === 'road') G.roads[hexKey(t.q, t.r)] = 1;
  toast(I.icon + ' ' + I.name + ' построена');
  log(I.name + ' на ' + t.q + ',' + t.r);
  buildImprovements(G.worldCenter);
  updateHUD(); refreshSheet();
}

/* ---------- туман ---------- */
function computeFog() {
  G.fog.visible = {};
  function reveal(q, r, rad) {
    for (var dq = -rad; dq <= rad; dq++) {
      for (var dr = Math.max(-rad, -dq - rad); dr <= Math.min(rad, -dq + rad); dr++) {
        var t = G.map.map[hexKey(q + dq, r + dr)];
        if (!t) continue;
        var k = hexKey(t.q, t.r);
        G.fog.visible[k] = 1;
        G.fog.explored[k] = 1;
      }
    }
  }
  myCities().forEach(function (c) { reveal(c.q, c.r, 3); });
  G.units.forEach(function (u) { reveal(u.q, u.r, UNITS[u.type].vision || 2); });
  G.ships.forEach(function (u) { reveal(u.q, u.r, 2); });
}

/* ---------- ход ---------- */
function endTurn() {
  if (!G || G.over || modalOpen) return;
  var y = yieldsPerTurn();
  G.res.food += y.food; G.res.wood += y.wood; G.res.gold += y.gold;
  G.res.sci += y.sci; G.res.iron += y.iron;

  if (y.food > 0) {
    G.foodStore = (G.foodStore || 0) + y.food;
    if (G.foodStore >= 44 + totalPop() * 16) {
      G.foodStore = 0;
      var c = myCities()[0];
      if (c) { c.pop++; grantCityUnit(c); }
      toast('👥 Население выросло');
      log('Население +1');
    }
  }
  G.eraProg += y.sci;
  myCities().forEach(function (c) { c.hp = Math.min(cityMaxHp(c), c.hp + 2); });

  G.units.forEach(function (u) { u.mp = unitMp(u); });
  G.ships.forEach(function (u) { u.mp = unitMp(u); });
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
  if (G.turn > CFG.TURNS) { toast('⏳ Время планеты истекло'); winPlanet(); }

  computeFog();
  updateFogMeshes();
  applyFogToUnits();
  syncUnits();
  updateHUD();
  floatIncome(y);
  saveGame();
}

function floatIncome(y) {
  var c = myCities()[0];
  if (!c) return;
  var w = hexToWorld(c.q, c.r);
  var txt = '🌾' + (y.food >= 0 ? '+' : '') + Math.round(y.food) + '  🪵+' + Math.round(y.wood) +
    '  💰+' + Math.round(y.gold) + '  📚+' + Math.round(y.sci);
  floatAt(new THREE.Vector3(w.x - G.worldCenter.x, 4.2 + G.era * 0.3, w.z - G.worldCenter.z), txt, '#bfe0a0');
}

/* ---------- эпохи ---------- */
function advanceEra() {
  if (G.era >= 4) return;
  G.era++;
  G.eraStart = G.turn;
  G.eraProg = 0;
  var forests = G.map.tiles.filter(function (t) { return t.terr === 'forest'; });
  shuffle(forests).slice(0, 3).forEach(function (t) { t.terr = 'plain'; });
  myCities().forEach(function (c) { c.hp = cityMaxHp(c); grantCityUnit(c); });
  log('Новая эпоха: ' + ERAS[G.era - 1].n);
  buildWorld();
  updateHUD();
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
  else if (o.type === 'planetwin') renderPlanetWin();
  else if (o.type === 'runend') renderRunEnd();
  else { modalOpen = false; nextModal(); }
}
function closeModal() {
  modalOpen = false;
  $('modalWrap').classList.remove('on');
  setTimeout(function () { nextModal(); updateHUD(); }, 80);
}

function queueEvent() {
  var pool = EVENTS.filter(function (e) { return !e.used; });
  if (!pool.length) { EVENTS.forEach(function (e) { e.used = false; }); pool = EVENTS; }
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
  switch (o.e) {
    case 'gold': G.res.gold = Math.max(0, G.res.gold + o.v); break;
    case 'wood': G.res.wood = Math.max(0, G.res.wood + o.v); break;
    case 'food': G.res.food = Math.max(0, G.res.food + o.v); break;
    case 'sci': G.res.sci = Math.max(0, G.res.sci + o.v); break;
    case 'iron': G.res.iron += o.v; break;
    case 'mood': G.ai.forEach(function (a) { a.mood = clamp(a.mood + o.v, 0, 10); }); break;
    case 'def': myCities().forEach(function (c) { c.hp += o.v; }); break;
    case 'pop': var c0 = myCities()[0]; if (c0) c0.pop++; G.res.food = Math.max(0, G.res.food - 12); break;
    case 'burn': G.res.wood = Math.max(0, G.res.wood - 25); G.res.food += 10; break;
    case 'merc': if (G.res.gold >= 45 || G.promo) { pay({ gold: 45 }); var sp = freeAdjacent(myCities()[0].q, myCities()[0].r, false); if (sp) G.units.push(makeUnit('inf', sp.q, sp.r)); } break;
    case 'flood': var built = []; myCities().forEach(function (c) { c.slots.forEach(function (s) { if (s.type) built.push(s); }); }); if (built.length) { var b = pick(built); b.lvl = Math.max(1, b.lvl - 1); toast('🌊 Здание повреждено'); } break;
    case 'feast': G.res.food = Math.max(0, G.res.food - 20); G.ai.forEach(function (a) { a.mood = clamp(a.mood + 2, 0, 10); }); break;
    case 'stash': G.res.wood += 30; G.res.food += 20; break;
    case 'mason': if (G.res.gold >= 30 || G.promo) { pay({ gold: 30 }); var up = []; myCities().forEach(function (c) { c.slots.forEach(function (s) { if (s.type && s.lvl < G.era) up.push(s); }); }); if (up.length) { var b2 = pick(up); b2.lvl++; toast('⬆️ Здание улучшено'); } } break;
  }
}

/* ---------- счёт ---------- */
function score() {
  var s = 0;
  s += Math.round((G.res.food + G.res.wood + G.res.gold + G.res.iron) / 3);
  myCities().forEach(function (c) { c.slots.forEach(function (x) { if (x.type) s += x.lvl * 12; }); });
  s += myCities().length * 40;
  Object.keys(G.wb).forEach(function () { s += 120; });
  if (G.beacon) s += 200;
  myCities().forEach(function (c) { s += Math.round(c.hp * 1.2); });
  s += totalPop() * 10;
  G.ai.forEach(function (a) { s += Math.round(a.mood * 3) + (a.defeated ? 60 : 0); });
  s += G.units.length * 6 + G.ships.length * 8;
  s += (G.planetIdx) * 150;
  return s;
}

function rankFor(s) {
  if (s >= 1400) return { r: 'S', t: 'ЛЕГЕНДА ГАЛАКТИКИ', c: '#ffd479' };
  if (s >= 1000) return { r: 'A', t: 'ВЕЛИКИЙ КОЛОНИЗАТОР', c: '#8fe0ff' };
  if (s >= 700) return { r: 'B', t: 'КРЕПКАЯ ДЕРЖАВА', c: '#9fe08a' };
  if (s >= 450) return { r: 'C', t: 'МОЛОДАЯ КОЛОНИЯ', c: '#d8d8d8' };
  return { r: 'D', t: 'СКРОМНЫЙ ПОСАД', c: '#c8a07a' };
}

/* ---------- сохранение ---------- */
function saveGame() {
  try {
    var copy = JSON.parse(JSON.stringify(G, function (k, v) {
      if (k === 'mesh' || k === 'bar' || k === 'parts') return undefined;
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
    if (!data || !data.map || !data.cities) return false;
    G = data;
    G.modalQ = G.modalQ || [];
    G.units.forEach(function (u) { u.kind = u.kind || 'land'; });
    return true;
  } catch (e) { return false; }
}
function hasSave() { return !!localStorage.getItem('epoch_save'); }
