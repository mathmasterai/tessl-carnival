import { describe, expect, it } from 'vitest';
import {
  COLUMNS,
  POINTS_PER_WHACK,
  ROUND_SECONDS,
  ROWS,
  SPAWN_INTERVAL,
  UP_TIME,
  createState,
  moleCenter,
  spawnInterval,
  step,
  upTime,
  whack,
} from './game';

describe('whack-a-mole', () => {
  it('starts a full round with every mole down and no score', () => {
    const state = createState();
    expect(state.holes).toHaveLength(COLUMNS * ROWS);
    expect(state.holes.every((h) => h.up === 0)).toBe(true);
    expect(state.timeLeft).toBe(ROUND_SECONDS);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('pops a mole up from an empty hole when the next one is due', () => {
    const state = createState();
    state.untilNext = 0.1;
    step(state, 0.2, () => 0);
    expect(state.holes[0].up).toBeGreaterThan(0);
    expect(state.holes.filter((h) => h.up > 0)).toHaveLength(1);
  });

  it('drops a mole back down when its time is up', () => {
    const state = createState();
    state.untilNext = 10;
    state.holes[4].up = 0.5;
    step(state, 0.6);
    expect(state.holes[4].up).toBe(0);
  });

  it('scores a whack on a mole that is up and sends it down', () => {
    const state = createState();
    const hole = state.holes[2];
    hole.up = 1;
    const head = moleCenter(hole);
    expect(whack(state, head.x + 10, head.y)).toBe(true);
    expect(state.score).toBe(POINTS_PER_WHACK);
    expect(hole.up).toBe(0);
  });

  it('misses an empty hole and a click away from the mole', () => {
    const state = createState();
    const head = moleCenter(state.holes[0]);
    expect(whack(state, head.x, head.y)).toBe(false);
    state.holes[0].up = 1;
    expect(whack(state, head.x + 200, head.y)).toBe(false);
    expect(state.score).toBe(0);
  });

  it('cannot whack the same mole twice', () => {
    const state = createState();
    state.holes[0].up = 1;
    const head = moleCenter(state.holes[0]);
    whack(state, head.x, head.y);
    expect(whack(state, head.x, head.y)).toBe(false);
    expect(state.score).toBe(POINTS_PER_WHACK);
  });

  it('pops moles up faster and for less time as the round goes on', () => {
    const state = createState();
    expect(spawnInterval(state)).toBe(SPAWN_INTERVAL.start);
    expect(upTime(state)).toBe(UP_TIME.start);
    state.timeLeft = ROUND_SECONDS / 2;
    const midInterval = spawnInterval(state);
    expect(midInterval).toBeLessThan(SPAWN_INTERVAL.start);
    state.timeLeft = 0;
    expect(spawnInterval(state)).toBeCloseTo(SPAWN_INTERVAL.end);
    expect(spawnInterval(state)).toBeLessThan(midInterval);
    expect(upTime(state)).toBeCloseTo(UP_TIME.end);
  });

  it('ends the round when the time runs out and hides every mole', () => {
    const state = createState();
    state.timeLeft = 0.1;
    state.holes[1].up = 1;
    step(state, 0.2);
    expect(state.phase).toBe('over');
    expect(state.timeLeft).toBe(0);
    expect(state.holes.every((h) => h.up === 0)).toBe(true);
  });

  it('ignores whacks once the round is over', () => {
    const state = createState();
    state.phase = 'over';
    state.holes[0].up = 1;
    const head = moleCenter(state.holes[0]);
    expect(whack(state, head.x, head.y)).toBe(false);
    expect(state.score).toBe(0);
  });
});
