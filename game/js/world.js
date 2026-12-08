// Kickoff Kings — pitch, goals, teams and crowd.
// Every coordinate the game uses lives here so the pitch, the physics and
// the renderer all agree on one layout.
var PITCH = {
  x: 70,
  y: 84,
  w: 1140,
  h: 552,
  goalDepth: 26,
  goalMouth: 150,
  centreX: 640,
  centreY: 360,
};

function pitchRight() {
  return PITCH.x + PITCH.w;
}

function pitchBottom() {
  return PITCH.y + PITCH.h;
}

function goalMouthTop() {
  return PITCH.centreY - PITCH.goalMouth / 2;
}

function goalMouthBottom() {
  return PITCH.centreY + PITCH.goalMouth / 2;
}

// goalPosts returns the four post points (two per goal) for ball bounces.
function goalPosts() {
  return [
    { x: PITCH.x, y: goalMouthTop() },
    { x: PITCH.x, y: goalMouthBottom() },
    { x: pitchRight(), y: goalMouthTop() },
    { x: pitchRight(), y: goalMouthBottom() },
  ];
}

// buildTeams creates the two 5-a-side squads. Blue (Kickoff Kings) attacks
// to the right; red (Crimson Rovers) attacks to the left.
function buildTeams() {
  var blueNames = ['Ash', 'Bram', 'Cole', 'Dane', 'Ezra'];
  var redNames = ['Finn', 'Gus', 'Hugo', 'Ivan', 'Jude'];
  var spots = [
    { dx: 26, dy: 0, role: 'GK' },
    { dx: 250, dy: -150, role: 'DF' },
    { dx: 250, dy: 150, role: 'DF' },
    { dx: 480, dy: 0, role: 'MF' },
    { dx: 720, dy: 0, role: 'FW' },
  ];
  function makeTeam(isBlue, names) {
    var players = [];
    for (var i = 0; i < spots.length; i++) {
      var s = spots[i];
      var x = isBlue ? PITCH.x + s.dx : pitchRight() - s.dx;
      var y = PITCH.centreY + s.dy;
      players.push({
        x: x,
        y: y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        dir: isBlue ? 0 : Math.PI,
        radius: 13,
        speed: 235,
        stamina: 100,
        team: isBlue ? 'blue' : 'red',
        role: s.role,
        num: i + 1,
        name: names[i],
        tackleCd: 0,
        tackleHold: 0,
        pressTime: 0,
        grace: 0,
        kickCd: 0,
        targetX: x,
        targetY: y,
      });
    }
    return players;
  }
  return {
    blue: makeTeam(true, blueNames),
    red: makeTeam(false, redNames),
  };
}

// kickoffSpots returns fresh starting positions for a kickoff.
// kickTeam is 'blue' or 'red': that team's forward takes the centre.
function kickoffSpots(teams, kickTeam) {
  var spots = [];
  function place(list, isBlue) {
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var x = p.homeX;
      var y = p.homeY;
      if (p.role === 'FW') {
        x = isBlue ? PITCH.centreX - 26 : PITCH.centreX + 26;
        y = PITCH.centreY;
      }
      if (p.role === 'MF') {
        x = isBlue ? PITCH.centreX - 130 : PITCH.centreX + 130;
      }
      spots.push({ player: p, x: x, y: y });
    }
  }
  place(teams.blue, kickTeam === 'blue');
  place(teams.red, kickTeam === 'red');
  return spots;
}

// buildCrowd seeds the stands above and below the pitch with dots.
// Each dot keeps a colour and a phase so the crowd can bounce and wave.
function buildCrowd(seed) {
  var rng = makeRng(seed);
  var palette = ['#f2c14e', '#e74c3c', '#3498db', '#ecf0f1', '#9b59b6',
    '#1abc9c', '#e67e22', '#fd79a8', '#fdcb6e', '#74b9ff'];
  var dots = [];
  function stand(yTop, yBottom) {
    for (var y = yTop; y <= yBottom; y += 13) {
      for (var x = 34; x <= 1246; x += 15) {
        if (rng.chance(0.12)) continue;
        dots.push({
          x: x + rng.range(-4, 4),
          y: y + rng.range(-3, 3),
          r: rng.range(2.4, 3.6),
          color: rng.pick(palette),
          phase: rng.range(0, Math.PI * 2),
          speed: rng.range(2.2, 4.2),
        });
      }
    }
  }
  stand(10, 58);
  stand(664, 708);
  return dots;
}
