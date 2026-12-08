// Kickoff Kings — players.
// Movement, stamina, switching control between teammates, tackling and
// picking up a loose ball. AI steering (ai.js) drives players through the
// same movePlayerToward helper the keyboard uses.
var SPRINT_MULT = 1.38;
var STAMINA_DRAIN = 34;
var STAMINA_REGEN = 20;

// clampPlayer keeps a player inside the pitch (goalkeepers may step a little
// behind their line to collect a ball).
function clampPlayer(p) {
  var margin = p.role === 'GK' ? PITCH.goalDepth + 6 : 4;
  p.x = Math.max(PITCH.x - margin, Math.min(pitchRight() + margin, p.x));
  p.y = Math.max(PITCH.y + 4, Math.min(pitchBottom() - 4, p.y));
}

// movePlayerToward steers a player toward a point at up to speedScale of
// their top speed. Returns true while the player is still travelling.
function movePlayerToward(p, tx, ty, dt, speedScale) {
  var dx = tx - p.x;
  var dy = ty - p.y;
  var d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= Math.exp(-8 * dt);
    p.vy *= Math.exp(-8 * dt);
    return false;
  }
  var want = Math.min(p.speed * (speedScale || 1), 260 + d * 0.6);
  p.dir = Math.atan2(dy, dx);
  p.vx += ((dx / d) * want - p.vx) * Math.min(1, 10 * dt);
  p.vy += ((dy / d) * want - p.vy) * Math.min(1, 10 * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampPlayer(p);
  return true;
}

// updateActivePlayer moves the human-controlled player from keyboard input.
function updateActivePlayer(p, input, dt) {
  var mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  var my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  var sprinting = input.sprint && p.stamina > 1 && (mx !== 0 || my !== 0);
  var top = p.speed * (sprinting ? SPRINT_MULT : 1);
  if (mx !== 0 || my !== 0) {
    var d = Math.hypot(mx, my);
    p.dir = Math.atan2(my / d, mx / d);
    p.vx += ((mx / d) * top - p.vx) * Math.min(1, 12 * dt);
    p.vy += ((my / d) * top - p.vy) * Math.min(1, 12 * dt);
  } else {
    p.vx *= Math.exp(-8 * dt);
    p.vy *= Math.exp(-8 * dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampPlayer(p);
  if (sprinting) {
    p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  } else {
    p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
  }
}

// regenStamina tops a non-sprinting player back up.
function regenStamina(p, dt) {
  p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
}

// nearestTo returns the closest player of a list to a point.
function nearestTo(list, x, y) {
  var best = null;
  var bestD = Infinity;
  for (var i = 0; i < list.length; i++) {
    var d = Math.hypot(list[i].x - x, list[i].y - y);
    if (d < bestD) {
      bestD = d;
      best = list[i];
    }
  }
  return best;
}

// outfield returns the non-goalkeeper players of a list.
function outfield(list) {
  var out = [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].role !== 'GK') out.push(list[i]);
  }
  return out;
}

// chooseActivePlayer picks the blue outfield player the human controls:
// the ball carrier when blue has the ball, otherwise the closest blue
// outfield player to the ball.
function chooseActivePlayer(blue, ball) {
  if (ball.owner && ball.owner.team === 'blue' && ball.owner.role !== 'GK') {
    return ball.owner;
  }
  return nearestTo(outfield(blue), ball.x, ball.y);
}

// tryPickup lets a player take a loose ball. Fast shots fly past outfield
// players; goalkeepers can catch anything inside their box, and a pass
// target can always receive.
function tryPickup(p, ball) {
  if (ball.owner || ball.z > 14) return false;
  var d = Math.hypot(p.x - ball.x, p.y - ball.y);
  if (d > p.radius + ball.radius + 5) return false;
  var speed = ballSpeed(ball);
  if (speed > 640 && ball.passTarget !== p && p.role !== 'GK') return false;
  ball.owner = p;
  ball.passTarget = null;
  ball.lastTouch = p;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  p.grace = 0.8; // a first touch cannot be tackled away at once
  return true;
}

// tryTackle lets a defender poke a loose ball away from a carrier they are
// pressing. A tackle needs a short wind-up pressed against the carrier, so
// a kickoff cannot be stolen in the first touch. Returns the tackled player.
function tryTackle(defender, ball, rng, dt) {
  if (!ball.owner || ball.owner.team === defender.team) {
    defender.pressTime = 0;
    return null;
  }
  if (defender.tackleCd > 0) return null;
  var carrier = ball.owner;
  if (carrier.grace > 0) return null;
  var d = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
  if (d > 30) {
    defender.pressTime = 0;
    return null;
  }
  defender.pressTime += dt;
  if (defender.pressTime < 0.45) return null;
  defender.pressTime = 0;
  defender.tackleCd = 0.9;
  carrier.tackleHold = 0.25;
  var away = Math.atan2(carrier.y - defender.y, carrier.x - defender.x);
  away += rng.range(-0.5, 0.5);
  ball.owner = null;
  ball.vx = Math.cos(away) * 260;
  ball.vy = Math.sin(away) * 260;
  ball.vz = 0;
  ball.lastTouch = defender;
  return carrier;
}
