// Keyboard control for the Sunfield player you steer.
// WASD and the arrow keys move, Shift sprints, J or Space passes and
// K shoots. `bindInput` tracks the held keys; `readInput` turns them
// into the plain input object the world steps with, with pass and shoot
// as edge triggers so one press is one kick.

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function bindInput(window_) {
  const held = new Set();
  let passQueued = false;
  let shootQueued = false;

  window_.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      held.add(event.code);
      event.preventDefault();
    }
    if ((event.code === 'KeyJ' || event.code === 'Space') && !event.repeat) {
      passQueued = true;
      event.preventDefault();
    }
    if (event.code === 'KeyK' && !event.repeat) {
      shootQueued = true;
      event.preventDefault();
    }
  });
  window_.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window_.addEventListener('blur', () => {
    held.clear();
  });

  return {
    /** The held movement direction as a unit vector (0,0 when still). */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir === 'up') y -= 1;
        if (dir === 'down') y += 1;
        if (dir === 'left') x -= 1;
        if (dir === 'right') x += 1;
      }
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        return { x: x * inv, y: y * inv };
      }
      return { x, y };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** Build the world's input for this frame, consuming queued kicks. */
    readInput() {
      const dir = this.direction();
      const input = {
        moveX: dir.x,
        moveY: dir.y,
        sprint: this.sprinting(),
        pass: passQueued,
        shoot: shootQueued,
      };
      passQueued = false;
      shootQueued = false;
      return input;
    },
  };
}

/** An input object with nothing pressed, for tests and staged scenes. */
export function idleInput() {
  return { moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false };
}
