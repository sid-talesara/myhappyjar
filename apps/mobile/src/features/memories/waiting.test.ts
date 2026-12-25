import { waitingFor } from './waiting';

const jar = { year: 2026, count: 30, used: 0, cap: 6, readyOn: '2026-12-01', todayKey: '2026-12-24' };

describe('an open jar with nothing to give', () => {
  it('says how many more it needs in the first days', () => {
    expect(waitingFor({ ...jar, count: 0, cap: 0, readyOn: null })!.line).toBe('Nothing in here yet.');
    expect(waitingFor({ ...jar, count: 3, cap: 0 })!.detail).toContain('three so far. With two more');
  });

  it('names the day the first note is ready', () => {
    expect(waitingFor({ ...jar, count: 5, cap: 1, readyOn: '2026-12-26' })!.detail).toContain('ready on Saturday');
    expect(waitingFor({ ...jar, count: 6, cap: 1, readyOn: '2026-12-25' })!.detail).toContain('ready tomorrow');
  });

  it('says when it opens once it has given what it can', () => {
    expect(waitingFor({ ...jar, used: 6 })!.detail).toContain('January 1, 2027');
  });

  it('has nothing to explain otherwise', () => {
    expect(waitingFor(jar)).toBeNull();
  });
});
