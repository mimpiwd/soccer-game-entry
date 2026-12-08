// Kickoff Kings — seeded random numbers.
// A tiny mulberry32 generator so scene setups and AI decisions are
// reproducible from a fixed seed while live play stays varied.
function mulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// makeRng builds a small helper bundle around a mulberry32 stream.
function makeRng(seed) {
  var next = mulberry32(seed);
  return {
    next: next,
    range: function (lo, hi) {
      return lo + (hi - lo) * next();
    },
    int: function (lo, hi) {
      return Math.floor(lo + (hi - lo + 1) * next());
    },
    pick: function (list) {
      return list[Math.floor(next() * list.length)];
    },
    chance: function (p) {
      return next() < p;
    },
  };
}
