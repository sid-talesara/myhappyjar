import { Circle, steadyCircle } from './circle';

const middle = { x: 200, y: 500 };

describe('the circle around the jar', () => {
  it('is drawn once the finger has gone all the way round, in either direction', () => {
    for (const points of [steadyCircle(middle, 150, 200), steadyCircle(middle, 150, 200).reverse()]) {
      const circle = new Circle(middle);
      circle.start(points[0]);
      const round = points.slice(1).findIndex((point) => circle.add(point));
      expect(round).toBeGreaterThan(50);
    }
  });

  it('is not drawn by scribbling back and forth', () => {
    const circle = new Circle(middle);
    circle.start({ x: 60, y: 400 });
    let round = false;
    for (let i = 0; i < 40; i++) round ||= circle.add({ x: i % 2 ? 60 : 340, y: 400 });
    expect(round).toBe(false);
    expect(circle.nearlyRound).toBe(false);
  });
});
