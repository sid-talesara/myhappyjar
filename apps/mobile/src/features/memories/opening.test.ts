import { JarOpening, type OpeningEvent } from './opening';

const stage = { width: 390, height: 844, home: { centerX: 195, bottom: 620, height: 400 } };

function begin(how?: { alone?: boolean; still?: boolean }) {
  const events: OpeningEvent[] = [];
  const show = new JarOpening(stage, (event) => events.push(event), how);
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) show.advance(1 / 60);
  };
  return { show, events, wait };
}

describe('opening a note', () => {
  it('begins as Home left it, and waits for an answer', () => {
    const { show, events, wait } = begin();
    expect(show.view().layout).toEqual(stage.home);
    wait(20);
    expect(show.step).toBe('asking');
    expect(show.view().tip).toBe(0);
    expect(events).toEqual([]);
  });

  it('pours once, and stands the jar up again', () => {
    const { show, events, wait } = begin();
    show.tip();
    expect(show.view().tip).toBe(0);
    wait(1.5);
    expect(show.view().tip).toBeGreaterThan(0.9);
    wait(2);
    expect(show.view().tip).toBe(0);
    expect(events).toEqual(['poured', 'settled']);
    expect(show.step).toBe('choosing');
  });

  it('springs back when it is let go too early, and opens when pulled far enough', () => {
    const { show, events, wait } = begin({ alone: true });
    show.take();
    wait(1);
    show.grab();
    show.drag(0, 40);
    show.release(0, 0);
    wait(1);
    expect(Math.min(...show.moment()!.fold)).toBeGreaterThan(0.9);
    expect(events).toEqual(['grabbed']);

    show.grab();
    show.drag(-90, -90);
    show.release(0, 0);
    wait(3);
    expect(show.step).toBe('reading');
    expect(show.moment()).toMatchObject({ fold: [0, 0, 0], rise: 0, composerShape: 1, lit: 0 });
    expect(events.filter((event) => event === 'crease-opened')).toHaveLength(3);
    expect(events.slice(-2)).toEqual(['unfolded', 'flat']);
  });

  it('opens with a tap, and goes back for another', () => {
    const { show, events, wait } = begin();
    show.tip();
    wait(4);
    show.take();
    wait(1);
    show.tap();
    wait(2);
    expect(events).toContain('flat');
    show.chooseAgain();
    wait(1);
    expect(show.moment()).toBeNull();
    show.take();
    wait(1);
    expect(Math.min(...show.moment()!.fold)).toBeGreaterThan(0.9);
  });

  it('does not move anything by itself when motion is reduced', () => {
    const { show, events } = begin({ still: true });
    show.tip();
    expect(show.step).toBe('choosing');
    show.take();
    expect(show.step).toBe('reading');
    expect(events).toEqual(['unfolded', 'flat']);
  });
});
