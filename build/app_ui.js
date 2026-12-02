/* ================= ЭПОХИ — интерфейс ================= */
var currentSheet = null;
var PROMO_CODE = 'EPOHI-OVERLORD-9000';

function toast(msg) {
  var el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  var box = $('toasts');
  while (box.children.length >= 3) box.removeChild(box.firstChild);
  box.appendChild(el);
  setTimeout(function () { el.classList.add('out'); }, 1800);
  setTimeout(function () { el.remove(); }, 2200);
}

function updateHUD() {
  if (!G) return;
  var p = planet();
  var era = ERAS[G.era - 1];
  var prog = G.era < 4 ? Math.min(100, Math.round(G.eraProg / CFG.ERA_SCI * 100)) : 100;
  var html = '';
  html += '<div class="chip era">' + p.icon + ' <b>' + p.name + '</b></div>';
  html += '<div class="chip">⏳ <b>' + ['I', 'II', 'III', 'IV'][G.era - 1] + ' ' + era.n + '</b>' + (G.era < 4 ? ' · ' + prog + '%' : '') + '</div>';
  html += '<div class="chip">🎯 <b>' + G.turn + '</b>/' + CFG.TURNS + '</div>';
  html += '<div class="chip">🌾 <b>' + fmt(G.res.food) + '</b></div>';
  html += '<div class="chip">🪵 <b>' + fmt(G.res.wood) + '</b></div>';
  html += '<div class="chip">💰 <b>' + fmt(G.res.gold) + '</b></div>';
  html += '<div class="chip">📚 <b>' + fmt(G.res.sci) + '</b></div>';
  if (G.era >= 3) html += '<div class="chip">⛏ <b>' + fmt(G.res.iron) + '</b></div>';
  html += '<div class="chip">👥 <b>' + totalPop() + '</b></div>';
  html += '<div class="chip">🏙 <b>' + myCities().length + '</b>/' + cityLimit() + '</div>';
  if (G.raiders.length) html += '<div class="chip" style="border-color:rgba(255,110,110,.5);color:#ffb3b3">🏴 <b>' + G.raiders.length + '</b></div>';
  if (G.promo) html += '<div class="chip" id="promoChip" style="border-color:rgba(255,215,110,.7);color:#ffd479">⚡ PROMO</div>';
  $('chips').innerHTML = html;
  var pc = $('promoChip');
  if (pc) pc.onclick = openPromo;
  $('bTurn').classList.toggle('off', !!(modalOpen || G.over));
}

function openSheet(title, html) {
  $('sheetTitle').textContent = title;
  $('sheetBody').innerHTML = html;
  $('sheet').classList.add('on');
}
function closeSheet() { $('sheet').classList.remove('on'); currentSheet = null; }
function refreshSheet() {
  if (currentSheet === 'city') openCity(G.selectedCity);
  else if (currentSheet === 'court') openCourt();
  else if (currentSheet === 'wonders') openWonders();
  else if (currentSheet === 'tile') { if (window.__lastTile) openTile(window.__lastTile); }
  else if (currentSheet === 'promo') openPromo();
}

/* ---------- ГОРОД ---------- */
function openCity(id) {
  currentSheet = 'city';
  var cities = myCities();
  if (!cities.length) { closeSheet(); return; }
  var c = cityById(id) || cities[0];
  if (c.owner !== 'me') c = cities[0];
  G.selectedCity = c.id;
  var y = yieldsPerTurn();
  var html = '';

  if (cities.length > 1) {
    html += '<div class="tabs">';
    cities.forEach(function (x) {
      html += '<button class="tab' + (x.id === c.id ? ' on' : '') + '" data-city="' + x.id + '">' + x.name + '</button>';
    });
    html += '</div>';
  }

  html += '<div class="row"><div class="av">' + (c.capital ? '🏛' : '🏘') + '</div><div class="nm">' + c.name +
    ' · население ' + c.pop +
    '<div class="sub">Доход: 🌾' + Math.round(y.food) + ' · 🪵' + Math.round(y.wood) + ' · 💰' + Math.round(y.gold) +
    ' · 📚' + Math.round(y.sci) + (G.era >= 3 ? ' · ⛏' + Math.round(y.iron) : '') +
    '<br>Обрабатывается ' + Math.min(3 + c.pop, cityTerritoryTiles(c).length) + ' гексов · население растит доход</div></div>' +
    '<div class="mini">🛡 ' + Math.round(c.hp) + '/' + cityMaxHp(c) + '</div></div>';

  html += '<div class="sec">РАЙОНЫ · ' + c.slots.slice(0, c.maxSlots).filter(function (s) { return s.type; }).length + '/' + c.maxSlots + '</div><div class="grid2">';
  for (var i = 0; i < c.maxSlots; i++) {
    var s = c.slots[i];
    if (!s.type) {
      html += '<div class="card"><div class="t" style="opacity:.45">+ Свободно</div><div class="d">Выбери постройку ниже</div></div>';
      continue;
    }
    var B = BUILD[s.type];
    var canUp = s.lvl < G.era;
    var cost = buildCostFor(s.type, s.lvl);
    var afford = canAfford(cost);
    html += '<div class="card built"><div class="t">' + B.icon + ' ' + B.name +
      ' <span class="lv">ур.' + s.lvl + '</span></div><div class="d">' + B.desc + '</div>' +
      (canUp
        ? '<div class="cost' + (afford ? '' : ' no') + '">⬆️ ' + costText(cost) + '</div><button data-up="' + i + '" data-cid="' + c.id + '"' + (afford ? '' : ' disabled') + '>УЛУЧШИТЬ</button>'
        : '<div class="cost">максимум для эпохи</div>') + '</div>';
  }
  html += '</div>';

  var freeSlot = c.slots.slice(0, c.maxSlots).some(function (s) { return !s.type; });
  html += '<div class="sec">ПОСТРОИТЬ</div><div class="grid2">';
  BUILD_KEYS.forEach(function (k) {
    var B = BUILD[k];
    var locked = B.era && G.era < B.era;
    var coastal = B.coastal && !isCoastal(c);
    var dup = B.unique && c.slots.some(function (s) { return s.type === k; });
    var cost = buildCostFor(k, 0);
    var afford = canAfford(cost);
    var can = afford && freeSlot && !locked && !dup && !coastal;
    html += '<div class="card"><div class="t">' + B.icon + ' ' + B.name + '</div><div class="d">' + B.desc + '</div>' +
      '<div class="cost' + (afford ? '' : ' no') + '">' + costText(cost) +
      (locked ? ' · 🔒 ' + ERAS[B.era - 1].n : '') + (coastal ? ' · ⚓ нужен берег' : '') + '</div>' +
      '<button data-build="' + k + '" data-cid="' + c.id + '"' + (can ? '' : ' disabled') + '>' +
      (dup ? 'УЖЕ ЕСТЬ' : locked ? 'ЗАКРЫТО' : coastal ? 'НЕ У ВОДЫ' : 'ПОСТРОИТЬ') + '</button></div>';
  });
  html += '</div>';

  html += '<div class="sec">ВОЙСКО · ' + (G.units.length + G.ships.length) + '/8</div>' +
    '<div style="font-size:11.5px;line-height:1.55;opacity:.68;padding:0 4px 8px">Город сам выращивает защитников: при росте населения и при смене эпохи появляется бесплатный отряд рядом с городом.</div>';
  ['inf', 'arch', 'cav', 'scout', 'settler', 'ship'].forEach(function (t) {
    var U = UNITS[t], cc = unitCost(t), aff = canAfford(cc);
    var needPort = t === 'ship' && !myCities().some(function (x) { return x.slots.some(function (s) { return s.type === 'port'; }); });
    html += '<div class="row"><div class="av">' + U.icon + '</div><div class="nm">' + U.name +
      '<div class="sub">⚔' + (U.atk + mods().atkFlat) + ' · 🛡' + (U.def + mods().unitDef) + ' · ❤' + U.hp + ' · 👣' + (U.mp + mods().moveFlat) + '</div></div>' +
      '<button class="mini gold" data-recruit="' + t + '"' + (aff && !needPort ? '' : ' disabled') + '>' + (needPort ? '⚓ порт' : costText(cc)) + '</button></div>';
  });

  html += '<div class="sec">УЛУЧШЕНИЯ ВНЕ ГОРОДА</div>' +
    '<div style="font-size:12px;line-height:1.6;opacity:.7;padding:0 4px 6px">Тапни любой гекс рядом с городом — там можно поставить ферму, лесопилку, шахту или дорогу. Они дают доход каждый ход.</div>';

  if (G.decrees.length) {
    html += '<div class="sec">УКАЗЫ ИМПЕРИИ</div><div class="row" style="flex-wrap:wrap;gap:6px">';
    G.decrees.forEach(function (id) {
      var d = DEC_BY_ID[id];
      html += '<span class="chip">' + d.icon + ' <b>' + d.name + '</b></span>';
    });
    html += '</div>';
  }

  if (G.promo) {
    html += '<div class="sec">ПРОМО-РЕЖИМ</div><div style="display:flex;gap:6px;padding:0 2px 8px">' +
      '<button class="mini" data-promo="era">⚡ Эпоха</button>' +
      '<button class="mini" data-promo="win">🏁 Победа</button>' +
      '<button class="mini" data-promo="res">💎 +999</button></div>';
  }

  html += '<div class="sec">ЖУРНАЛ</div><div style="font-size:11.5px;line-height:1.6;opacity:.62;padding:0 4px 10px">' +
    G.log.slice(0, 8).map(function (l) { return '· ' + l; }).join('<br>') + '</div>';

  openSheet('Город', html);
}

/* ---------- ГЕКС ---------- */
function openTile(t) {
  currentSheet = 'tile';
  window.__lastTile = t;
  var T = TERRAIN[t.terr];
  var imp = G.imp[hexKey(t.q, t.r)];
  var terr = inTerritory(t);
  var html = '<div class="row"><div class="av">' + (t.terr === 'water' ? '🌊' : t.terr === 'forest' ? '🌲' : t.terr === 'hills' ? '⛰' : '🟩') + '</div>' +
    '<div class="nm">' + T.name + (imp ? ' · ' + IMPROVE[imp.type].name : '') +
    '<div class="sub">🌾' + T.food + ' · 🪵' + T.wood + (T.iron ? ' · ⛏' + T.iron : '') + (terr ? ' · территория ' + terr.name : ' · ничей') + '</div></div></div>';

  var settler = G.units.filter(function (u) { return u.type === 'settler' && u.q === t.q && u.r === t.r; })[0];
  if (settler) {
    var ok = canFoundCity(settler);
    html += '<div class="sec">КОЛОНИСТ</div><div class="card"><div class="t">👷 Основать город</div>' +
      '<div class="d">Нужно 40 🌾 и 40 🪵, не ближе 3 гексов к другим городам. Лимит: ' + myCities().length + '/' + cityLimit() + '</div>' +
      '<button data-found="' + settler.id + '"' + (ok ? '' : ' disabled') + '>' + (ok ? 'ОСНОВАТЬ ГОРОД' : 'НЕЛЬЗЯ ЗДЕСЬ') + '</button></div>';
  }

  if (terr && !t.city && t.terr !== 'water') {
    html += '<div class="sec">УЛУЧШЕНИЯ</div><div class="grid2">';
    Object.keys(IMPROVE).forEach(function (k) {
      var I = IMPROVE[k];
      var locked = I.era && G.era < I.era;
      var cost = improveCost(k);
      var aff = canAfford(cost) && !imp && !locked;
      html += '<div class="card"><div class="t">' + I.icon + ' ' + I.name + '</div><div class="d">' + I.desc + '</div>' +
        '<div class="cost' + (canAfford(cost) ? '' : ' no') + '">' + costText(cost) + (locked ? ' · 🔒 ' + ERAS[I.era - 1].n : '') + '</div>' +
        '<button data-imp="' + k + '" data-q="' + t.q + '" data-r="' + t.r + '"' + (aff ? '' : ' disabled') + '>' +
        (imp ? (imp.type === k ? 'УЖЕ ЕСТЬ' : 'ЗАНЯТО') : 'ПОСТРОИТЬ') + '</button></div>';
    });
    html += '</div>';
  } else if (!terr && !t.city) {
    html += '<div class="sec">ВНЕ ТЕРРИТОРИИ</div><div style="font-size:12px;line-height:1.6;opacity:.7;padding:0 4px 8px">' +
      'Построй город ближе (колонистом) или расширь границы — тогда здесь можно будет строить.</div>';
  }

  openSheet('Гекс', html);
}

/* ---------- ДВОР ---------- */
function openCourt() {
  currentSheet = 'court';
  var html = '<div class="sec">СОСЕДИ</div>';
  G.ai.forEach(function (a, i) {
    var col = a.mood >= 7 ? '#7fe08a' : a.mood >= 4 ? '#ffd479' : '#ff7a6a';
    html += '<div class="row"><div class="av">' + a.icon + '</div><div class="nm">' + a.name + (a.defeated ? ' · разбит' : '') +
      '<div class="sub">Сила ' + a.power.toFixed(0) + ' · Настроение ' + a.mood.toFixed(1) + '/10' + (a.peace > 0 ? ' · 🕊 мир ' + a.peace : '') + '</div>' +
      '<div class="mood" style="height:8px"><i style="width:' + (a.mood * 10) + '%;background:' + col + '"></i></div></div></div>';
    if (!a.defeated) {
      html += '<div style="display:flex;gap:6px;margin:-2px 0 10px 4px">' +
        '<button class="mini" data-gift="' + i + '">🎁 Подарок · 25💰</button>' +
        '<button class="mini ' + (a.mood >= 6 ? 'gold' : '') + '" data-pact="' + i + '"' + (a.mood >= 6 ? '' : ' disabled') + '>🕊 Пакт</button></div>';
    }
  });
  html += '<div class="sec">КАК ЭТО РАБОТАЕТ</div><div style="font-size:12px;line-height:1.65;opacity:.72;padding:0 4px 8px">' +
    'Подарок поднимает настроение на +2. При 6+ можно заключить пакт: 10 ходов мира и торговля. ' +
    'Чем ниже настроение, тем чаще рейды. Чужой город можно взять войсками — тогда сосед выбывает.</div>';
  openSheet('Двор', html);
}

function giftTo(i) {
  if (!canAfford({ gold: 25 })) { toast('Нужно 25 золота'); return; }
  pay({ gold: 25 });
  G.ai[i].mood = clamp(G.ai[i].mood + 2 + mods().moodFlat, 0, 10);
  toast('🎁 ' + G.ai[i].name + ' доволен (+2)');
  log('Подарок ' + G.ai[i].name);
  updateHUD(); refreshSheet();
}
function pactWith(i) {
  var a = G.ai[i];
  if (a.mood < 6) { toast('Нужно настроение 6+'); return; }
  a.peace = 10; a.mood = clamp(a.mood + 1, 0, 10);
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
      '<div class="d">' + w.desc + '</div><div class="cost' + (aff ? '' : ' no') + '">' + costText(w.cost) + '</div>' +
      (mine ? '<div class="cost" style="color:#8fe08a">✔ ПОСТРОЕНО</div>'
        : lost ? '<div class="cost no">✖ УПУЩЕНО</div>'
          : '<div class="cost">Соседи: ' + prog + '%</div>' +
            '<div class="mood" style="margin:4px 0 0"><i style="width:' + prog + '%;background:#ff7a6a"></i></div>' +
            '<button data-wonder="' + w.id + '"' + (aff ? '' : ' disabled') + '>ПОСТРОИТЬ</button>') + '</div>';
  });
  html += '</div>';

  html += '<div class="sec">ПОБЕДА НА ПЛАНЕТЕ</div>';
  html += '<div class="card' + (G.beacon ? ' built' : '') + '"><div class="t">' + BEACON.icon + ' ' + BEACON.name + '</div>' +
    '<div class="d">Построй маяк — и планета твоя. Альтернатива: взять все чужие города.</div>' +
    (G.beacon ? '<div class="cost" style="color:#8fe08a">✔ ПОСТРОЕН</div>'
      : '<div class="cost' + (canAfford(BEACON.cost) ? '' : ' no') + '">' + costText(BEACON.cost) + '</div>' +
        '<button data-beacon="1"' + (canAfford(BEACON.cost) ? '' : ' disabled') + '>ПОСТРОИТЬ МАЯК</button>') + '</div>';
  openSheet('Чудеса', html);
}

/* ---------- ПРОМО ---------- */
function openPromo() {
  currentSheet = 'promo';
  var html = '<div class="sec">ПРОМО-РЕЖИМ</div>' +
    '<div style="font-size:12.5px;line-height:1.6;opacity:.75;padding:0 4px 10px">' +
    'Промокод даёт бесплатные постройки, войска и указы, плюс кнопки «Эпоха» и «Победа» для быстрой проверки кампании.</div>' +
    '<div class="card"><div class="t">⚡ Активен</div><div class="d">Все траты бесплатны</div>' +
    '<div style="display:flex;gap:6px;margin-top:8px">' +
    '<button class="mini" data-promo="era">⚡ Следующая эпоха</button>' +
    '<button class="mini gold" data-promo="win">🏁 Победа на планете</button>' +
    '</div><button class="mini" data-promo="off" style="margin-top:6px;width:100%">Выключить промо</button></div>';
  openSheet('Промо', html);
}

/* ---------- модалки ---------- */
function showModal(html) { $('modalBox').innerHTML = html; $('modalWrap').classList.add('on'); }

function renderEvent(e) {
  var html = '<h3>' + e.t + '</h3><div class="sub">' + e.d + '</div>';
  e.o.forEach(function (o, i) { html += '<button class="opt" data-ev="' + i + '">' + o.l + '</button>'; });
  showModal(html);
  $('modalBox').querySelectorAll('[data-ev]').forEach(function (b) {
    b.onclick = function () {
      applyEvent(e.o[parseInt(b.getAttribute('data-ev'), 10)]);
      log(e.t);
      updateHUD(); closeModal();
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
      toast('📜 Указ: ' + d.name);
      myCities().forEach(function (c) { c.hp = Math.min(cityMaxHp(c), c.hp + 2); });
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
    (G.era === 3 ? '⛏ Открылись <b>шахты</b> и железо на холмах<br>' : '') +
    (G.era === 2 ? '🌲 Часть лесов вырублена<br>' : '') +
    '🏙 Города восстановили защиту' + (next ? '<br><br>До следующей эпохи: «' + next + '»' : '') + '</div>' +
    '<button class="opt" data-ok="1" style="text-align:center;font-weight:900">ПРОДОЛЖИТЬ</button>';
  showModal(html);
  $('modalBox').querySelector('[data-ok]').onclick = function () { closeModal(); };
}

function renderPlanetWin() {
  var last = (G.planetIdx + 1 >= G.planetCount);
  var html = '<h3 style="color:#ffd479">ПЛАНЕТА ЗАХВАЧЕНА</h3>' +
    '<div class="sub">' + planet().icon + ' ' + planet().name + ' под контролем.<br>Очки за планету: <b>' + score() + '</b></div>';
  if (last) {
    html += '<button class="opt" data-fin="1" style="text-align:center;font-weight:900">ЗАВЕРШИТЬ ЗАБЕГ</button>';
    showModal(html);
    $('modalBox').querySelector('[data-fin]').onclick = function () { closeModal(); queueModal({ type: 'runend' }); };
    return;
  }
  var owned = {};
  G.relics.forEach(function (r) { owned[r] = 1; });
  var opts = shuffle(RELICS.filter(function (r) { return !owned[r.id]; })).slice(0, 3);
  html += '<div class="sec" style="margin-top:10px">ВЫБЕРИ РЕЛИКВИЮ НА ДАЛЬШЕЙШЕЕ</div>';
  opts.forEach(function (r, i) {
    html += '<button class="opt" data-relic="' + i + '">' + r.icon + ' ' + r.name + '<span class="e">' + r.desc + '</span></button>';
  });
  html += '<button class="opt" data-relic="-1" style="text-align:center;opacity:.7">Пропустить</button>';
  showModal(html);
  $('modalBox').querySelectorAll('[data-relic]').forEach(function (b) {
    b.onclick = function () {
      var idx = parseInt(b.getAttribute('data-relic'), 10);
      var rid = idx >= 0 ? opts[idx].id : null;
      closeModal();
      setTimeout(function () { nextPlanet(rid); }, 120);
    };
  });
}

function renderRunEnd() {
  var rk = rankFor(score());
  var html = '<h3>Забег завершён</h3>' +
    '<div style="font-size:44px;font-weight:900;color:' + rk.c + ';letter-spacing:.1em;text-align:center;margin:6px 0">' + rk.r + '</div>' +
    '<div style="text-align:center;font-size:12px;letter-spacing:.18em;opacity:.7;margin-bottom:12px">' + rk.t + '</div>' +
    '<div class="row"><div class="av">🎯</div><div class="nm">Очки<div class="sub">планет пройдено: ' + (G.planetIdx + 1) + ' из ' + G.planetCount + '</div></div><b style="font-size:18px">' + score() + '</b></div>' +
    '<div class="row"><div class="av">🏙</div><div class="nm">Города<div class="sub">' + myCities().length + ' · население ' + totalPop() + '</div></div></div>' +
    '<div class="row"><div class="av">💎</div><div class="nm">Реликвии<div class="sub">' + (G.relics.length ? G.relics.map(function (r) { var R = null; RELICS.forEach(function (x) { if (x.id === r) R = x; }); return R ? R.icon + ' ' + R.name : r; }).join(', ') : 'нет') + '</div></div></div>' +
    '<button class="opt" data-again="1" style="text-align:center;font-weight:900;margin-top:10px">НОВЫЙ ЗАБЕГ</button>';
  showModal(html);
  $('modalBox').querySelector('[data-again]').onclick = function () {
    localStorage.removeItem('epoch_save');
    var promo = G.promo, size = G.size;
    newGame({ size: size, planetIdx: 0, relics: [], promo: promo });
    initMaterials();
    buildWorld();
    updateHUD();
    closeModal();
  };
}

/* ---------- обновление мира ---------- */
function refreshWorld() {
  if (!G) return;
  if (!cityGroup) buildWorld();
  else { myCities().forEach(rebuildCityMesh); syncUnits(); }
  updateHUD();
}

/* ---------- запуск ---------- */
function startGame() {
  $('menu').classList.add('off');
  initMaterials();
  buildWorld();
  ensureLabels();
  updateHUD();
  closeSheet();
  if (!G.hintShown) {
    G.hintShown = 1;
    setTimeout(function () { toast('🏛 Открой ГОРОД и построй первый район'); }, 800);
    setTimeout(function () { toast('👷 Колонист основывает новые города'); }, 2800);
    setTimeout(function () { toast('🌫 Мир в тумане — води разведчиков'); }, 4800);
  }
}

var pendingSize = 'M';

function init() {
  if (typeof THREE === 'undefined') {
    document.body.innerHTML = '<div style="padding:40px;font-size:16px;line-height:1.6">Не удалось загрузить Three.js.<br>Проверь интернет и перезагрузи страницу.</div>';
    return;
  }
  initThree();
  setupControls();

  $('sizePick').addEventListener('click', function (e) {
    var b = e.target.closest('.sz'); if (!b) return;
    pendingSize = b.getAttribute('data-size');
    $('sizePick').querySelectorAll('.sz').forEach(function (x) { x.classList.toggle('on', x === b); });
  });

  $('promoBtn').onclick = function () {
    var v = ($('promoIn').value || '').trim().toUpperCase();
    if (v === PROMO_CODE) {
      $('promoState').textContent = '✓ промокод принят';
      $('promoState').style.color = '#8fe08a';
      window.__promoPending = true;
    } else {
      $('promoState').textContent = '✕ неверный код';
      $('promoState').style.color = '#ff8a8a';
    }
  };

  $('btnPlay').onclick = function () {
    newGame({ size: pendingSize, promo: !!window.__promoPending });
    saveGame();
    startGame();
  };
  $('btnContinue').onclick = function () {
    if (loadGame()) startGame();
    else { newGame({ size: pendingSize }); saveGame(); startGame(); }
  };
  if (hasSave()) $('btnContinue').style.display = 'inline-block';

  $('bTurn').onclick = function () { endTurn(); };
  $('bCity').onclick = function () { openCity(G.selectedCity); };
  $('bCourt').onclick = function () { openCourt(); };
  $('bWonders').onclick = function () { openWonders(); };
  $('sheetClose').onclick = closeSheet;
  $('sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') closeSheet(); });

  $('sheetBody').addEventListener('click', function (e) {
    var t = e.target;
    if (t.tagName !== 'BUTTON') t = t.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-up')) upgradeSlot(cityById(parseInt(t.getAttribute('data-cid'), 10)), parseInt(t.getAttribute('data-up'), 10));
    else if (t.hasAttribute('data-build')) {
      var c = cityById(parseInt(t.getAttribute('data-cid'), 10));
      var idx = c.slots.slice(0, c.maxSlots).findIndex(function (s) { return !s.type; });
      buildInSlot(c, idx, t.getAttribute('data-build'));
    }
    else if (t.hasAttribute('data-recruit')) recruit(t.getAttribute('data-recruit'));
    else if (t.hasAttribute('data-city')) openCity(parseInt(t.getAttribute('data-city'), 10));
    else if (t.hasAttribute('data-gift')) giftTo(parseInt(t.getAttribute('data-gift'), 10));
    else if (t.hasAttribute('data-pact')) pactWith(parseInt(t.getAttribute('data-pact'), 10));
    else if (t.hasAttribute('data-wonder')) buildWonder(t.getAttribute('data-wonder'));
    else if (t.hasAttribute('data-beacon')) buildBeacon();
    else if (t.hasAttribute('data-imp')) {
      var q = parseInt(t.getAttribute('data-q'), 10), r = parseInt(t.getAttribute('data-r'), 10);
      var tile = G.map.map[hexKey(q, r)];
      if (tile) improveTile(tile, t.getAttribute('data-imp'));
    }
    else if (t.hasAttribute('data-found')) {
      var uid = t.getAttribute('data-found');
      var u = G.units.filter(function (x) { return x.id === uid; })[0];
      if (u && foundCity(u)) closeSheet();
    }
    else if (t.hasAttribute('data-promo')) {
      var what = t.getAttribute('data-promo');
      if (what === 'era') { if (G.era < 4) { advanceEra(); closeSheet(); } }
      else if (what === 'win') { closeSheet(); winPlanet(); }
      else if (what === 'res') { G.res.food += 999; G.res.wood += 999; G.res.gold += 999; G.res.sci += 999; G.res.iron += 999; updateHUD(); toast('💎 +999 всего'); }
      else if (what === 'off') { G.promo = false; closeSheet(); updateHUD(); toast('Промо выключен'); }
    }
  });

  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!modalOpen) endTurn(); }
    if (e.code === 'Escape') closeSheet();
  });

  newGame({ size: 'M' });
  initMaterials();
  buildWorld();
  ensureLabels();
  updateHUD();
  window.__loopStarted = true;
  render(0);
}

window.addEventListener('load', init);
