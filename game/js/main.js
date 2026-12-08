// Kickoff Kings — match loop and state machine.
// Owns the match state, keyboard/mouse input, the clock, halves, goals,
// kickoffs and the deterministic demo scenes (?scene=...) used for
// screenshots. Rendering lives in render.js, rules in ball.js/players.js.
var HALF_LENGTH = 60;
var GOAL_CELEBRATION = 2.6;
var HALFTIME_BREAK = 3.0;

var game = {
  phase: 'menu',
  paused: false,
  teams: null,
  ball: null,
  active: null,
  crowd: null,
  rng: makeRng(20261208),
  sfx: createSoundFX(),
  hud: null,
  score: { blue: 0, red: 0 },
  shots: { blue: 0, red: 0 },
  half: 1,
  clockLeft: HALF_LENGTH,
  goalTimer: 0,
  halftimeTimer: 0,
  goalFlash: 0,
  goalScorer: null,
  excitement: 0,
  confetti: [],
  effects: [],
  time: 0,
  input: { up: false, down: false, left: false, right: false, sprint: false },
};

// applyKickoff places both teams for a kickoff and gives the ball to the
// kicking team's forward.
function applyKickoff(kickTeam) {
  var spots = kickoffSpots(game.teams, kickTeam);
  for (var i = 0; i < spots.length; i++) {
    var s = spots[i];
    s.player.x = s.x;
    s.player.y = s.y;
    s.player.vx = 0;
    s.player.vy = 0;
    s.player.stamina = 100;
    s.player.tackleCd = 0;
    s.player.tackleHold = 0;
    s.player.dir = s.player.team === 'blue' ? 0 : Math.PI;
  }
  resetBall(game.ball);
  var kickers = kickTeam === 'blue' ? game.teams.blue : game.teams.red;
  var fw = null;
  for (var j = 0; j < kickers.length; j++) {
    if (kickers[j].role === 'FW') fw = kickers[j];
  }
  game.ball.owner = fw;
  game.ball.lastTouch = fw;
  fw.grace = 0.8; // the kickoff taker cannot be tackled in the first touch
  game.active = chooseActivePlayer(game.teams.blue, game.ball);
}

// startMatch resets everything and kicks off the first half.
function startMatch() {
  game.teams = buildTeams();
  game.ball = createBall();
  game.score = { blue: 0, red: 0 };
  game.shots = { blue: 0, red: 0 };
  game.half = 1;
  game.clockLeft = HALF_LENGTH;
  game.goalFlash = 0;
  game.goalScorer = null;
  game.excitement = 0;
  game.confetti = [];
  game.effects = [];
  game.paused = false;
  applyKickoff('blue');
  game.phase = 'playing';
  hideMenu();
  hideFullTime();
  hideBanner();
  showPause(false);
  updateScoreboard(game.hud, game);
  game.sfx.whistle(1);
}

// spawnConfetti bursts coloured paper from the goal that was just scored.
function spawnConfetti(scorer) {
  var gx = scorer === 'blue' ? pitchRight() : PITCH.x;
  var colors = ['#ffd94d', '#ffffff', '#2f7fe0', '#e04040', '#5ee06e'];
  for (var i = 0; i < 130; i++) {
    game.confetti.push({
      x: gx + game.rng.range(-30, 30),
      y: PITCH.centreY + game.rng.range(-70, 70),
      vx: game.rng.range(-90, 90) + (scorer === 'blue' ? -40 : 40),
      vy: game.rng.range(-190, -40),
      color: colors[i % colors.length],
      life: game.rng.range(1.2, 2.4),
      age: 0,
    });
  }
}

// onGoal runs the celebration when updateBall reports a goal.
function onGoal(scorer) {
  game.score[scorer]++;
  game.goalScorer = scorer;
  game.goalFlash = 1;
  game.excitement = 1;
  game.goalTimer = GOAL_CELEBRATION;
  game.phase = 'goal';
  // Park the ball just inside the net for the celebration.
  game.ball.inGoal = true;
  game.ball.owner = null;
  game.ball.vx = 0;
  game.ball.vy = 0;
  game.ball.vz = 0;
  game.ball.x = scorer === 'blue' ? pitchRight() + 14 : PITCH.x - 14;
  game.ball.y = PITCH.centreY + game.rng.range(-30, 30);
  spawnConfetti(scorer);
  game.sfx.goalCheer();
  updateScoreboard(game.hud, game);
}

// endHalf moves to half-time, or to full-time when the second half ends.
function endHalf() {
  if (game.half === 1) {
    game.half = 2;
    game.clockLeft = HALF_LENGTH;
    game.halftimeTimer = HALFTIME_BREAK;
    game.phase = 'halftime';
    showBanner('HALF TIME', 'Kings ' + game.score.blue + ' - ' + game.score.red + ' Rovers', '#ffffff');
    game.sfx.whistle(2);
  } else {
    game.phase = 'fulltime';
    game.sfx.whistle(3);
    showFullTime(game, startMatch);
  }
  updateScoreboard(game.hud, game);
}

// bestPassTarget picks the teammate best aligned with an aim direction.
function bestPassTarget(passer, aimX, aimY) {
  var mates = outfield(game.teams.blue).filter(function (m) { return m !== passer; });
  var best = null;
  var bestScore = -Infinity;
  for (var i = 0; i < mates.length; i++) {
    var m = mates[i];
    var dx = m.x - passer.x;
    var dy = m.y - passer.y;
    var d = Math.hypot(dx, dy) || 1;
    var align = (dx * aimX + dy * aimY) / d;
    var score = align * 2 - d * 0.004;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

// doPass moves the ball from the carrier toward a teammate.
function doPass(aimX, aimY) {
  var ball = game.ball;
  var carrier = ball.owner;
  if (!carrier || carrier.team !== 'blue') return;
  var target = bestPassTarget(carrier, aimX, aimY);
  if (!target) return;
  launchBall(ball, carrier.x, carrier.y, target.x, target.y, 560, 0);
  ball.passTarget = target;
  ball.lastTouch = carrier;
  carrier.kickCd = 0.4;
  game.sfx.kick(false);
}

// doShoot fires at the opponent goal, aiming at the far post side.
function doShoot(aimY) {
  var ball = game.ball;
  var carrier = ball.owner;
  if (!carrier || carrier.team !== 'blue') return;
  var goalX = pitchRight();
  var targetY = PITCH.centreY;
  if (typeof aimY === 'number') {
    targetY = Math.max(goalMouthTop() + 12, Math.min(goalMouthBottom() - 12, aimY));
  } else {
    targetY = PITCH.centreY + (carrier.y < PITCH.centreY ? 48 : -48);
  }
  launchBall(ball, carrier.x, carrier.y, goalX, targetY, 830, 250);
  ball.lastTouch = carrier;
  game.shots.blue++;
  carrier.kickCd = 0.7;
  game.sfx.kick(true);
}

// switchActivePlayer cycles control to the next closest blue outfield player.
function switchActivePlayer() {
  var list = outfield(game.teams.blue).slice().sort(function (a, b) {
    return Math.hypot(a.x - game.ball.x, a.y - game.ball.y) -
      Math.hypot(b.x - game.ball.x, b.y - game.ball.y);
  });
  var idx = list.indexOf(game.active);
  game.active = list[(idx + 1) % list.length];
}

// autoSwitch keeps control on the right King: the carrier with the ball,
// otherwise the closest King to it, with a little hysteresis.
function autoSwitch() {
  var want = chooseActivePlayer(game.teams.blue, game.ball);
  if (!want || want === game.active) return;
  if (game.ball.owner && game.ball.owner.team === 'blue') {
    game.active = want;
    return;
  }
  var dWant = Math.hypot(want.x - game.ball.x, want.y - game.ball.y);
  var dHave = Math.hypot(game.active.x - game.ball.x, game.active.y - game.ball.y);
  if (dWant < dHave - 40) game.active = want;
}

// updatePlaying runs one frame of live play.
function updatePlaying(dt) {
  game.clockLeft -= dt;
  if (game.clockLeft <= 0) {
    game.clockLeft = 0;
    updateScoreboard(game.hud, game);
    endHalf();
    return;
  }
  var ball = game.ball;
  var input = game.input;
  if (ball.owner && ball.owner.grace > 0) ball.owner.grace -= dt;

  // Human control.
  var active = game.active;
  if (active.tackleHold > 0) {
    active.tackleHold -= dt;
    active.vx *= Math.exp(-6 * dt);
    active.vy *= Math.exp(-6 * dt);
  } else {
    updateActivePlayer(active, input, dt);
  }

  updateBlueTeammates(game, dt);
  updateRedAI(game, dt);

  // Tackles: any defender pressing the carrier can poke the ball loose.
  var all = game.teams.blue.concat(game.teams.red);
  for (var i = 0; i < all.length; i++) {
    var tackled = tryTackle(all[i], ball, game.rng, dt);
    if (tackled) {
      game.effects.push({ x: ball.x, y: ball.y, born: game.time, life: 0.45 });
      game.sfx.tackle();
    }
  }

  var scorer = updateBall(ball, dt, game.sfx);
  if (scorer) {
    onGoal(scorer);
    return;
  }

  // Loose-ball pickups, closest first.
  if (!ball.owner) {
    var sorted = all.slice().sort(function (a, b) {
      return Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y);
    });
    for (var j = 0; j < sorted.length; j++) {
      if (tryPickup(sorted[j], ball)) break;
    }
  }

  autoSwitch();
  updateScoreboard(game.hud, game);
}

// updateGoal counts the celebration down, then kicks off again.
function updateGoal(dt) {
  game.goalTimer -= dt;
  game.goalFlash = Math.max(0, game.goalTimer / GOAL_CELEBRATION);
  game.excitement = Math.max(0.35, game.goalTimer / GOAL_CELEBRATION);
  updateConfetti(dt);
  if (game.goalTimer <= 0) {
    game.goalFlash = 0;
    game.excitement = 0.25;
    game.confetti = [];
    applyKickoff(game.goalScorer === 'blue' ? 'red' : 'blue');
    game.phase = 'playing';
    updateScoreboard(game.hud, game);
  }
}

// updateConfetti falls and fades the celebration paper.
function updateConfetti(dt) {
  for (var i = game.confetti.length - 1; i >= 0; i--) {
    var c = game.confetti[i];
    c.age += dt;
    c.vy += 320 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.age >= c.life) game.confetti.splice(i, 1);
  }
}

// updateHalftime counts the break down, then starts the second half.
function updateHalftime(dt) {
  game.halftimeTimer -= dt;
  if (game.halftimeTimer <= 0) {
    hideBanner();
    applyKickoff('red');
    game.phase = 'playing';
    updateScoreboard(game.hud, game);
  }
}

// updateEffects ages tackle flashes out.
function updateEffects() {
  for (var i = game.effects.length - 1; i >= 0; i--) {
    if (game.time - game.effects[i].born > game.effects[i].life) {
      game.effects.splice(i, 1);
    }
  }
}

// gameLoop is the requestAnimationFrame driver.
var lastTs = 0;
function gameLoop(ts) {
  requestAnimationFrame(gameLoop);
  var dt = Math.min(0.033, Math.max(0, (ts - lastTs) / 1000 || 0));
  lastTs = ts;
  game.time += dt;
  if (!game.paused) {
    if (game.phase === 'playing') updatePlaying(dt);
    else if (game.phase === 'goal') updateGoal(dt);
    else if (game.phase === 'halftime') updateHalftime(dt);
    updateEffects();
    game.excitement = Math.max(0, game.excitement - dt * 0.08);
  }
  var canvas = document.getElementById('pitch');
  var ctx = canvas.getContext('2d');
  drawGame(ctx, game, game.time);
}

// bindInput wires keyboard and mouse to the match.
function bindInput() {
  var keys = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };
  window.addEventListener('keydown', function (e) {
    game.sfx.unlock();
    if (keys[e.code] !== undefined) {
      game.input[keys[e.code]] = true;
      e.preventDefault();
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      if (game.phase === 'playing') switchActivePlayer();
    }
    if (e.code === 'KeyP') {
      if (game.phase === 'playing') {
        game.paused = !game.paused;
        showPause(game.paused);
      }
    }
    if (e.code === 'Space' || e.code === 'KeyJ') {
      e.preventDefault();
      if (game.phase === 'playing') {
        var c = game.active;
        var aimX = Math.cos(c.dir);
        var aimY = Math.sin(c.dir);
        doPass(aimX, aimY);
      }
    }
    if (e.code === 'KeyK') {
      if (game.phase === 'playing') doShoot();
    }
    if (e.code === 'Enter' && game.phase === 'menu') startMatch();
  });
  window.addEventListener('keyup', function (e) {
    if (keys[e.code] !== undefined) game.input[keys[e.code]] = false;
  });
  window.addEventListener('blur', function () {
    game.input.up = game.input.down = game.input.left = game.input.right = false;
    game.input.sprint = false;
  });
  var canvas = document.getElementById('pitch');
  canvas.addEventListener('mousedown', function (e) {
    game.sfx.unlock();
    if (game.phase !== 'playing') return;
    var rect = canvas.getBoundingClientRect();
    var mx = (e.clientX - rect.left) * (1280 / rect.width);
    var my = (e.clientY - rect.top) * (720 / rect.height);
    var carrier = game.ball.owner;
    if (!carrier || carrier.team !== 'blue') return;
    var nearGoal = Math.hypot(carrier.x - pitchRight(), carrier.y - PITCH.centreY) < 300;
    if (nearGoal || mx > pitchRight() - 130) {
      doShoot(my);
    } else {
      var dx = mx - carrier.x;
      var dy = my - carrier.y;
      var d = Math.hypot(dx, dy) || 1;
      doPass(dx / d, dy / d);
    }
  });
}

// applyScene sets up a deterministic moment for screenshots.
// ?scene=kickoff | play | goal | fulltime (default: the start menu).
function applyScene(name) {
  game.teams = buildTeams();
  game.ball = createBall();
  game.crowd = buildCrowd(20261208);
  if (name === 'kickoff') {
    startMatch();
    return;
  }
  if (name === 'play') {
    startMatch();
    game.score.blue = 1;
    game.clockLeft = 37;
    updateScoreboard(game.hud, game);
    var fw = game.teams.blue[4];
    var mf = game.teams.blue[3];
    var df = game.teams.red[1];
    fw.x = 1075;
    fw.y = 295;
    fw.dir = Math.PI;
    mf.x = 790;
    mf.y = 440;
    mf.dir = 0;
    df.x = 990;
    df.y = 355;
    df.dir = Math.PI;
    // A pass is travelling from the midfielder to the forward: the shot
    // catches the ball mid-flight with the forward running to meet it.
    game.ball.owner = null;
    launchBall(game.ball, mf.x, mf.y, fw.x, fw.y, 380, 0);
    game.ball.passTarget = fw;
    game.ball.lastTouch = mf;
    game.active = fw;
    return;
  }
  if (name === 'goal') {
    startMatch();
    game.score.blue = 1;
    game.clockLeft = 41;
    updateScoreboard(game.hud, game);
    game.goalScorer = 'blue';
    game.goalFlash = 1;
    game.excitement = 1;
    game.goalTimer = 2.2;
    game.phase = 'goal';
    game.ball.owner = null;
    game.ball.x = pitchRight() + 14;
    game.ball.y = 335;
    game.ball.z = 0;
    game.ball.vx = 0;
    game.ball.vy = 0;
    spawnConfetti('blue');
    return;
  }
  if (name === 'fulltime') {
    startMatch();
    game.score.blue = 2;
    game.score.red = 1;
    game.shots.blue = 9;
    game.shots.red = 6;
    game.clockLeft = 0;
    game.half = 2;
    game.phase = 'fulltime';
    updateScoreboard(game.hud, game);
    showFullTime(game, startMatch);
    return;
  }
  // Default: the start menu over a kickoff formation.
  applyKickoff('blue');
  showMenu(startMatch);
}

// boot starts the game once the page has loaded.
function boot() {
  game.teams = buildTeams();
  game.ball = createBall();
  game.crowd = buildCrowd(20261208);
  game.hud = buildHud();
  bindInput();
  var params = new URLSearchParams(window.location.search);
  applyScene(params.get('scene') || 'menu');
  updateScoreboard(game.hud, game);
  requestAnimationFrame(gameLoop);
}

window.__game = game;
window.addEventListener('DOMContentLoaded', boot);
