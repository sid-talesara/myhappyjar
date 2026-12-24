import { poured, tally, YEAR_BEATS, yearView } from './yearOpening';

const stage = { width: 390, height: 844 };
const notes = (color: string, count: number) => Array.from({ length: count }, () => ({ color }));

describe('opening a year', () => {
  it('shows every note of a short year, and every mood of a long one', () => {
    expect(tally(notes('a', 3), ['a', 'b'])).toEqual([
      { color: 'a', count: 3, shapes: 3 },
      { color: 'b', count: 0, shapes: 0 },
    ]);
    const long = tally([...notes('a', 300), ...notes('b', 1)], ['a', 'b']);
    expect(long[0].shapes).toBeLessThanOrEqual(42);
    expect(long[1].shapes).toBe(1);
  });

  it('stays shut until the seal is broken, then empties', () => {
    expect(yearView(stage, 3, null)).toMatchObject({ lid: 0, tip: undefined });
    expect(poured(80, 0)).toBe(0);
    expect(poured(80, YEAR_BEATS.empty)).toBe(80);
    const after = yearView(stage, 20, 20);
    expect(after.lid).toBe(2);
    expect(after.layout.bottom).toBeLessThan(0);
  });
});
