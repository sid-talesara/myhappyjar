import { arrived, flightTo, onArrival, SPLASH } from './arrival';

const window = { width: 390, height: 844 };

it('grows the jar of the splash screen until it covers the one on Home', () => {
  const jar = { centerX: 195, bottom: 620, height: 400 };
  const { scaleY: scale, x, y } = flightTo(jar, window);
  const middle = window.height / 2 + y + (SPLASH.jar.middle - 0.5) * SPLASH.size * scale;
  expect(SPLASH.size * SPLASH.jar.height * scale).toBeCloseTo(jar.height);
  expect(middle).toBeCloseTo(jar.bottom - jar.height / 2);
  expect(x).toBe(0);
});

it('arrives once, whoever is ready first', () => {
  const seen = jest.fn();
  onArrival(seen);
  expect(seen).not.toHaveBeenCalled();
  arrived();
  arrived({ centerX: 1, bottom: 1, height: 1 });
  expect(seen).toHaveBeenCalledTimes(1);
  expect(seen).toHaveBeenCalledWith({ jar: null });
  const late = jest.fn();
  onArrival(late);
  expect(late).toHaveBeenCalledWith({ jar: null });
});
