// Kickoff Kings — team AI.
// Blue teammates hold shape, make runs and chase loose balls; red opponents
// press, tackle, dribble, pass and shoot; goalkeepers guard their line and
// dive at shots. All decisions use the match's seeded rng.

// goalTarget returns where a team shoots: the opponent goal mouth.
function goalTarget(team) {
  if (team === 'blue') return { x: pitchRight(), y: PITCH.centreY };
  return { x: PITCH.x, y: PITCH.centreY };
}

function distToGoal(p, team) {
  var g = goalTarget(team);
  return Math.hypot(p.x - g.x, p.y - g.y);
}

// supportSpot returns where a player should stand when their team has the
// ball: their home spot shifted toward the ball, with forwards pushing up.
function supportSpot(p, ball) {
  var shift = 0.3;
  var x = p.homeX + (ball.x - p.homeX) * shift;
  var y = p.homeY + (ball.y - p.homeY) * shift;
  if (p.role === 'FW') x += p.team === 'blue' ? 60 : -60;
  if (p.role === 'DF') x += p.team === 'blue' ? -30 : 30;
  x = Math.max(PITCH.x + 20, Math.min(pitchRight() - 20, x));
  y = Math.max(PITCH.y + 20, Math.min(pitchBottom() - 20, y));
  return { x: x, y: y };
}

// defendSpot returns where a player should stand when the other team has
// the ball: goal-side of their home spot, shifted toward the ball.
function defendSpot(p, ball) {
  var gx = p.team === 'blue' ? PITCH.x : pitchRight();
  var x = p.homeX + (gx - p.homeX) * 0.25 + (ball.x - p.homeX) * 0.2;
  var y = p.homeY + (ball.y - p.homeY) * 0.25;
  x = Math.max(PITCH.x + 20, Math.min(pitchRight() - 20, x));
  y = Math.max(PITCH.y + 20, Math.min(pitchBottom() - 20, y));
  return { x: x, y: y };
}

// distributeFromKeeper clears the ball upfield when a goalkeeper has
// picked it up: a firm pass to the most advanced open teammate.
function distributeFromKeeper(game, p) {
  var mates = outfield(p.team === 'blue' ? game.teams.blue : game.teams.red);
  var best = null;
  var bestScore = -Infinity;
  for (var i = 0; i < mates.length; i++) {
    var m = mates[i];
    var forward = p.team === 'blue' ? m.x : -m.x;
    var open = Math.hypot(
      nearestTo(p.team === 'blue' ? game.teams.red : game.teams.blue, m.x, m.y).x - m.x,
      nearestTo(p.team === 'blue' ? game.teams.red : game.teams.blue, m.x, m.y).y - m.y);
    var score = forward * 0.5 + open;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  if (best) {
    launchBall(game.ball, p.x, p.y, best.x, best.y, 600, 0);
    game.ball.passTarget = best;
    game.ball.lastTouch = p;
    game.sfx.kick(false);
  }
}

// updateGoalkeeper positions a keeper on the line between the ball and the
// middle of their goal, and dives at a fast ball heading for the net.
function updateGoalkeeper(p, ball, dt) {
  var gx = p.team === 'blue' ? PITCH.x + 18 : pitchRight() - 18;
  // Guard the line: track the ball's height, pulled toward the centre.
  var guardY = PITCH.centreY + (ball.y - PITCH.centreY) * 0.32;
  guardY = Math.max(goalMouthTop() + 10, Math.min(goalMouthBottom() - 10, guardY));
  var tx = gx;
  var ty = guardY;
  var speedScale = 0.75;
  // Dive: a loose ball racing at our goal gets chased down.
  if (!ball.owner && ballSpeed(ball) > 240) {
    var headingUs = (p.team === 'blue' && ball.vx < 0) || (p.team === 'red' && ball.vx > 0);
    var closeY = Math.abs(ball.y - PITCH.centreY) < 110;
    if (headingUs && closeY) {
      tx = ball.x;
      ty = ball.y;
      speedScale = 1.25;
    }
  }
  movePlayerToward(p, tx, ty, dt, speedScale);
}

// updateBlueTeammates moves every blue player the human is not controlling.
function updateBlueTeammates(game, dt) {
  var ball = game.ball;
  var blue = game.teams.blue;
  for (var i = 0; i < blue.length; i++) {
    var p = blue[i];
    if (p === game.active) continue;
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.role === 'GK') {
      if (ball.owner === p) {
        distributeFromKeeper(game, p);
      } else {
        updateGoalkeeper(p, ball, dt);
      }
      continue;
    }
    // The pass target runs to meet the ball.
    if (!ball.owner && ball.passTarget === p) {
      movePlayerToward(p, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15, dt, 1.05);
      continue;
    }
    if (ball.owner === p) continue; // cannot happen: carrier is active
    if (!ball.owner) {
      var chaser = nearestTo(outfield(blue), ball.x, ball.y);
      if (chaser === p) {
        movePlayerToward(p, ball.x, ball.y, dt, 1.0);
        continue;
      }
    }
    if (ball.owner && ball.owner.team === 'blue') {
      var s = supportSpot(p, ball);
      movePlayerToward(p, s.x, s.y, dt, 0.8);
    } else if (ball.owner && ball.owner.team === 'red') {
      var presser = nearestTo(outfield(blue), ball.owner.x, ball.owner.y);
      if (presser === p) {
        movePlayerToward(p, ball.owner.x, ball.owner.y, dt, 1.02);
      } else {
        var d = defendSpot(p, ball);
        movePlayerToward(p, d.x, d.y, dt, 0.75);
      }
    } else {
      var h = defendSpot(p, ball);
      movePlayerToward(p, h.x, h.y, dt, 0.7);
    }
    regenStamina(p, dt);
  }
}

// updateRedAI drives the whole red team: pressing, tackling, and, with the
// ball, dribbling up the pitch, passing under pressure and shooting in range.
function updateRedAI(game, dt) {
  var ball = game.ball;
  var red = game.teams.red;
  var rng = game.rng;
  for (var i = 0; i < red.length; i++) {
    var p = red[i];
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.kickCd > 0) p.kickCd -= dt;
    if (p.role === 'GK') {
      if (ball.owner === p) {
        distributeFromKeeper(game, p);
      } else {
        updateGoalkeeper(p, ball, dt);
      }
      continue;
    }
    if (!ball.owner && ball.passTarget === p) {
      movePlayerToward(p, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15, dt, 1.05);
      continue;
    }
    if (ball.owner === p) {
      updateRedCarrier(game, p, dt);
      continue;
    }
    if (!ball.owner) {
      var chaser = nearestTo(outfield(red), ball.x, ball.y);
      if (chaser === p) {
        movePlayerToward(p, ball.x, ball.y, dt, 1.0);
        continue;
      }
    }
    if (ball.owner && ball.owner.team === 'blue') {
      var pressers = outfield(red).slice().sort(function (a, b) {
        return Math.hypot(a.x - ball.owner.x, a.y - ball.owner.y) -
          Math.hypot(b.x - ball.owner.x, b.y - ball.owner.y);
      });
      if (pressers[0] === p || pressers[1] === p) {
        movePlayerToward(p, ball.owner.x, ball.owner.y, dt, 1.03);
      } else {
        var d = defendSpot(p, ball);
        movePlayerToward(p, d.x, d.y, dt, 0.75);
      }
    } else if (ball.owner && ball.owner.team === 'red') {
      var s = supportSpot(p, ball);
      movePlayerToward(p, s.x, s.y, dt, 0.8);
    } else {
      var h = defendSpot(p, ball);
      movePlayerToward(p, h.x, h.y, dt, 0.7);
    }
    regenStamina(p, dt);
  }
}

// updateRedCarrier decides what the red ball carrier does this frame.
function updateRedCarrier(game, p, dt) {
  var ball = game.ball;
  var rng = game.rng;
  if (p.tackleHold > 0) {
    p.tackleHold -= dt;
    p.vx *= Math.exp(-6 * dt);
    p.vy *= Math.exp(-6 * dt);
    return;
  }
  var goal = goalTarget('red');
  var dGoal = distToGoal(p, 'red');
  // Shoot in range.
  if (dGoal < 270 && p.kickCd <= 0) {
    var aimY = PITCH.centreY + rng.range(-52, 52);
    launchBall(ball, p.x, p.y, goal.x, aimY, 830, 250);
    ball.lastTouch = p;
    game.shots.red++;
    p.kickCd = 0.9;
    game.sfx.kick(true);
    return;
  }
  // Pass when a blue player is breathing down our neck and a mate is open.
  var nearestBlue = nearestTo(game.teams.blue, p.x, p.y);
  var pressure = Math.hypot(nearestBlue.x - p.x, nearestBlue.y - p.y);
  if (pressure < 60 && p.kickCd <= 0 && rng.chance(0.55)) {
    var mates = outfield(game.teams.red).filter(function (m) { return m !== p; });
    var target = null;
    var bestScore = -Infinity;
    for (var i = 0; i < mates.length; i++) {
      var m = mates[i];
      var forward = m.team === 'red' ? (p.x - m.x) : (m.x - p.x);
      var open = Math.hypot(nearestTo(game.teams.blue, m.x, m.y).x - m.x,
        nearestTo(game.teams.blue, m.x, m.y).y - m.y);
      var score = forward * 0.4 + open;
      if (score > bestScore) {
        bestScore = score;
        target = m;
      }
    }
    if (target) {
      launchBall(ball, p.x, p.y, target.x, target.y, 540, 0);
      ball.passTarget = target;
      ball.lastTouch = p;
      p.kickCd = 0.7;
      game.sfx.kick(false);
      return;
    }
  }
  // Otherwise dribble at the blue goal, steering around the nearest blue.
  var steerX = goal.x;
  var steerY = goal.y;
  if (nearestBlue) {
    var bd = Math.hypot(nearestBlue.x - p.x, nearestBlue.y - p.y);
    if (bd < 90) {
      var away = Math.atan2(p.y - nearestBlue.y, p.x - nearestBlue.x);
      steerX = p.x + Math.cos(away) * 120 + (goal.x - p.x) * 0.4;
      steerY = p.y + Math.sin(away) * 120 + (goal.y - p.y) * 0.4;
    }
  }
  movePlayerToward(p, steerX, steerY, dt, 0.92);
  if (p.stamina > 30 && dGoal > 320) {
    p.stamina = Math.max(0, p.stamina - 10 * dt);
  } else {
    regenStamina(p, dt);
  }
}
