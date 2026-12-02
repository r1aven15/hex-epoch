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
  y.food -= G.pop * 2.4;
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
