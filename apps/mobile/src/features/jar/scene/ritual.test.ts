import { foldPoint, NOTE, SHEET } from './fold';
import { BEATS, momentAt, ritualFrame, type Pose } from './ritual';
import { NOTE_RADIUS, PILE } from './pile';

const pose = (position: Pose['position']): Pose => ({ position, turn: [0, 0, 0, 1] });
const path = { start: pose([0, 2, 6]), hold: pose([0, 3, 5]), rest: [0.6, 0.4, 0.5] as Pose['position'], roll: 0.4 };
const STEP = 1 / 120;
const frameAt = (time: number) => ({ ...momentAt(time), ...ritualFrame(momentAt(time), path) });

describe('the save ritual', () => {
  it('starts on the composer and ends at rest in the pile, with the lid closed', () => {
    const first = frameAt(0);
    expect(first.page.position).toEqual(path.start.position);
    expect(first.page.fold).toEqual([0, 0, 0]);
    expect(first.dusk).toBe(0);

    const last = frameAt(BEATS.end);
    last.page.position.forEach((value, i) => expect(value).toBeCloseTo(path.rest[i], 3));
    expect(last.page.roll).toBeCloseTo(path.roll, 3);
    expect(last.page.fold).toEqual([1, 1, 1]);
    expect(last.shaped).toBe(1);
    expect(last.lid.position.map(Math.abs)).toEqual([0, 0, 0]);
    expect(last.dusk).toBe(0);
    expect(last.stage).toBe(0);
  });

  it('never jumps between frames', () => {
    let previous = frameAt(0);
    for (let time = STEP; time <= BEATS.end; time += STEP) {
      const frame = frameAt(time);
      const moved = Math.hypot(...frame.page.position.map((v, i) => v - previous.page.position[i]));
      const lidMoved = Math.hypot(...frame.lid.position.map((v, i) => v - previous.lid.position[i]));
      const turned = Math.abs(frame.page.turn.reduce((sum, v, i) => sum + v * previous.page.turn[i], 0));
      expect(moved).toBeLessThan(0.1);
      expect(lidMoved).toBeLessThan(0.08);
      expect(turned).toBeGreaterThan(0.99);
      if (frame.shaped > 0.15) expect(Math.abs(frame.page.roll - previous.page.roll)).toBeLessThan(0.2);
      previous = frame;
    }
  });

  it('keeps the note inside the neck, and the lid out of its way', () => {
    for (let time = BEATS.release; time <= BEATS.land; time += STEP) {
      const { page, lid } = frameAt(time);
      const [x, y, z] = page.position;
      if (y > 2.35) expect(Math.hypot(x, z)).toBeLessThan(0.05);
      expect(lid.position[0]).toBeGreaterThan(1);
    }
  });
});

describe('the folded packet', () => {
  it('is a third of the page wide and half as tall', () => {
    const corners = [-0.5, -0.17, 0, 0.17, 0.5].flatMap((x) =>
      [-0.5, 0, 0.5].map((y) => foldPoint(x * SHEET.width, y * SHEET.height, [1, 1, 1])),
    );
    const extent = (axis: 0 | 1 | 2) => {
      const values = corners.map((corner) => corner[axis]);
      return Math.max(...values) - Math.min(...values);
    };
    expect(extent(0)).toBeCloseTo(NOTE.width, 1);
    expect(extent(1)).toBeCloseTo(NOTE.height, 1);
    expect(extent(2)).toBeLessThan(0.07);
  });

  it('is flat before any fold', () => {
    expect(foldPoint(0.3, -0.2, [0, 0, 0])).toEqual([0.3, -0.2, 0]);
  });
});

it('has a resting place inside the glass for every day of a leap year', () => {
  expect(PILE.length / 3).toBe(366);
  for (let i = 0; i < PILE.length; i += 3) {
    expect(Math.hypot(PILE[i], PILE[i + 2]) / 1000).toBeLessThanOrEqual(0.95 - NOTE_RADIUS + 0.001);
    expect(PILE[i + 1] / 1000).toBeGreaterThanOrEqual(NOTE_RADIUS);
    expect(PILE[i + 1]).toBeLessThan(2300);
  }
});
