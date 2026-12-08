// Kickoff Kings — canvas rendering.
// Draws the stands and crowd, the striped pitch with its markings, the
// goals, the players, the ball (with a shadow that lifts on shots) and the
// goal flash. Everything is drawn from the match state each frame.

// drawCrowd paints the stands and their bouncing dots.
function drawCrowd(ctx, crowd, excitement, time) {
  ctx.fillStyle = '#16213d';
  ctx.fillRect(0, 0, 1280, 72);
  ctx.fillRect(0, 648, 1280, 72);
  ctx.fillStyle = '#0f1830';
  ctx.fillRect(0, 72, 1280, 12);
  ctx.fillRect(0, 636, 1280, 12);
  for (var i = 0; i < crowd.length; i++) {
    var d = crowd[i];
    var bounce = Math.sin(time * d.speed + d.phase) * (0.7 + excitement * 7);
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y + bounce * 0.4, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// drawPitch paints the mowing stripes and every white marking.
function drawPitch(ctx) {
  var stripes = 12;
  var sw = PITCH.w / stripes;
  for (var i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3aa655' : '#34994d';
    ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centreX, PITCH.y);
  ctx.lineTo(PITCH.centreX, pitchBottom());
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centreX, PITCH.centreY, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH.centreX, PITCH.centreY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and spots, both ends.
  function boxes(x, dir) {
    ctx.strokeRect(x, PITCH.centreY - 150, 130 * dir, 300);
    ctx.strokeRect(x, PITCH.centreY - 90, 58 * dir, 180);
    ctx.beginPath();
    ctx.arc(x + 96 * dir, PITCH.centreY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x + 96 * dir, PITCH.centreY, 62, dir > 0 ? -0.9 : Math.PI - 0.9,
      dir > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  boxes(PITCH.x, 1);
  boxes(pitchRight(), -1);
  // Corner arcs.
  ctx.lineWidth = 2;
  var corners = [
    [PITCH.x, PITCH.y, 0],
    [pitchRight(), PITCH.y, Math.PI / 2],
    [pitchRight(), pitchBottom(), Math.PI],
    [PITCH.x, pitchBottom(), -Math.PI / 2],
  ];
  for (var c = 0; c < corners.length; c++) {
    ctx.beginPath();
    ctx.arc(corners[c][0], corners[c][1], 14, corners[c][2], corners[c][2] + Math.PI / 2);
    ctx.stroke();
  }
}

// drawGoals paints the frames and nets behind each goal line.
function drawGoals(ctx) {
  var top = goalMouthTop();
  var bottom = goalMouthBottom();
  function goal(x, dir) {
    var gx = x + dir * PITCH.goalDepth;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    for (var i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x + dir * (PITCH.goalDepth * i / 5), top);
      ctx.lineTo(x + dir * (PITCH.goalDepth * i / 5), bottom);
      ctx.stroke();
    }
    for (var j = 1; j < 7; j++) {
      ctx.beginPath();
      ctx.moveTo(x, top + (bottom - top) * j / 7);
      ctx.lineTo(gx, top + (bottom - top) * j / 7);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(gx, top);
    ctx.lineTo(gx, bottom);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, top, 5, 0, Math.PI * 2);
    ctx.arc(x, bottom, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  goal(PITCH.x, -1);
  goal(pitchRight(), 1);
}

// drawPlayer paints one player: kit circle, number, direction tick, and the
// control ring plus stamina bar for the human's active player.
function drawPlayer(ctx, p, isActive, time) {
  var kit = p.team === 'blue' ? '#2f7fe0' : '#e04040';
  var trim = p.team === 'blue' ? '#bcd8ff' : '#ffc4c4';
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 8, p.radius * 0.9, p.radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isActive) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 6 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.dir) * (p.radius + 4), p.y + Math.sin(p.dir) * (p.radius + 4));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  if (isActive) {
    var w = 34;
    var frac = Math.max(0, Math.min(1, p.stamina / 100));
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y + p.radius + 7, w, 5);
    ctx.fillStyle = frac > 0.5 ? '#5ee06e' : frac > 0.25 ? '#ffcf4d' : '#ff5d5d';
    ctx.fillRect(p.x - w / 2 + 1, p.y + p.radius + 8, (w - 2) * frac, 3);
  }
}

// drawBall paints the ball with its shadow; the shadow stays on the ground
// while the ball itself lifts with z, so a shot visibly rises.
function drawBall(ctx, ball) {
  var lift = ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 6, ball.radius * 0.95, ball.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  var bx = ball.x;
  var by = ball.y - lift;
  ctx.fillStyle = '#f8f8f8';
  ctx.beginPath();
  ctx.arc(bx, by, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  var a = ball.spin;
  for (var i = 0; i < 3; i++) {
    var ang = a + i * (Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.arc(bx + Math.cos(ang) * 4.4, by + Math.sin(ang) * 4.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

// drawEffects paints tackle flashes, the goal banner text and confetti.
function drawEffects(ctx, game, time) {
  for (var i = 0; i < game.effects.length; i++) {
    var e = game.effects[i];
    var age = (time - e.born) / e.life;
    if (age >= 1) continue;
    ctx.strokeStyle = 'rgba(255,255,255,' + (1 - age) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 8 + age * 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (game.goalFlash > 0) {
    var scale = 1 + 0.35 * Math.sin(Math.min(1, game.goalFlash) * Math.PI);
    ctx.save();
    ctx.translate(640, 330);
    ctx.scale(scale, scale);
    ctx.font = '900 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText('GOAL!', 0, 0);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText('GOAL!', 0, 0);
    ctx.restore();
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(game.goalScorer === 'blue' ? 'Kickoff Kings score!' : 'Crimson Rovers score!',
      640, 392);
  }
  for (var j = 0; j < game.confetti.length; j++) {
    var c = game.confetti[j];
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, 5, 5);
  }
}

// drawBoards paints the pitch-side advertising boards.
function drawBoards(ctx) {
  var boards = ['KICKOFF KINGS', 'MAKE.FUN', 'CRIMSON ROVERS', 'TOP BIN FC'];
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (var i = 0; i < boards.length; i++) {
    var x = 180 + i * 300;
    ctx.fillStyle = i % 2 === 0 ? '#f2c14e' : '#ffffff';
    ctx.fillRect(x - 110, 66, 220, 16);
    ctx.fillStyle = '#16213d';
    ctx.fillText(boards[i], x, 74.5);
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#f2c14e';
    ctx.fillRect(x - 110, 638, 220, 16);
    ctx.fillStyle = '#16213d';
    ctx.fillText(boards[i], x, 646.5);
  }
}

// drawGame renders one frame of the match.
function drawGame(ctx, game, time) {
  ctx.clearRect(0, 0, 1280, 720);
  ctx.fillStyle = '#1e5c31';
  ctx.fillRect(0, 0, 1280, 720);
  drawCrowd(ctx, game.crowd, game.excitement, time);
  drawBoards(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  var players = game.teams.blue.concat(game.teams.red);
  // Sort by y so lower players overlap upper ones.
  players.sort(function (a, b) { return a.y - b.y; });
  for (var i = 0; i < players.length; i++) {
    drawPlayer(ctx, players[i], players[i] === game.active, time);
  }
  drawBall(ctx, game.ball);
  drawEffects(ctx, game, time);
}
