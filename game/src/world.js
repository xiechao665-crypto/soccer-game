// The match simulation: ball, players, keepers, goals and the clock.
// Pure logic with no DOM in it — the same step function plays the game
// in the browser, stages the screenshots and runs under the logic
// tests in Node. Everything random comes from the world's seeded
// generator, so a seed plus an input script replays a match exactly.

import {
  BALL_RADIUS, GAME_SECONDS_PER_REAL_SECOND, GOAL_DEPTH, GOAL_HALF_WIDTH,
  KEEPER_DIVE_SPEED, KEEPER_SPEED, MATCH_SECONDS, PASS_SPEED, PITCH,
  PITCH_BOTTOM, PITCH_CENTRE_X, PITCH_CENTRE_Y, PITCH_RIGHT, PLAYER_RADIUS,
  PLAYER_RUN_SPEED, PLAYER_WALK_SPEED, SHOT_MAX_SPEED, SHOT_MIN_SPEED,
  STAMINA_DRAIN_PER_SECOND, STAMINA_REGEN_PER_SECOND, TEAMS,
  USER_SPRINT_SPEED, USER_WALK_SPEED,
} from './config.js';
import { createRandom, randomRange } from './random.js';
import { createSquads, resetToFormation } from './players.js';

const CLAIM_RADIUS = PLAYER_RADIUS + BALL_RADIUS + 5;
const TACKLE_RANGE = PLAYER_RADIUS + BALL_RADIUS + 12;
const TACKLE_TIME_TO_POKE = 0.45;

/** A fresh match: Sunfield kick off, clock at 0:00, score 0-0. */
export function createWorld(seed = 1) {
  const players = createSquads();
  const world = {
    seed,
    rng: createRandom(seed),
    time: 0,
    clock: 0,
    phase: 'kickoff',
    phaseTimer: 1.0,
    players,
    ball: {
      x: PITCH_CENTRE_X, y: PITCH_CENTRE_Y, z: 0,
      vx: 0, vy: 0, vz: 0,
      owner: null, targetReceiver: null, lastTouch: null, kickTimer: 0,
    },
    score: [0, 0],
    controlled: null,
    lastScorer: null,
    lastGoalTeam: -1,
    crowdExcitement: 0,
    finished: false,
    events: [],
  };
  setupKickoff(world, TEAMS[0]);
  world.controlled = nearestOutfielder(world, TEAMS[0], world.ball);
  return world;
}

/** The goal a team attacks: a point on the far goal line. */
export function attackedGoal(team) {
  return {
    x: team.attackDir > 0 ? PITCH_RIGHT : PITCH.x,
    y: PITCH_CENTRE_Y,
  };
}

/** The goal a team defends (its own), as a line x coordinate. */
export function defendedGoalX(team) {
  return team.attackDir > 0 ? PITCH.x : PITCH_RIGHT;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function outfielders(world, team) {
  return world.players.filter((p) => p.team === team && p.role !== 'GK');
}

function keeperOf(world, team) {
  return world.players.find((p) => p.team === team && p.role === 'GK');
}

function nearestOutfielder(world, team, point) {
  let best = null;
  let bestDist = Infinity;
  for (const p of outfielders(world, team)) {
    const d = distance(p, point);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Put both teams in formation and give the ball to `team`'s midfielder. */
export function setupKickoff(world, team) {
  resetToFormation(world.players);
  const taker = world.players.find((p) => p.team === team && p.role === 'MF');
  taker.x = PITCH_CENTRE_X - team.attackDir * 16;
  taker.y = PITCH_CENTRE_Y;
  const ball = world.ball;
  ball.x = PITCH_CENTRE_X;
  ball.y = PITCH_CENTRE_Y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = taker;
  ball.targetReceiver = null;
  ball.lastTouch = taker;
  ball.kickTimer = 0;
}

/** The teammate `kicker` would pick for a pass just now. */
export function choosePassReceiver(world, kicker) {
  const opponents = world.players.filter((p) => p.team !== kicker.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate === kicker || mate.team !== kicker.team || mate.role === 'GK') continue;
    let nearestOpponent = Infinity;
    for (const opp of opponents) nearestOpponent = Math.min(nearestOpponent, distance(mate, opp));
    const forward = kicker.team.attackDir * (mate.x - kicker.x);
    const facing = (mate.x - kicker.x) * kicker.faceX + (mate.y - kicker.y) * kicker.faceY;
    const score = nearestOpponent * 0.9 + forward * 0.55 + facing * 0.25 - distance(kicker, mate) * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Kick the ball from `kicker` toward `receiver`, leading his run. */
export function passBall(world, kicker, receiver) {
  const ball = world.ball;
  const flightTime = distance(kicker, receiver) / PASS_SPEED;
  const aimX = receiver.x + receiver.vx * flightTime * 0.8;
  const aimY = receiver.y + receiver.vy * flightTime * 0.8;
  const dx = aimX - ball.x;
  const dy = aimY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.targetReceiver = receiver;
  ball.lastTouch = kicker;
  ball.vx = (dx / len) * PASS_SPEED;
  ball.vy = (dy / len) * PASS_SPEED;
  ball.vz = 0;
  ball.z = 0;
  ball.kickTimer = 0.18;
  kicker.kickCooldown = 0.4;
  world.events.push('kick');
}

/** Kick the ball from `shooter` at the goal his team attacks. */
export function shootBall(world, shooter) {
  const ball = world.ball;
  const goal = attackedGoal(shooter.team);
  // Aim at the far corner from where the ball sits, with a little of
  // the world's randomness so no two shots are quite the same.
  const aimY = PITCH_CENTRE_Y + (ball.y <= PITCH_CENTRE_Y ? 1 : -1) * GOAL_HALF_WIDTH * 0.68
    + randomRange(world.rng, -10, 10);
  const dx = goal.x - ball.x;
  const dy = aimY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(SHOT_MAX_SPEED, Math.max(SHOT_MIN_SPEED, SHOT_MIN_SPEED + dist * 0.4));
  ball.owner = null;
  ball.targetReceiver = null;
  ball.lastTouch = shooter;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = 30;
  // The keeper reads most shots well but not perfectly: each shot
  // carries a small, fixed reading error he will dive with.
  ball.keeperError = randomRange(world.rng, -10, 10);
  ball.kickTimer = 0.18;
  shooter.kickCooldown = 0.5;
  world.events.push('shoot');
}

function claimBall(world, player) {
  const ball = world.ball;
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.targetReceiver = null;
  ball.lastTouch = player;
  player.possessAt = world.time;
  if (player.team === TEAMS[0] && player.role !== 'GK') world.controlled = player;
}

/** Move `player` toward a point, capped at `speed`, facing the motion. */
function moveToward(world, player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  const tired = 0.74 + 0.26 * player.stamina;
  const cap = speed * tired;
  if (dist < 4) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const arrive = Math.min(1, dist / 42);
  const vx = (dx / dist) * cap * arrive;
  const vy = (dy / dist) * cap * arrive;
  player.vx = vx;
  player.vy = vy;
  player.x += vx * dt;
  player.y += vy * dt;
  if (Math.abs(vx) + Math.abs(vy) > 12) {
    const len = Math.hypot(vx, vy);
    player.faceX = vx / len;
    player.faceY = vy / len;
  }
  drainStamina(world, player, Math.hypot(vx, vy), dt);
}

function drainStamina(world, player, speed, dt) {
  if (speed > PLAYER_WALK_SPEED + 6) {
    player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN_PER_SECOND * 0.55 * dt);
  } else {
    player.stamina = Math.min(1, player.stamina + STAMINA_REGEN_PER_SECOND * dt);
  }
}

/** What the player you steer does with this frame's input. */
function stepUserPlayer(world, input, dt) {
  const player = world.controlled;
  if (!player) return;
  const ball = world.ball;
  const moving = input.moveX !== 0 || input.moveY !== 0;
  const sprinting = input.sprint && player.stamina > 0.02 && moving;
  const speed = sprinting ? USER_SPRINT_SPEED : USER_WALK_SPEED;
  if (sprinting) {
    player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN_PER_SECOND * dt);
  } else {
    player.stamina = Math.min(1, player.stamina + STAMINA_REGEN_PER_SECOND * dt);
  }
  player.vx = input.moveX * (moving ? speed : 0);
  player.vy = input.moveY * (moving ? speed : 0);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (moving) {
    const len = Math.hypot(input.moveX, input.moveY);
    player.faceX = input.moveX / len;
    player.faceY = input.moveY / len;
  }
  const settled = world.time - (player.possessAt ?? 0) > 0.25;
  if (ball.owner === player && player.kickCooldown <= 0 && settled) {
    if (input.pass) {
      const receiver = choosePassReceiver(world, player);
      if (receiver) passBall(world, player, receiver);
    } else if (input.shoot) {
      shootBall(world, player);
    }
  }
}

/** One AI outfielder's movement and, when he has the ball, his kick. */
function stepAiOutfielder(world, player, dt) {
  const ball = world.ball;
  const team = player.team;
  const owner = ball.owner;
  const teamHasBall = owner !== null && owner.team === team;

  if (owner === player) {
    player.possessAt = player.possessAt ?? world.time;
    const goal = attackedGoal(team);
    const nearestFoe = nearestOutfielder(world, TEAMS[team === TEAMS[0] ? 1 : 0], player);
    const openField = !nearestFoe || distance(nearestFoe, player) > 95;
    const carrierSpeed = openField ? 302 : PLAYER_RUN_SPEED;
    moveToward(world, player, goal.x, goal.y + (player.y <= PITCH_CENTRE_Y ? -40 : 40), carrierSpeed, dt);
    const heldFor = world.time - player.possessAt;
    if (heldFor > 0.3 && player.kickCooldown <= 0) {
      const distGoal = distance(player, goal);
      const presser = nearestOutfielder(world, TEAMS[team === TEAMS[0] ? 1 : 0], player);
      const pressure = presser ? distance(presser, player) : Infinity;
      if (distGoal < 300) {
        shootBall(world, player);
      } else if (pressure < 40) {
        const receiver = choosePassReceiver(world, player);
        if (receiver) passBall(world, player, receiver);
      }
    }
    return;
  }

  if (teamHasBall) {
    // Support: hold the shape, shifted toward the ball and the attack.
    const shiftX = (ball.x - PITCH_CENTRE_X) * 0.38;
    const shiftY = (ball.y - PITCH_CENTRE_Y) * 0.22;
    let tx = player.home.x + shiftX;
    let ty = player.home.y + shiftY;
    if (player.role === 'FW' && owner.role === 'MF') {
      tx = ball.x + team.attackDir * 130;
      ty = ball.y + (player.home.y - PITCH_CENTRE_Y) * 0.4;
    }
    moveToward(world, player, tx, ty, PLAYER_WALK_SPEED, dt);
    return;
  }

  // Defending or chasing a loose ball: the nearest man presses, a
  // second joins him when the ball is in this team's half, and the
  // rest mark an opponent goal-side rather than drifting to a shape.
  let presser = null;
  let second = null;
  let presserDist = Infinity;
  let secondDist = Infinity;
  for (const p of world.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = distance(p, ball);
    if (d < presserDist) { second = presser; secondDist = presserDist; presser = p; presserDist = d; }
    else if (d < secondDist) { second = p; secondDist = d; }
  }
  const ballInOurHalf = (ball.x - PITCH_CENTRE_X) * team.attackDir < -260;
  if (player === presser || (player === second && ballInOurHalf)) {
    moveToward(world, player, ball.x, ball.y, PLAYER_RUN_SPEED, dt);
    return;
  }
  let mark = null;
  let markDist = Infinity;
  for (const p of world.players) {
    if (p.team === team || p.role === 'GK' || p === ball.owner) continue;
    const d = distance(p, player);
    if (d < markDist) { mark = p; markDist = d; }
  }
  const shapeX = player.home.x + (ball.x - player.home.x) * 0.16;
  const shapeY = player.home.y + (ball.y - player.home.y) * 0.16;
  if (mark) {
    const goalX = defendedGoalX(team);
    const markX = mark.x + (goalX - mark.x) * 0.22;
    const markY = mark.y + (PITCH_CENTRE_Y - mark.y) * 0.12;
    moveToward(world, player, markX * 0.35 + shapeX * 0.65, markY * 0.35 + shapeY * 0.65, PLAYER_WALK_SPEED, dt);
  } else {
    moveToward(world, player, shapeX, shapeY, PLAYER_WALK_SPEED, dt);
  }
}

/** The keeper: guards his line, dives at shots, distributes the ball. */
function stepKeeper(world, keeper, dt) {
  const ball = world.ball;
  const lineX = defendedGoalX(keeper.team) + (keeper.team.attackDir > 0 ? 26 : -26);

  if (ball.owner === keeper) {
    keeper.holdFor = (keeper.holdFor ?? 0) + dt;
    moveToward(world, keeper, lineX, keeper.y, KEEPER_SPEED, dt);
    if (keeper.holdFor > 0.75 && keeper.kickCooldown <= 0) {
      keeper.holdFor = 0;
      const receiver = choosePassReceiver(world, keeper);
      if (receiver) passBall(world, keeper, receiver);
    }
    return;
  }
  keeper.holdFor = 0;

  const goalX = defendedGoalX(keeper.team);
  const shotComing = ball.owner === null
    && Math.sign(ball.vx) === (goalX < PITCH_CENTRE_X ? -1 : 1)
    && Math.abs(ball.x - goalX) < 150;
  // Standing, he shades toward the middle rather than mirroring the
  // ball exactly, so the far corner is a real target.
  const shadedY = PITCH_CENTRE_Y + (ball.y - PITCH_CENTRE_Y) * 0.68;
  let targetY = Math.max(PITCH_CENTRE_Y - GOAL_HALF_WIDTH - 14, Math.min(PITCH_CENTRE_Y + GOAL_HALF_WIDTH + 14, shadedY));
  let speed = KEEPER_SPEED;
  if (shotComing && Math.abs(ball.vx) > 1) {
    const timeToLine = (goalX - ball.x) / ball.vx;
    if (timeToLine > 0) {
      targetY = ball.y + ball.vy * timeToLine + (ball.keeperError ?? 0);
      speed = KEEPER_DIVE_SPEED;
    }
  }
  moveToward(world, keeper, lineX, targetY, speed, dt);

  // A save: a free ball close to the keeper is pushed away, a slow one
  // is gathered in. A hard shot must almost hit him to be stopped.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const saveReach = ballSpeed > 450 ? 19 : 24;
  keeper.saveCooldown = Math.max(0, (keeper.saveCooldown ?? 0) - dt);
  if (keeper.saveCooldown <= 0 && ball.owner === null && ball.z < 26 && distance(keeper, ball) < saveReach) {
    if (ballSpeed < 210) {
      claimBall(world, keeper);
    } else {
      const away = keeper.team.attackDir;
      ball.vx = away * randomRange(world.rng, 260, 380);
      ball.vy = randomRange(world.rng, -190, 190);
      ball.vz = 0;
      ball.z = 0;
      ball.targetReceiver = null;
      ball.kickTimer = 0.1;
      keeper.saveCooldown = 0.4;
      world.crowdExcitement = Math.max(world.crowdExcitement, 0.55);
      world.events.push('save');
    }
  }
}

/** Pressing the carrier long enough pokes the ball loose. */
function stepTackles(world, dt) {
  const ball = world.ball;
  const owner = ball.owner;
  if (!owner) return;
  for (const player of world.players) {
    if (player.team === owner.team || player.role === 'GK') continue;
    if (distance(player, owner) < TACKLE_RANGE) {
      player.pressTime += dt;
      if (player.pressTime >= TACKLE_TIME_TO_POKE) {
        player.pressTime = 0;
        player.kickCooldown = 0.3;
        ball.owner = null;
        ball.targetReceiver = null;
        const dx = ball.x - player.x;
        const dy = ball.y - player.y;
        const len = Math.hypot(dx, dy) || 1;
        ball.vx = (dx / len) * 240 + owner.team.attackDir * 60;
        ball.vy = (dy / len) * 240;
        ball.kickTimer = 0.12;
        world.events.push('tackle');
      }
    } else {
      player.pressTime = Math.max(0, player.pressTime - dt * 2);
    }
  }
}

/** Keep players from standing inside each other. */
function separatePlayers(world) {
  const players = world.players;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 + 2;
      if (dist > 0.01 && dist < min) {
        const push = ((min - dist) / 2) * 0.6;
        const ux = dx / dist;
        const uy = dy / dist;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
}

function clampToPitch(world) {
  for (const p of world.players) {
    p.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH_RIGHT - PLAYER_RADIUS, p.x));
    p.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH_BOTTOM - PLAYER_RADIUS, p.y));
  }
}

function scoreGoal(world, scoringTeamIndex) {
  world.score[scoringTeamIndex] += 1;
  world.lastGoalTeam = scoringTeamIndex;
  world.lastScorer = world.ball.lastTouch;
  if (world.lastScorer) world.lastScorer.celebrate = 2.2;
  world.phase = 'goal';
  world.phaseTimer = 2.4;
  world.crowdExcitement = 1;
  const ball = world.ball;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.owner = null;
  world.events.push('goal');
}

/** A ball over the goal line wide of the posts: goal kick to the keeper. */
function awardGoalKick(world, defendingTeam) {
  const keeper = keeperOf(world, defendingTeam);
  const ball = world.ball;
  ball.x = keeper.x;
  ball.y = keeper.y;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.targetReceiver = null;
  claimBall(world, keeper);
  keeper.holdFor = 0.3;
  world.events.push('whistle');
}

function stepBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + owner.faceX * (PLAYER_RADIUS + BALL_RADIUS + 1);
    ball.y = owner.y + owner.faceY * (PLAYER_RADIUS + BALL_RADIUS + 1);
    ball.z = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 26 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const friction = Math.exp(-1.15 * dt);
  ball.vx *= friction;
  ball.vy *= friction;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.kickTimer = Math.max(0, ball.kickTimer - dt);

  // Off the top and bottom edges the ball bounces back into play.
  if (ball.y < PITCH.y + BALL_RADIUS) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.5;
  }
  if (ball.y > PITCH_BOTTOM - BALL_RADIUS) {
    ball.y = PITCH_BOTTOM - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.5;
  }

  // The goal lines: a goal inside the mouth, a goal kick outside it.
  const inMouth = Math.abs(ball.y - PITCH_CENTRE_Y) <= GOAL_HALF_WIDTH;
  if (ball.x <= PITCH.x - 2) {
    if (inMouth && world.phase === 'play') {
      ball.x = PITCH.x - GOAL_DEPTH + BALL_RADIUS + 2;
      scoreGoal(world, 1);
      return;
    }
    if (!inMouth) {
      awardGoalKick(world, TEAMS[0]);
      return;
    }
  }
  if (ball.x >= PITCH_RIGHT + 2) {
    if (inMouth && world.phase === 'play') {
      ball.x = PITCH_RIGHT + GOAL_DEPTH - BALL_RADIUS - 2;
      scoreGoal(world, 0);
      return;
    }
    if (!inMouth) {
      awardGoalKick(world, TEAMS[1]);
      return;
    }
  }
  ball.x = Math.max(PITCH.x - GOAL_DEPTH, Math.min(PITCH_RIGHT + GOAL_DEPTH, ball.x));

  // Claiming a free ball: the intended receiver gets the benefit of a
  // bigger reach, and a slow ball can be gathered by anyone close.
  if (world.phase === 'play' && ball.z < 30) {
    let claimant = null;
    let claimantDist = Infinity;
    for (const p of world.players) {
      if (p.role === 'GK') continue;
      if (ball.lastTouch === p && ball.kickTimer > 0) continue;
      const reach = p === ball.targetReceiver ? CLAIM_RADIUS + 13 : CLAIM_RADIUS;
      const d = distance(p, ball);
      if (d < reach && d < claimantDist) {
        const speed = Math.hypot(ball.vx, ball.vy);
        // A firmly struck pass can only be gathered by the kicker's own
        // side; an opponent picks it off only once it has slowed to a
        // loose ball. Shots are never claimed by an outfielder at all.
        const isOpponent = ball.lastTouch && p.team !== ball.lastTouch.team;
        const claimable = p === ball.targetReceiver
          || (!isOpponent && speed < 430)
          || (isOpponent && speed < 300);
        if (claimable) {
          claimant = p;
          claimantDist = d;
        }
      }
    }
    if (claimant) {
      // A receiver with an opponent breathing down his neck sometimes
      // lets a firm pass squirt away off his boot.
      const receivingPass = ball.targetReceiver === claimant
        && ball.lastTouch && ball.lastTouch.team === claimant.team;
      const ballSpeedNow = Math.hypot(ball.vx, ball.vy);
      let squirt = false;
      if (receivingPass && ballSpeedNow > 240) {
        for (const p of world.players) {
          if (p.team !== claimant.team && p.role !== 'GK' && distance(p, claimant) < 30) {
            squirt = world.rng() < 0.3;
            break;
          }
        }
      }
      if (squirt) {
        const angle = world.rng() * Math.PI * 2;
        ball.vx = Math.cos(angle) * 190;
        ball.vy = Math.sin(angle) * 190;
        ball.targetReceiver = null;
        ball.lastTouch = claimant;
        ball.kickTimer = 0.12;
        world.events.push('tackle');
      } else {
        claimBall(world, claimant);
      }
    }
  }
}

function finishMatch(world) {
  world.phase = 'fulltime';
  world.finished = true;
  world.events.push('whistle');
  world.events.push('whistle');
  world.events.push('whistle');
}

/** The match result line, once the clock has run out. */
export function resultText(world) {
  const [sun, nor] = world.score;
  if (sun > nor) return `Sunfield win ${sun}-${nor}`;
  if (nor > sun) return `Northmere win ${nor}-${sun}`;
  return `Honours even, ${sun}-${nor}`;
}

/** The scoreboard clock text for the world's clock, e.g. "63:24". */
export function clockText(world) {
  const gameSeconds = Math.min(90 * 60, Math.floor(world.clock * GAME_SECONDS_PER_REAL_SECOND));
  const mm = String(Math.floor(gameSeconds / 60)).padStart(2, '0');
  const ss = String(gameSeconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/**
 * Advance the match by `dt` seconds of real time. `input` steers the
 * controlled Sunfield player: { moveX, moveY, sprint, pass, shoot }.
 */
export function stepWorld(world, input, dt) {
  world.time += dt;
  for (const p of world.players) {
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    p.celebrate = Math.max(0, p.celebrate - dt);
  }
  world.crowdExcitement = Math.max(0, world.crowdExcitement - dt * 0.25);

  if (world.phase === 'fulltime') return;

  if (world.phase === 'kickoff' || world.phase === 'goal') {
    world.phaseTimer -= dt;
    // Players drift back to their shape while the game is stopped.
    for (const p of world.players) {
      if (world.phase === 'goal' && p === world.lastScorer) continue;
      moveToward(world, p, p.home.x, p.home.y, PLAYER_WALK_SPEED * 0.7, dt);
    }
    if (world.phase === 'goal') stepBall(world, dt);
    if (world.phase === 'kickoff' && world.ball.owner) {
      const taker = world.ball.owner;
      world.ball.x = taker.x + taker.faceX * (PLAYER_RADIUS + BALL_RADIUS + 1);
      world.ball.y = taker.y + taker.faceY * (PLAYER_RADIUS + BALL_RADIUS + 1);
    }
    if (world.phaseTimer <= 0) {
      if (world.phase === 'goal') {
        setupKickoff(world, TEAMS[world.lastGoalTeam === 0 ? 1 : 0]);
        world.phase = 'kickoff';
        world.phaseTimer = 0.9;
      } else {
        world.phase = 'play';
        world.events.push('whistle');
      }
    }
    separatePlayers(world);
    clampToPitch(world);
    return;
  }

  // phase 'play'
  world.clock += dt;
  if (world.clock >= MATCH_SECONDS) {
    finishMatch(world);
    return;
  }

  // Keep the steered player on the Sunfield man nearest the action
  // while Sunfield do not have the ball.
  if (!world.ball.owner || world.ball.owner.team !== TEAMS[0]) {
    const nearest = nearestOutfielder(world, TEAMS[0], world.ball);
    if (nearest && world.controlled !== nearest) world.controlled = nearest;
  } else if (world.ball.owner.role !== 'GK') {
    world.controlled = world.ball.owner;
  }

  for (const p of world.players) {
    if (p === world.controlled && p.team === TEAMS[0]) {
      stepUserPlayer(world, input, dt);
    } else if (p.role === 'GK') {
      stepKeeper(world, p, dt);
    } else {
      stepAiOutfielder(world, p, dt);
    }
  }
  stepTackles(world, dt);
  stepBall(world, dt);
  separatePlayers(world);
  clampToPitch(world);
}
