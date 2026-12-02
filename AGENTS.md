# ЭПОХИ — заметки для агентов

Мини-4X на гексах (Three.js, один файл index.html). Русский UI, мобильный + ПК.

## Файлы
- index.html — собранная игра
- build/head.html — разметка, CSS, меню (размер карты + промокод), Three.js r128
- build/app_core.js — конфиги, состояние, генерация карты, Three.js, камера, тач
- build/app_world.js — гексы по палитре планеты, декор, туман, города, юниты, корабли, улучшения, подписи, тап
- build/app_game.js — экономика, постройки, войска, бой, штурм, рейдеры, ИИ, чудеса, маяк, эпохи, кампания, промо, счёт, сохранение
- build/app_ui.js — HUD, шторки, модалки, инициализация

## Сборка
cat build/head.html build/app_core.js build/app_world.js build/app_game.js build/app_ui.js build/tail.html > index.html

## Отладка
G — состояние; G.res.wood=500; G.promo=true; captureCity(G.cities[1]); winPlanet();
Тест Playwright: 412x915, #btnPlay, #bTurn, модалки -> #modalBox .opt, шторка -> #sheetClose

## Правила
- Правки только в build/*, потом пересборка index.html
- После правок баланса прогнать 30 ходов
- Экономика: город обрабатывает 3 + pop гексов плюс все улучшения
- Промокод: EPOHI-OVERLORD-9000 (PROMO_CODE в app_ui.js)
