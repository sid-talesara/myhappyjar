import { FILMS, PLAIN, filmAt } from './films';
import { printCrop } from './trim';

jest.mock('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: { JPEG: 'jpeg' } }));

describe('films', () => {
  it('go round in both directions', () => {
    expect(filmAt(FILMS.length)).toBe(0);
    expect(filmAt(-1)).toBe(FILMS.length - 1);
  });

  it('start with one that changes nothing', () => {
    expect(FILMS[PLAIN]).toMatchObject({ saturation: 1, contrast: 1, vignette: 0, grain: 0 });
  });
});

describe('printCrop', () => {
  it('cuts the middle square out of a tall photo', () => {
    expect(printCrop(3000, 4000, 1, 1)).toEqual({ originX: 0, originY: 500, width: 3000, height: 3000 });
  });

  it('cuts the middle square out of a wide photo', () => {
    expect(printCrop(4000, 3000, 1, 1)).toEqual({ originX: 500, originY: 0, width: 3000, height: 3000 });
  });

  it('leaves a photo alone when its shape is allowed', () => {
    expect(printCrop(1000, 1100, 0.8, 1.25)).toEqual({ originX: 0, originY: 0, width: 1000, height: 1100 });
  });

  it('never reaches outside the photo', () => {
    for (const [width, height] of [
      [1081, 1923],
      [4032, 3024],
      [2999, 1001],
      [7, 9],
    ]) {
      const crop = printCrop(width, height, 0.8, 1.25);
      expect(crop.originX + crop.width).toBeLessThanOrEqual(width);
      expect(crop.originY + crop.height).toBeLessThanOrEqual(height);
    }
  });
});
