import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const ROUND_SECONDS = 30;
export const POINTS_PER_WHACK = 10;
export const COLUMNS = 3;
export const ROWS = 3;
export const HIT_RADIUS = 50;
/** Seconds between moles at the start and at the end of a round. */
export const SPAWN_INTERVAL = { start: 1, end: 0.35 } as const;
/** Seconds a mole stays up at the start and at the end of a round. */
export const UP_TIME = { start: 1.2, end: 0.6 } as const;
const BONK_SECONDS = 0.25;

export interface Hole {
  x: number;
  y: number;
  /** Seconds until the mole drops back down; 0 when it's down. */
  up: number;
  /** Seconds left of the whacked animation; 0 when there's none. */
  bonk: number;
}

export interface WhackAMoleState {
  holes: Hole[];
  timeLeft: number;
  /** Seconds until the next mole pops up. */
  untilNext: number;
  score: number;
  whacks: number;
  phase: 'playing' | 'over';
}

export function createState(): WhackAMoleState {
  const holes = Array.from({ length: COLUMNS * ROWS }, (_, i) => ({
    x: (WIDTH / (COLUMNS + 1)) * ((i % COLUMNS) + 1),
    y: 150 + 120 * Math.floor(i / COLUMNS),
    up: 0,
    bonk: 0,
  }));
  return {
    holes,
    timeLeft: ROUND_SECONDS,
    untilNext: 0.5,
    score: 0,
    whacks: 0,
    phase: 'playing',
  };
}

/** How far through the round we are, from 0 at the start to 1 at the end. */
function progress(state: WhackAMoleState): number {
  return 1 - state.timeLeft / ROUND_SECONDS;
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** Moles pop up more often as the round goes on. */
export function spawnInterval(state: WhackAMoleState): number {
  return lerp(SPAWN_INTERVAL.start, SPAWN_INTERVAL.end, progress(state));
}

/** Moles stay up for less time as the round goes on. */
export function upTime(state: WhackAMoleState): number {
  return lerp(UP_TIME.start, UP_TIME.end, progress(state));
}

/** Where a mole's head is, a little above its hole. */
export function moleCenter(hole: Hole): { x: number; y: number } {
  return { x: hole.x, y: hole.y - 30 };
}

/** Whacks the mole at the click, if one is up there. Returns true on a hit. */
export function whack(state: WhackAMoleState, x: number, y: number): boolean {
  if (state.phase !== 'playing') return false;
  const hole = state.holes.find((h) => {
    const head = moleCenter(h);
    return h.up > 0 && Math.hypot(x - head.x, y - head.y) <= HIT_RADIUS;
  });
  if (!hole) return false;
  hole.up = 0;
  hole.bonk = BONK_SECONDS;
  state.score += POINTS_PER_WHACK;
  state.whacks += 1;
  return true;
}

/** Advances the game by `dt` seconds. `random` picks which hole a mole pops from. */
export function step(state: WhackAMoleState, dt: number, random: () => number = Math.random) {
  if (state.phase !== 'playing') return;

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  for (const hole of state.holes) {
    hole.up = Math.max(0, hole.up - dt);
    hole.bonk = Math.max(0, hole.bonk - dt);
  }

  if (state.timeLeft === 0) {
    for (const hole of state.holes) hole.up = 0;
    state.phase = 'over';
    return;
  }

  state.untilNext -= dt;
  while (state.untilNext <= 0) {
    const empty = state.holes.filter((h) => h.up === 0 && h.bonk === 0);
    if (empty.length > 0) {
      const hole = empty[Math.min(Math.floor(random() * empty.length), empty.length - 1)];
      hole.up = upTime(state);
    }
    state.untilNext += spawnInterval(state);
  }
}

function draw(ctx: CanvasRenderingContext2D, state: WhackAMoleState) {
  const { colors } = theme;

  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  for (const hole of state.holes) {
    ctx.fillStyle = colors.background;
    ctx.beginPath();
    ctx.ellipse(hole.x, hole.y, 60, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    if (hole.up > 0) {
      const head = moleCenter(hole);
      ctx.fillStyle = colors.wood;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 34, Math.PI, 0);
      ctx.lineTo(head.x + 34, hole.y);
      ctx.lineTo(head.x - 34, hole.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = colors.text;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(head.x + side * 12, head.y - 6, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = colors.danger;
      ctx.beginPath();
      ctx.arc(head.x, head.y + 8, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    if (hole.bonk > 0) {
      const head = moleCenter(hole);
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 4;
      ctx.globalAlpha = hole.bonk / BONK_SECONDS;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 20 + (1 - hole.bonk / BONK_SECONDS) * 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Time ${Math.ceil(state.timeLeft)}s`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Time's up! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const whackAMole: CarnivalGame = {
  id: 'whack-a-mole',
  name: 'Whack-a-Mole',
  description:
    'Whack the moles before they duck back down. They get quicker as the clock runs out.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      whack(
        state,
        ((event.clientX - rect.left) / rect.width) * WIDTH,
        ((event.clientY - rect.top) / rect.height) * HEIGHT,
      );
    };
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't skip the round.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(whackAMole.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default whackAMole;
