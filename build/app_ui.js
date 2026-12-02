/* ================= ЭПОХИ — интерфейс ================= */
var currentSheet = null;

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
  var era = ERAS[G.era - 1];
  var prog = G.era < 4 ? Math.min(100, Math.round(G.eraProg / CFG.ERA_SCI * 100)) : 100;
  var html = '';
  html += '<div class="chip era">⏳ <b>' + ['I', 'II', 'III', 'IV'][G.era - 1] + ' ' + era.n + '</b>' + (G.era < 4 ? ' · ' + prog + '%' : '') + '</div>';
  html += '<div class="chip">🎯 <b>' + G.turn + '</b>/' + CFG.TURNS + '</div>';
  var evIn = 4 - (G.turn % 4);
  html += '<div class="chip" style="opacity:.85">🎲 через <b>' + (evIn === 4 ? 4 : evIn) + '</b></div>';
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
  if (G.turn === 1 && !G.hintShown) {
    G.hintShown = 1;
    setTimeout(function () { toast('🏛 Открой ГОРОД и построй первый район'); }, 700);
    setTimeout(function () { toast('⚔️ Синие отряды — твои: тапни отряд, потом клетку'); }, 2600);
    setTimeout(function () { toast('⏭ ХОД приносит ресурсы, события и указы'); }, 4500);
  }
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
