// Kickoff Kings — playtest + screenshots.
// Serves game/ locally, drives the real game in Chromium (kick off, move,
// pass, shoot), then captures the four scene states as JPEGs.
// Run: node shots.mjs   (from this repository's root)
import { chromium } from '../shot-tool/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const GAME = join(ROOT, 'game');
const SHOTS = join(ROOT, 'screenshots');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

const errors = [];
const external = [];

const server = createServer(async (req, res) => {
  try {
    const p = join(GAME, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const data = await readFile(p);
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('request', (req) => { if (!req.url().startsWith(base)) external.push(req.url()); });
page.on('requestfailed', (req) => errors.push('REQFAIL: ' + req.url()));

// ---- Playtest: the real game, no scene params ----
await page.goto(base + '/index.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const boot = await page.evaluate(() => {
  const g = window.__game;
  return { phase: g.phase, players: g.teams.blue.length + g.teams.red.length, ballOwner: g.ball.owner ? g.ball.owner.name : null };
});
console.log('boot:', JSON.stringify(boot));

// Kick off from the menu.
await page.click('#start-btn');
await page.waitForTimeout(400);
const kicked = await page.evaluate(() => window.__game.phase);
console.log('after kickoff, phase:', kicked);

// Pass with J right after kickoff, then shoot with K once a King has it.
await page.keyboard.press('KeyJ');
await page.waitForTimeout(800);
const passState = await page.evaluate(() => {
  const g = window.__game;
  return { owner: g.ball.owner ? g.ball.owner.name + '(' + g.ball.owner.team + ')' : 'loose', speed: Math.round(Math.hypot(g.ball.vx, g.ball.vy)) };
});
console.log('after pass:', JSON.stringify(passState));
await page.keyboard.press('KeyK');
await page.waitForTimeout(400);
const shotState = await page.evaluate(() => {
  const g = window.__game;
  return { shotsBlue: g.shots.blue, ballZ: Math.round(g.ball.z), speed: Math.round(Math.hypot(g.ball.vx, g.ball.vy)) };
});
console.log('after shoot:', JSON.stringify(shotState));

// Move the active King up the pitch for 1.5 s.
const before = await page.evaluate(() => {
  const a = window.__game.active;
  return { x: Math.round(a.x), y: Math.round(a.y) };
});
await page.keyboard.down('KeyD');
await page.waitForTimeout(900);
await page.keyboard.down('KeyW');
await page.waitForTimeout(600);
await page.keyboard.up('KeyD');
await page.keyboard.up('KeyW');
const after = await page.evaluate(() => {
  const g = window.__game;
  const a = g.active;
  return { x: Math.round(a.x), y: Math.round(a.y), owner: g.ball.owner ? g.ball.owner.name : null, clock: Math.round(g.clockLeft) };
});
console.log('moved from', JSON.stringify(before), 'to', JSON.stringify(after));

// Pause and resume.
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
const paused = await page.evaluate(() => window.__game.paused);
await page.keyboard.press('KeyP');
console.log('pause toggled:', paused === true);

// ---- Screenshots ----
await mkdir(SHOTS, { recursive: true });
async function shot(scene, file, waitMs) {
  await page.goto(base + '/index.html?scene=' + scene, { waitUntil: 'networkidle' });
  await page.waitForTimeout(waitMs);
  const out = join(SHOTS, file);
  await page.screenshot({ path: out, type: 'jpeg', quality: 85 });
  const s = await stat(out);
  console.log(file, s.size, 'bytes', s.size <= 262144 ? 'OK' : 'TOO BIG');
}

await shot('kickoff', '01-cover.jpg', 600);
await shot('play', '02-play.jpg', 650);
await shot('goal', '03-goal.jpg', 1200);
await shot('fulltime', '04-fulltime.jpg', 1200);

await browser.close();
server.close();
console.log('errors:', errors.length ? errors : 'none');
console.log('external requests:', external.length ? external : 'none');
console.log('done');
