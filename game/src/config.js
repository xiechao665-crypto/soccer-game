// Sunfield vs Northmere: the numbers every other file shares.
// The pitch geometry is in canvas pixels on a 1280x800 stage; the match
// clock runs 90 game minutes over MATCH_SECONDS of real time.

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 800;
export const SCOREBOARD_HEIGHT = 56;

// The playing rectangle. The apron between it and the stage edge holds
// the goals and the crowd.
export const PITCH = { x: 90, y: 110, width: 1100, height: 632 };
export const PITCH_RIGHT = PITCH.x + PITCH.width;
export const PITCH_BOTTOM = PITCH.y + PITCH.height;
export const PITCH_CENTRE_X = PITCH.x + PITCH.width / 2;
export const PITCH_CENTRE_Y = PITCH.y + PITCH.height / 2;

// The goal mouth is centred on each goal line; GOAL_DEPTH is how far the
// net reaches into the apron behind the line.
export const GOAL_HALF_WIDTH = 62;
export const GOAL_DEPTH = 30;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

// A full match: 90:00 on the scoreboard over two real minutes.
export const MATCH_SECONDS = 120;
export const GAME_SECONDS_PER_REAL_SECOND = 45;

// Movement and ball speeds, pixels a second.
export const PLAYER_WALK_SPEED = 205;
export const PLAYER_RUN_SPEED = 262;
export const USER_WALK_SPEED = 248;
export const USER_SPRINT_SPEED = 338;
export const KEEPER_SPEED = 305;
export const KEEPER_DIVE_SPEED = 410;
export const PASS_SPEED = 615;
export const SHOT_MIN_SPEED = 700;
export const SHOT_MAX_SPEED = 880;

// Stamina: sprinting drains the controlled player's tank, standing off
// the sprint key refills it, and an empty tank means no sprint.
export const STAMINA_DRAIN_PER_SECOND = 0.34;
export const STAMINA_REGEN_PER_SECOND = 0.22;

// The two clubs. Sunfield (gold) attack the right-hand goal first;
// Northmere (sky) attack the left. `attackDir` is +1 when the team
// attacks the right goal, -1 for the left.
export const TEAMS = [
  {
    id: 'SUN',
    name: 'Sunfield',
    short: 'SUN',
    shirt: '#f2a81d',
    trim: '#20304a',
    skin: '#e8b98a',
    attackDir: 1,
  },
  {
    id: 'NOR',
    name: 'Northmere',
    short: 'NOR',
    shirt: '#39a7c9',
    trim: '#f4f7f8',
    skin: '#c98d64',
    attackDir: -1,
  },
];

export const KEEPER_SHIRT = '#e5484d';
