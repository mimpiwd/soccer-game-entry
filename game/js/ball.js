// Kickoff Kings — the ball.
// The ball has ground position (x, y), a height (z) for shots, and velocity.
// It can be owned by a player (dribble), loose (pass, shot, deflection) or
// in the net. Goals are detected here and reported to the match.
function createBall() {
  return {
    x: PITCH.centreX,
    y: PITCH.centreY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: 8,
    owner: null,
    passTarget: null,
    lastTouch: null,
    inGoal: false,
    spin: 0,
  };
}

function resetBall(ball) {
  ball.x = PITCH.centreX;
  ball.y = PITCH.centreY;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.passTarget = null;
  ball.inGoal = false;
  ball.spin = 0;
}

// ballSpeed returns the ground speed of the ball.
function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// launchBall sends a loose ball in a direction: pass, shot or deflection.
function launchBall(ball, fromX, fromY, toX, toY, speed, lift) {
  var dx = toX - fromX;
  var dy = toY - fromY;
  var d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift || 0;
  ball.x = fromX + (dx / d) * 16;
  ball.y = fromY + (dy / d) * 16;
}

// updateBall moves a loose ball: friction, gravity for lifted shots, wall
// bounces, post bounces, and goal detection. Returns 'blue' or 'red' when a
// goal is scored, otherwise null.
function updateBall(ball, dt, sfx) {
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its owner.
    var o = ball.owner;
    var ahead = o.radius + ball.radius + 3;
    ball.x = o.x + Math.cos(o.dir) * ahead;
    ball.y = o.y + Math.sin(o.dir) * ahead;
    ball.z = 0;
    ball.vx = o.vx;
    ball.vy = o.vy;
    ball.vz = 0;
    ball.spin += Math.hypot(o.vx, o.vy) * dt * 0.05;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += ballSpeed(ball) * dt * 0.06;

  // Height: a lifted shot rises, then gravity brings it back down.
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 950 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 90) {
        ball.vz = -ball.vz * 0.42;
        if (sfx) sfx.bounce();
      } else {
        ball.vz = 0;
      }
    }
  }

  // Ground friction: rolling balls slow down, flying balls barely do.
  var drag = ball.z > 2 ? 0.12 : 1.05;
  var damp = Math.exp(-drag * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ballSpeed(ball) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Top and bottom touchlines always bounce.
  if (ball.y < PITCH.y + ball.radius) {
    ball.y = PITCH.y + ball.radius;
    ball.vy = Math.abs(ball.vy) * 0.6;
    if (sfx && Math.abs(ball.vy) > 120) sfx.bounce();
  }
  if (ball.y > pitchBottom() - ball.radius) {
    ball.y = pitchBottom() - ball.radius;
    ball.vy = -Math.abs(ball.vy) * 0.6;
    if (sfx && Math.abs(ball.vy) > 120) sfx.bounce();
  }

  // Goal lines: inside the mouth and under the bar is a goal, otherwise the
  // ball bounces off the wall behind the goal. Blue attacks right, so a ball
  // crossing the right line is a blue goal; red attacks left.
  var top = goalMouthTop();
  var bottom = goalMouthBottom();
  var inMouth = ball.y > top && ball.y < bottom;
  if (ball.x < PITCH.x) {
    if (inMouth && ball.z < 46) return 'red';
    ball.x = PITCH.x;
    ball.vx = Math.abs(ball.vx) * 0.6;
  }
  if (ball.x > pitchRight()) {
    if (inMouth && ball.z < 46) return 'blue';
    ball.x = pitchRight();
    ball.vx = -Math.abs(ball.vx) * 0.6;
  }

  // The posts are solid: the ball bounces off them.
  var posts = goalPosts();
  for (var i = 0; i < posts.length; i++) {
    var post = posts[i];
    var dx = ball.x - post.x;
    var dy = ball.y - post.y;
    var dist = Math.hypot(dx, dy);
    var min = ball.radius + 4;
    if (dist > 0 && dist < min && ball.z < 46) {
      var nx = dx / dist;
      var ny = dy / dist;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      var dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.7;
        ball.vy *= 0.7;
        if (sfx) sfx.bounce();
      }
    }
  }
  return null;
}
