import { buildPacket, foldPoint, SHEET } from './fold';
import { BEATS, ritualFrame, type Pose } from './ritual';
import { PILE } from './pile';

const pose = (position: Pose['position']): Pose => ({ position, turn: [0, 0, 0, 1] });
const path = { start: pose([0, 2, 6]), hold: pose([0, 3, 5]), rest: pose([0.6, 0.4, 0.5]) };
const STEP = 1 / 120;

describe('the save ritual', () => {
  it('starts on the composer and ends at rest in the pile, with the lid closed', () => {
    const first = ritualFrame(0, path);
    expect(first.page.position).toEqual(path.start.position);
    expect(first.page.fold).toEqual([0, 0, 0]);
    expect(first.dusk).toBe(0);

    const last = ritualFrame(BEATS.end, path);
    last.page.position.forEach((value, i) => expect(value).toBeCloseTo(path.rest.position[i], 3));
    expect(last.page.fold).toEqual([1, 1, 1]);
    expect(last.lid.position.map(Math.abs)).toEqual([0, 0, 0]);
    expect(last.dusk).toBe(0);
    expect(last.stage).toBe(0);
  });

  it('never jumps between frames', () => {
    let previous = ritualFrame(0, path);
    for (let time = STEP; time <= BEATS.end; time += STEP) {
      const frame = ritualFrame(time, path);
      const moved = Math.hypot(...frame.page.position.map((v, i) => v - previous.page.position[i]));
      const lidMoved = Math.hypot(...frame.lid.position.map((v, i) => v - previous.lid.position[i]));
      const turned = Math.abs(frame.page.turn.reduce((sum, v, i) => sum + v * previous.page.turn[i], 0));
      expect(moved).toBeLessThan(0.1);
      expect(lidMoved).toBeLessThan(0.08);
      expect(turned).toBeGreaterThan(0.99);
      previous = frame;
    }
  });

  it('keeps the note inside the neck, and the lid out of its way', () => {
    for (let time = BEATS.release; time <= BEATS.land; time += STEP) {
      const { page, lid } = ritualFrame(time, path);
      const [x, y, z] = page.position;
      if (y > 2.35) expect(Math.hypot(x, z)).toBeLessThan(0.05);
      expect(lid.position[0]).toBeGreaterThan(1);
    }
  });
});

describe('the folded packet', () => {
  it('is a third of the page wide and half as tall', () => {
    const { positions } = buildPacket();
    const extent = (axis: number) => {
      const values = Array.from(positions).filter((_, i) => i % 3 === axis);
      return Math.max(...values) - Math.min(...values);
    };
    expect(extent(0)).toBeCloseTo(SHEET.width / 3, 1);
    expect(extent(1)).toBeCloseTo(SHEET.height / 2, 1);
    expect(extent(2)).toBeLessThan(0.07);
  });

  it('is flat before any fold', () => {
    expect(foldPoint(0.3, -0.2, [0, 0, 0])).toEqual([0.3, -0.2, 0]);
  });
});

it('has a resting place inside the glass for every day of a leap year', () => {
  expect(PILE.length / 7).toBe(366);
  for (let i = 0; i < PILE.length; i += 7) {
    expect(Math.hypot(PILE[i], PILE[i + 2])).toBeLessThan(950);
    expect(PILE[i + 1]).toBeGreaterThan(0);
    expect(PILE[i + 1]).toBeLessThan(2300);
  }
});
