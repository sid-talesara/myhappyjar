import { cameraLayout, printSize } from './layout';

it.each([
  ['a small phone', 360, 640, 24, 12],
  ['a common Android phone', 412, 892, 32, 24],
  ['an iPhone', 390, 844, 47, 34],
  ['an iPhone SE', 375, 667, 20, 12],
])('fits the camera and any print on %s', (_, width, height, top, bottom) => {
  const { camera, print, middle } = cameraLayout({ width, height, top, bottom });
  expect(camera.x).toBeGreaterThan(0);
  expect(camera.y + camera.height).toBeLessThan(height - 60);
  for (const ratio of [0.8, 1, 1.25]) {
    const size = printSize(print, ratio);
    expect(size.width).toBeLessThan(width);
    expect(size.photo.width / size.photo.height).toBeCloseTo(ratio);
    // Clear of the close button above and the film's name below.
    expect(middle - size.height / 2).toBeGreaterThanOrEqual(top + 40);
    expect(middle + size.height / 2).toBeLessThanOrEqual(height - bottom - 220);
  }
});
