// The two squads: five a side in a 1-2-1-1 shape — a keeper, two
// defenders, a midfielder and a forward. A player's home is given in
// team space (0..1 across its own half, attack direction applied by
// `formationFor`), so one shape serves both teams and both ends.

import { PITCH, PITCH_CENTRE_X, PITCH_CENTRE_Y, TEAMS } from './config.js';

// Home spots in team space: x runs from the team's own goal (0) to the
// halfway line and beyond (1 is the far goal), y from top (0) to
// bottom (1) of the pitch.
const SHAPE = [
  { role: 'GK', number: 1, homeX: 0.045, homeY: 0.5 },
  { role: 'DF', number: 4, homeX: 0.24, homeY: 0.28 },
  { role: 'DF', number: 5, homeX: 0.24, homeY: 0.72 },
  { role: 'MF', number: 8, homeX: 0.44, homeY: 0.5 },
  { role: 'FW', number: 9, homeX: 0.62, homeY: 0.5 },
];

/** Pitch coordinates of a team-space home spot for `team`. */
export function homePosition(team, spot) {
  const along = team.attackDir > 0 ? spot.homeX : 1 - spot.homeX;
  return {
    x: PITCH.x + along * PITCH.width,
    y: PITCH.y + spot.homeY * PITCH.height,
  };
}

/** One fresh player of `team` in the shape slot `spot`. */
export function createPlayer(team, spot, index) {
  const home = homePosition(team, spot);
  return {
    team,
    index,
    role: spot.role,
    number: spot.number,
    home,
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    faceX: team.attackDir,
    faceY: 0,
    stamina: 1,
    // AI bookkeeping: when this player last made a decision, and how
    // long it has been pressed against the ball carrier (for tackles).
    thinkAt: 0,
    targetX: home.x,
    targetY: home.y,
    pressTime: 0,
    kickCooldown: 0,
    celebrate: 0,
  };
}

/** Both squads, Sunfield first, each in shape order GK, DF, DF, MF, FW. */
export function createSquads() {
  const players = [];
  for (const team of TEAMS) {
    SHAPE.forEach((spot, i) => players.push(createPlayer(team, spot, players.length)));
  }
  return players;
}

/** Send every player back to its home spot (kickoff, after a goal). */
export function resetToFormation(players) {
  for (const player of players) {
    player.x = player.home.x;
    player.y = player.home.y;
    player.vx = 0;
    player.vy = 0;
    player.faceX = player.team.attackDir;
    player.faceY = 0;
    player.targetX = player.home.x;
    player.targetY = player.home.y;
    player.pressTime = 0;
    player.kickCooldown = 0;
  }
}

/** The kickoff taker stands on the centre spot with the ball. */
export function kickoffSpot() {
  return { x: PITCH_CENTRE_X, y: PITCH_CENTRE_Y };
}
