import { JarPerformance, type PerformanceEvent } from './performance';

const stage = {
  width: 390,
  height: 844,
  home: { centerX: 195, bottom: 620, height: 400 },
  folding: { centerX: 160, bottom: 780, height: 370 },
};

function begin() {
  const events: PerformanceEvent[] = [];
  const show = new JarPerformance(stage, false, (event) => events.push(event));
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) show.advance(1 / 60);
  };
  return { show, events, wait };
}

describe('the introduction', () => {
  it('finds the tag once when the jar is turned', () => {
    const { show, events, wait } = begin();
    show.go('turn');
    wait(1);
    expect(events).toEqual([]);
    show.grab();
    for (let dx = 0; dx <= 200; dx += 5) {
      show.drag(dx, 0);
      show.advance(1 / 60);
    }
    show.release(0, 0);
    wait(2);
    expect(events).toEqual(['tag-found']);
  });

  it('rocks again to show the way when the jar is left alone before the tag is found', () => {
    const { show, events, wait } = begin();
    show.go('turn');
    show.grab();
    show.drag(10, 0);
    show.release(0, 0);
    wait(3);
    const still = show.view().spin;
    wait(0.5);
    expect(show.view().spin).toBe(still);
    wait(1.5);
    expect(show.view().spin).not.toBe(still);
    expect(events).toEqual([]);
  });

  it('springs back when a fold is let go too early, and finishes one that went far enough', () => {
    const { show, events, wait } = begin();
    show.go('fold');
    wait(1);
    show.grab();
    show.drag(0, 30);
    show.release(0, 0);
    wait(1);
    expect(show.moment().fold[0]).toBeLessThan(0.1);
    expect(events).toEqual(['fold-started']);

    show.grab();
    show.drag(0, 110);
    show.release(0, 0);
    wait(1);
    expect(show.moment().fold[0]).toBe(1);
    expect(events).toEqual(['fold-started', 'fold-started', 'crease-pressed']);
  });

  it('can be done with taps alone, from the first fold to the closed lid', () => {
    const { show, events, wait } = begin();
    show.go('fold');
    wait(1);
    for (let fold = 0; fold < 3; fold++) {
      show.tap();
      wait(1);
    }
    expect(events.filter((event) => event === 'crease-pressed')).toHaveLength(3);
    expect(events).toContain('folded');
    show.go('lid');
    show.tap();
    wait(1.5);
    show.go('drop');
    show.tap();
    wait(2);
    show.go('keep');
    wait(2);
    expect(events.slice(-5)).toEqual(['lid-moved', 'lid-off', 'let-go', 'landed', 'closed']);
  });
});
