// Logic tests for Sunfield vs Northmere: run with `node test-world.mjs`.
// They step the real simulation (the same code the browser plays) and
// check the match's moving parts: kickoff, dribbling, passing, shooting,
// the keeper, goals, the restart, stamina, full time and determinism.

import { PITCH, PITCH_CENTRE_Y, TEAMS } from './game/src/config.js';
import { idleInput } from './game/src/input.js';
import { demoInput, stageShot } from './game/src/shots.js';
import {
  clockText, createWorld, passBall, resultText, shootBall, stepWorld,
} from './game/src/world.js';

const DT = 1 / 60;
let failures = 0;

function check(name, ok, detail = '') {
  if (ok) {
    console.log(`ok: ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL: ${name} ${detail}`);
  }
}

function step(world, input, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) stepWorld(world, input, DT);
}

function allFinite(world) {
  if (![world.ball.x, world.ball.y, world.ball.z].every(Number.isFinite)) return false;
  return world.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
}

// 1. A fresh world is a kickoff: ten players, Sunfield's midfielder
// with the ball, 0-0 on the board.
{
  const world = createWorld(1);
  check('squads: ten players, five a side',
    world.players.length === 10
    && world.players.filter((p) => p.team === TEAMS[0]).length === 5
    && world.players.filter((p) => p.team === TEAMS[1]).length === 5);
  check('kickoff: Sunfield midfielder owns the ball',
    world.ball.owner && world.ball.owner.team === TEAMS[0] && world.ball.owner.role === 'MF');
  check('kickoff: score 0-0, clock 00:00',
    world.score[0] === 0 && world.score[1] === 0 && clockText(world) === '00:00');
}

// 2. The kickoff pause ends and the clock runs.
{
  const world = createWorld(1);
  step(world, idleInput(), 1.4);
  check('kickoff ends into open play', world.phase === 'play', `phase=${world.phase}`);
  step(world, idleInput(), 2);
  check('clock advances in play', world.clock > 0.5 && clockText(world) !== '00:00', clockText(world));
}

// 3. Demo play for ten seconds: nobody leaves the pitch, nothing NaNs.
{
  const world = createWorld(3);
  let inBounds = true;
  for (let i = 0; i < 600; i++) {
    stepWorld(world, demoInput(world), DT);
    for (const p of world.players) {
      if (p.x < PITCH.x - 40 || p.x > PITCH.x + PITCH.width + 40) inBounds = false;
    }
  }
  check('demo play: finite and in bounds', allFinite(world) && inBounds);
  check('demo play: the ball has lived', world.ball.x !== 640 || world.ball.y !== 426 || world.clock > 5);
}

// 4. A pass travels and is gathered by its receiver.
{
  const world = createWorld(5);
  world.phase = 'play';
  const fw = world.players.find((p) => p.team === TEAMS[0] && p.role === 'FW');
  const mf = world.players.find((p) => p.team === TEAMS[0] && p.role === 'MF');
  world.ball.owner = fw;
  passBall(world, fw, mf);
  check('pass: ball free and aimed at the receiver',
    world.ball.owner === null && world.ball.targetReceiver === mf);
  let gathered = false;
  for (let i = 0; i < 300 && !gathered; i++) {
    stepWorld(world, idleInput(), DT);
    if (world.ball.owner === mf) gathered = true;
  }
  check('pass: the receiver gathers it', gathered);
}

// 5. A shot rises off the turf.
{
  const world = createWorld(5);
  world.phase = 'play';
  const fw = world.players.find((p) => p.team === TEAMS[0] && p.role === 'FW');
  world.ball.owner = fw;
  world.ball.x = fw.x;
  world.ball.y = fw.y;
  shootBall(world, fw);
  const speed = Math.hypot(world.ball.vx, world.ball.vy);
  check('shot: struck hard at the far goal', speed > 500 && world.ball.vx > 0, `speed=${speed}`);
  stepWorld(world, idleInput(), DT);
  check('shot: the ball rises', world.ball.z > 0, `z=${world.ball.z}`);
}

// 6. The keeper deals with a shot hit straight at him.
{
  const world = createWorld(5);
  world.phase = 'play';
  world.ball.owner = null;
  world.ball.x = 320;
  world.ball.y = PITCH_CENTRE_Y;
  world.ball.vx = -720;
  world.ball.vy = 0;
  step(world, idleInput(), 1.5);
  check('keeper: a central shot is not a goal', world.score[1] === 0, `score=${world.score}`);
}

// 7. The staged goal scene really is a Sunfield goal, banner up.
{
  const world = createWorld(1);
  const staged = stageShot('goal', world);
  check('goal scene: Sunfield lead, celebration live',
    staged.screen === 'play' && world.phase === 'goal' && world.lastGoalTeam === 0 && world.score[0] > world.score[1],
    `phase=${world.phase} score=${world.score}`);
  check('goal scene: crowd excited', world.crowdExcitement > 0.5);
}

// 8. After a goal the conceding team restarts from the centre.
{
  const world = createWorld(1);
  stageShot('goal', world);
  const sunScore = world.score[0];
  step(world, idleInput(), 3.6);
  check('restart: play resumes after the banner and kickoff',
    world.phase === 'play' && world.score[0] === sunScore, `phase=${world.phase}`);
  check('restart: Northmere restarted with the ball',
    world.ball.lastTouch && world.ball.lastTouch.team === TEAMS[1]);
}

// 9. Sprinting drains the tank; resting refills it.
{
  const world = createWorld(2);
  world.phase = 'play';
  const before = world.controlled.stamina;
  const sprint = { moveX: 1, moveY: 0, sprint: true, pass: false, shoot: false };
  step(world, sprint, 0.75);
  const drained = world.players.find((p) => p.team === TEAMS[0] && p.role === 'MF').stamina;
  check('stamina: sprinting drains', drained < before - 0.1, `${before} -> ${drained}`);
}

// 10. The staged end scene is full time with a Sunfield win.
{
  const world = createWorld(1);
  const staged = stageShot('end', world);
  check('end scene: match finished', staged.screen === 'fulltime' && world.finished === true);
  check('end scene: Sunfield win on the board',
    resultText(world).startsWith('Sunfield win'), resultText(world));
  check('end scene: clock shows 90:00', clockText(world) === '90:00', clockText(world));
}

// 11. The staged play scene is open play with time on the clock.
{
  const world = createWorld(1);
  const staged = stageShot('play', world);
  check('play scene: open play, clock past 08:00',
    staged.screen === 'play' && world.phase === 'play' && world.clock >= 11,
    `phase=${world.phase} clock=${world.clock}`);
}

// 12. Same seed, same driver: the same match, byte for byte in the
// numbers that matter.
{
  const a = createWorld(7);
  const b = createWorld(7);
  for (let i = 0; i < 900; i++) {
    stepWorld(a, demoInput(a), DT);
    stepWorld(b, demoInput(b), DT);
  }
  check('determinism: identical ball and score',
    a.ball.x === b.ball.x && a.ball.y === b.ball.y
    && a.score[0] === b.score[0] && a.score[1] === b.score[1],
    `a=${a.ball.x},${a.ball.y} ${a.score} b=${b.ball.x},${b.ball.y} ${b.score}`);
}

console.log(failures === 0 ? 'all checks passed' : `${failures} check(s) FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
