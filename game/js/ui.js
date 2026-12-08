// Kickoff Kings — HUD and menus.
// The scoreboard, clock, banners and overlays are DOM on top of the canvas
// so they stay crisp in screenshots. ui.js owns every DOM element.

// formatClock turns seconds left into "MM:SS".
function formatClock(seconds) {
  var s = Math.max(0, Math.ceil(seconds));
  var m = Math.floor(s / 60);
  var r = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
}

// buildHud creates the scoreboard and hint bar and returns their handles.
function buildHud() {
  var hud = document.getElementById('hud');
  hud.innerHTML = '';
  var board = document.createElement('div');
  board.id = 'scoreboard';
  var home = document.createElement('span');
  home.className = 'team home';
  home.textContent = 'KINGS';
  var score = document.createElement('span');
  score.id = 'score';
  score.textContent = '0 - 0';
  var away = document.createElement('span');
  away.className = 'team away';
  away.textContent = 'ROVERS';
  var clock = document.createElement('span');
  clock.id = 'clock';
  clock.textContent = '01:00';
  var half = document.createElement('span');
  half.id = 'half';
  half.textContent = '1ST HALF';
  board.appendChild(home);
  board.appendChild(score);
  board.appendChild(away);
  board.appendChild(clock);
  board.appendChild(half);
  hud.appendChild(board);
  var hint = document.createElement('div');
  hint.id = 'hint';
  hint.textContent = 'WASD / Arrows move · J or Space pass · K shoot · Click pass · Shift sprint · Tab switch player · P pause';
  hud.appendChild(hint);
  return {
    board: board,
    score: score,
    clock: clock,
    half: half,
    hint: hint,
  };
}

// updateScoreboard refreshes the score, clock and half label.
function updateScoreboard(hud, game) {
  hud.score.textContent = game.score.blue + ' - ' + game.score.red;
  hud.clock.textContent = formatClock(game.clockLeft);
  hud.half.textContent = game.half === 1 ? '1ST HALF' : '2ND HALF';
}

// showBanner flashes a big centre message (GOAL, HALF TIME, FULL TIME).
function showBanner(text, subtext, color) {
  var b = document.getElementById('banner');
  b.innerHTML = '';
  var big = document.createElement('div');
  big.className = 'banner-big';
  big.textContent = text;
  if (color) big.style.color = color;
  b.appendChild(big);
  if (subtext) {
    var sub = document.createElement('div');
    sub.className = 'banner-sub';
    sub.textContent = subtext;
    b.appendChild(sub);
  }
  b.classList.remove('hidden');
}

function hideBanner() {
  document.getElementById('banner').classList.add('hidden');
}

// showMenu builds the start screen with the title, the controls and the
// kick-off button. onStart runs when the player kicks off.
function showMenu(onStart) {
  var menu = document.getElementById('menu');
  menu.innerHTML = '';
  var title = document.createElement('h1');
  title.textContent = 'KICKOFF KINGS';
  var sub = document.createElement('p');
  sub.className = 'tagline';
  sub.textContent = 'Five-a-side soccer under the lights. Outplay the Crimson Rovers.';
  var controls = document.createElement('div');
  controls.className = 'controls';
  var rows = [
    ['Move', 'WASD or Arrow keys'],
    ['Pass', 'J, Space, or click toward a teammate'],
    ['Shoot', 'K, or click toward the goal'],
    ['Sprint', 'Hold Shift (drains stamina)'],
    ['Switch player', 'Tab (or auto-switches to the closest King)'],
    ['Pause', 'P'],
  ];
  for (var i = 0; i < rows.length; i++) {
    var row = document.createElement('div');
    row.className = 'control-row';
    var k = document.createElement('span');
    k.className = 'control-key';
    k.textContent = rows[i][0];
    var v = document.createElement('span');
    v.textContent = rows[i][1];
    row.appendChild(k);
    row.appendChild(v);
    controls.appendChild(row);
  }
  var btn = document.createElement('button');
  btn.id = 'start-btn';
  btn.textContent = 'KICK OFF';
  btn.addEventListener('click', function () {
    onStart();
  });
  var note = document.createElement('p');
  note.className = 'note';
  note.textContent = 'Two 60-second halves. Most goals wins. Good luck, gaffer.';
  menu.appendChild(title);
  menu.appendChild(sub);
  menu.appendChild(controls);
  menu.appendChild(btn);
  menu.appendChild(note);
  menu.classList.remove('hidden');
}

function hideMenu() {
  document.getElementById('menu').classList.add('hidden');
}

// showFullTime shows the final score, the match stats and a rematch button.
function showFullTime(game, onRematch) {
  var over = document.getElementById('fulltime');
  over.innerHTML = '';
  var title = document.createElement('h1');
  title.textContent = 'FULL TIME';
  var final = document.createElement('div');
  final.className = 'final-score';
  final.textContent = 'KINGS ' + game.score.blue + ' - ' + game.score.red + ' ROVERS';
  var verdict = document.createElement('p');
  verdict.className = 'tagline';
  if (game.score.blue > game.score.red) {
    verdict.textContent = 'The Kings take it! Top bins all night.';
  } else if (game.score.blue < game.score.red) {
    verdict.textContent = 'The Rovers nick it. Demand a rematch.';
  } else {
    verdict.textContent = 'All square. Honours even under the lights.';
  }
  var stats = document.createElement('p');
  stats.className = 'note';
  stats.textContent = 'Shots — Kings ' + game.shots.blue + ' · Rovers ' + game.shots.red;
  var btn = document.createElement('button');
  btn.id = 'rematch-btn';
  btn.textContent = 'PLAY AGAIN';
  btn.addEventListener('click', function () {
    onRematch();
  });
  over.appendChild(title);
  over.appendChild(final);
  over.appendChild(verdict);
  over.appendChild(stats);
  over.appendChild(btn);
  over.classList.remove('hidden');
}

function hideFullTime() {
  document.getElementById('fulltime').classList.add('hidden');
}

// showPause toggles the pause overlay.
function showPause(show) {
  document.getElementById('pause').classList.toggle('hidden', !show);
}
