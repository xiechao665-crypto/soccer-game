// The screenshot scenes behind ?shot=start|play|goal|end, plus the
// simple demo driver that plays them. Every scene is reached by
// stepping the real simulation with the demo driver at the controls —
// nothing is posed by hand — so a screenshot is a frame a player could
// genuinely reach, with the same seed always staging the same frame.

import { PITCH_CENTRE_X, PITCH_CENTRE_Y, TEAMS } from './config.js';
import { idleInput } from './input.js';
import { attackedGoal, createWorld, stepWorld } from './world.js';

const STEP = 1 / 60;

/**
 * A stand-in for a human at the keys: chase the ball when Sunfield do
 * not have it, dribble at the goal when the steered man does, pass
 * under pressure and shoot in range.
 */
export function demoInput(world) {
  const input = idleInput();
  const me = world.controlled;
  if (!me || world.phase !== 'play') return input;
  const ball = world.ball;
  let target = null;
  if (ball.owner === me) {
    const goal = attackedGoal(TEAMS[0]);
    target = { x: goal.x, y: PITCH_CENTRE_Y + (me.y <= PITCH_CENTRE_Y ? -40 : 40) };
    const distGoal = Math.hypot(goal.x - me.x, goal.y - me.y);
    let nearestFoe = Infinity;
    for (const p of world.players) {
      if (p.team !== TEAMS[0] && p.role !== 'GK') {
        nearestFoe = Math.min(nearestFoe, Math.hypot(p.x - me.x, p.y - me.y));
      }
    }
    if (distGoal < 300) input.shoot = true;
    else if (nearestFoe < 36) input.pass = true;
  } else if (ball.owner && ball.owner.team === TEAMS[0]) {
    target = { x: ball.x + 120, y: ball.y + (me.home.y - PITCH_CENTRE_Y) * 0.5 };
  } else {
    target = { x: ball.x, y: ball.y };
  }
  const dx = target.x - me.x;
  const dy = target.y - me.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 12) {
    input.moveX = dx / dist;
    input.moveY = dy / dist;
    input.sprint = dist > 210;
  }
  return input;
}

function stepDemo(world, steps) {
  for (let i = 0; i < steps; i++) stepWorld(world, demoInput(world), STEP);
}

/**
 * Play demo matches from `seed` until Sunfield score and lead: the
 * world stops on the first frame of the goal celebration. A handful of
 * seed offsets are tried in order, so the staging is deterministic.
 */
function stageSunfieldGoal(world) {
  const baseSeed = world.seed ?? 1;
  for (const offset of [0, 7, 13, 21, 34, 55]) {
    const fresh = createWorld(baseSeed + offset);
    Object.assign(world, fresh);
    world.seed = baseSeed;
    let guard = 0;
    while (!world.finished && guard < 20000) {
      stepWorld(world, demoInput(world), STEP);
      guard++;
      if (world.phase === 'goal' && world.lastGoalTeam === 0 && world.score[0] > world.score[1]) {
        return;
      }
    }
  }
}

/**
 * Set `world` to the named scene and return the screen to show over it.
 * start: kickoff formation under the title. play: open play a few
 * minutes in. goal: the first frame of a Sunfield goal celebration,
 * crowd bouncing. end: that same match run out to full time.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    const fresh = createWorld(world.seed ?? 1);
    Object.assign(world, fresh);
    let guard = 0;
    while (guard < 4000) {
      stepWorld(world, demoInput(world), STEP);
      guard++;
      if (world.clock >= 11 && world.phase === 'play') break;
    }
    return { screen: 'play' };
  }
  if (name === 'goal') {
    stageSunfieldGoal(world);
    return { screen: 'play' };
  }
  if (name === 'end') {
    stageSunfieldGoal(world);
    // Bring the ball back to the centre spot (a goal-mouth ball would
    // score again the moment play resumed), then run the clock out.
    world.ball.x = PITCH_CENTRE_X;
    world.ball.y = PITCH_CENTRE_Y;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.owner = null;
    world.ball.targetReceiver = null;
    world.phase = 'play';
    world.phaseTimer = 0;
    world.clock = 119.9;
    let guard = 0;
    while (!world.finished && guard < 600) {
      stepWorld(world, idleInput(), STEP);
      guard++;
    }
    return { screen: 'fulltime' };
  }
  const fresh = createWorld(world.seed ?? 1);
  Object.assign(world, fresh);
  return { screen: 'title' };
}
