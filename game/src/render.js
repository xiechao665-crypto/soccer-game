// Everything the canvas shows: the striped pitch with its marked
// areas and netted goals, the crowd in the apron around it, ten players
// in two readable kits, a ball that rises off the turf when it is shot,
// the scoreboard bar with the clock and the steered player's stamina,
// and the GOAL banner while the scorer celebrates.

import {
  BALL_RADIUS, GOAL_DEPTH, GOAL_HALF_WIDTH, KEEPER_SHIRT, PITCH,
  PITCH_BOTTOM, PITCH_CENTRE_X, PITCH_CENTRE_Y, PITCH_RIGHT,
  PLAYER_RADIUS, SCOREBOARD_HEIGHT, STAGE_HEIGHT, STAGE_WIDTH, TEAMS,
} from './config.js';
import { createRandom } from './random.js';
import { clockText } from './world.js';

const LINE = 'rgba(255,255,255,0.92)';
const CROWD_COLORS = ['#e8c25e', '#d96b4f', '#7fb3d5', '#e8e3d8', '#a3d97e', '#c97fb8', '#e88ca0'];

// The crowd is fixed dots in the apron, built once from a seeded
// generator; only their bounce changes, with the world's excitement.
const crowdDots = buildCrowdDots();

function buildCrowdDots() {
  const random = createRandom(20261208);
  const dots = [];
  const add = (x, y) => {
    dots.push({
      x: x + (random() - 0.5) * 6,
      y: y + (random() - 0.5) * 6,
      color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)],
      phase: random() * Math.PI * 2,
    });
  };
  for (let x = 18; x < STAGE_WIDTH - 10; x += 15) {
    for (let y = 66; y < PITCH.y - 12; y += 14) add(x, y);
    for (let y = PITCH_BOTTOM + 10; y < STAGE_HEIGHT - 8; y += 14) add(x, y);
  }
  for (let y = PITCH.y + 14; y < PITCH_BOTTOM - 8; y += 14) {
    if (Math.abs(y - PITCH_CENTRE_Y) < GOAL_HALF_WIDTH + 26) continue;
    for (let x = 12; x < PITCH.x - 14; x += 15) add(x, y);
    for (let x = PITCH_RIGHT + 14; x < STAGE_WIDTH - 10; x += 15) add(x, y);
  }
  return dots;
}

function drawCrowd(ctx, world, t) {
  ctx.fillStyle = '#1d4d2a';
  ctx.fillRect(0, SCOREBOARD_HEIGHT, STAGE_WIDTH, STAGE_HEIGHT - SCOREBOARD_HEIGHT);
  const excitement = world.crowdExcitement;
  for (const dot of crowdDots) {
    const bounce = excitement > 0.03
      ? -excitement * (1.5 + 3.2 * Math.abs(Math.sin(t * 7 + dot.phase)))
      : Math.sin(t * 1.4 + dot.phase) * 0.4;
    ctx.fillStyle = dot.color;
    ctx.fillRect(dot.x - 2.4, dot.y - 2.4 + bounce, 4.8, 4.8);
  }
}

function drawGoal(ctx, lineX, dir) {
  // dir +1: the net reaches left from the line; -1: right.
  const netX = dir > 0 ? lineX - GOAL_DEPTH : lineX;
  ctx.fillStyle = 'rgba(240,244,246,0.20)';
  ctx.fillRect(netX, PITCH_CENTRE_Y - GOAL_HALF_WIDTH, GOAL_DEPTH, GOAL_HALF_WIDTH * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  for (let gx = netX + 6; gx < netX + GOAL_DEPTH; gx += 7) {
    ctx.beginPath();
    ctx.moveTo(gx, PITCH_CENTRE_Y - GOAL_HALF_WIDTH);
    ctx.lineTo(gx, PITCH_CENTRE_Y + GOAL_HALF_WIDTH);
    ctx.stroke();
  }
  for (let gy = PITCH_CENTRE_Y - GOAL_HALF_WIDTH + 7; gy < PITCH_CENTRE_Y + GOAL_HALF_WIDTH; gy += 7) {
    ctx.beginPath();
    ctx.moveTo(netX, gy);
    ctx.lineTo(netX + GOAL_DEPTH, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(lineX, PITCH_CENTRE_Y - GOAL_HALF_WIDTH);
  ctx.lineTo(lineX, PITCH_CENTRE_Y + GOAL_HALF_WIDTH);
  ctx.stroke();
}

function drawPitch(ctx) {
  // Mowing stripes along the length of the pitch.
  const bands = 10;
  const bandWidth = PITCH.width / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da34f' : '#349548';
    ctx.fillRect(PITCH.x + i * bandWidth, PITCH.y, bandWidth + 1, PITCH.height);
  }
  drawGoal(ctx, PITCH.x, 1);
  drawGoal(ctx, PITCH_RIGHT, -1);

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTRE_X, PITCH.y);
  ctx.lineTo(PITCH_CENTRE_X, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, 88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE_X, PITCH_CENTRE_Y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty and six-yard boxes at both ends, penalty spots, corner arcs.
  for (const dir of [1, -1]) {
    const lineX = dir > 0 ? PITCH.x : PITCH_RIGHT;
    const inward = dir;
    ctx.strokeRect(
      Math.min(lineX, lineX + inward * 132),
      PITCH_CENTRE_Y - 172,
      132,
      344,
    );
    ctx.strokeRect(
      Math.min(lineX, lineX + inward * 54),
      PITCH_CENTRE_Y - 96,
      54,
      192,
    );
    ctx.beginPath();
    ctx.arc(lineX + inward * 90, PITCH_CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // The penalty arc: the part of the spot's circle outside the box.
    ctx.beginPath();
    ctx.arc(lineX + inward * 90, PITCH_CENTRE_Y, 68, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  const corners = [
    [PITCH.x, PITCH.y, 0],
    [PITCH_RIGHT, PITCH.y, Math.PI / 2],
    [PITCH_RIGHT, PITCH_BOTTOM, Math.PI],
    [PITCH.x, PITCH_BOTTOM, -Math.PI / 2],
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 15, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawPlayer(ctx, world, player, t) {
  let yOff = 0;
  if (player.celebrate > 0) {
    yOff = -Math.abs(Math.sin((2.2 - player.celebrate) * 9)) * 9 * Math.min(1, player.celebrate);
  }
  const x = player.x;
  const y = player.y + yOff;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS * 0.82, PLAYER_RADIUS * 0.95, PLAYER_RADIUS * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // The steered Sunfield player wears a gold ring.
  if (world.controlled === player) {
    ctx.strokeStyle = `rgba(255,215,64,${0.75 + 0.25 * Math.sin(t * 5)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER_RADIUS + 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd740';
    ctx.beginPath();
    ctx.moveTo(x - 6, y - PLAYER_RADIUS - 16);
    ctx.lineTo(x + 6, y - PLAYER_RADIUS - 16);
    ctx.lineTo(x, y - PLAYER_RADIUS - 8);
    ctx.closePath();
    ctx.fill();
  }

  // Body in the kit shirt, shorts band across the lower half.
  const shirt = player.role === 'GK' ? KEEPER_SHIRT : player.team.shirt;
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = player.team.trim;
  ctx.fillRect(x - PLAYER_RADIUS, y + PLAYER_RADIUS * 0.35, PLAYER_RADIUS * 2, PLAYER_RADIUS * 0.7);
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();

  // Head, turned the way the player faces, and his number below it.
  ctx.fillStyle = player.team.skin;
  ctx.beginPath();
  ctx.arc(x + player.faceX * 3, y - 3 + player.faceY * 3, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = '700 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y + 7.5);
}

function drawBall(ctx, world) {
  const ball = world.ball;
  // Shadow on the turf, the ball itself lifted by its height so a shot
  // visibly rises.
  ctx.fillStyle = `rgba(0,0,0,${0.3 - Math.min(0.18, ball.z * 0.004)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, BALL_RADIUS * 0.9, BALL_RADIUS * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const radius = BALL_RADIUS + ball.z * 0.3;
  const by = ball.y - ball.z;
  ctx.fillStyle = '#f7f7f2';
  ctx.beginPath();
  ctx.arc(ball.x, by, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#263238';
  const spin = ball.x * 0.045 + ball.y * 0.02;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * radius * 0.55, by + Math.sin(a) * radius * 0.55, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, world) {
  ctx.fillStyle = '#12222f';
  ctx.fillRect(0, 0, STAGE_WIDTH, SCOREBOARD_HEIGHT);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, SCOREBOARD_HEIGHT - 2, STAGE_WIDTH, 2);

  ctx.textBaseline = 'middle';
  // Teams and score, left.
  let x = 26;
  ctx.textAlign = 'left';
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText('SUNFIELD', x, 29);
  x += ctx.measureText('SUNFIELD').width + 16;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px system-ui, sans-serif';
  const scoreText = `${world.score[0]} - ${world.score[1]}`;
  ctx.fillText(scoreText, x, 29);
  x += ctx.measureText(scoreText).width + 16;
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText('NORTHMERE', x, 29);

  // The clock, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 31px ui-monospace, Menlo, monospace';
  ctx.fillText(clockText(world), STAGE_WIDTH / 2, 29);

  // The steered player's stamina and the keys, right.
  const stamina = world.controlled ? world.controlled.stamina : 1;
  ctx.textAlign = 'left';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('STAMINA', 972, 15);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(972, 24, 130, 9);
  ctx.fillStyle = stamina > 0.3 ? '#7ed957' : '#e5484d';
  ctx.fillRect(972, 24, 130 * stamina, 9);
  ctx.font = '500 12.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('WASD move · J / Space pass · K shoot · Shift sprint', 972, 45);

  if (world.phase === 'fulltime') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd740';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('FULL TIME', STAGE_WIDTH / 2, 47);
  }
}

function drawBanner(ctx, world) {
  if (world.phase === 'goal') {
    const team = TEAMS[world.lastGoalTeam];
    ctx.fillStyle = 'rgba(10,20,14,0.62)';
    ctx.fillRect(0, PITCH_CENTRE_Y - 64, STAGE_WIDTH, 128);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = team.shirt;
    ctx.font = '800 66px system-ui, sans-serif';
    ctx.fillText('GOAL!', STAGE_WIDTH / 2, PITCH_CENTRE_Y - 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText(
      `${team.name} score — Sunfield ${world.score[0]} · ${world.score[1]} Northmere`,
      STAGE_WIDTH / 2,
      PITCH_CENTRE_Y + 36,
    );
  } else if (world.phase === 'kickoff' && world.time > 0.1) {
    // The pill marks restarts once a match is under way; on the title
    // screen (a frozen, unstepped kickoff) it stays hidden.
    ctx.fillStyle = 'rgba(10,20,14,0.55)';
    const w = 190;
    ctx.beginPath();
    ctx.roundRect(STAGE_WIDTH / 2 - w / 2, PITCH_CENTRE_Y - 20, w, 40, 20);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK OFF', STAGE_WIDTH / 2, PITCH_CENTRE_Y + 1);
  }
}

/** Draw the whole scene for `world` at animation time `t` (seconds). */
export function drawScene(ctx, world, t) {
  ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  drawCrowd(ctx, world, t);
  drawPitch(ctx);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, world, player, t);
  drawBall(ctx, world);
  drawBanner(ctx, world);
  drawScoreboard(ctx, world);
}
