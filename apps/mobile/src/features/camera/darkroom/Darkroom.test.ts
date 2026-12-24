import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { framebufferPicture } from '../../../services/framebufferPicture';
import { Darkroom, SAMPLE } from './Darkroom';
import { FILMS } from './films';

jest.mock('expo-gl', () => ({ GLView: { takeSnapshotAsync: jest.fn() } }));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: { JPEG: 'jpeg' } }));

type Area = [x: number, y: number, width: number, height: number];
const SCREEN = 0;

/**
 * Behaves like expo-gl on a phone: commands wait in a queue until a frame ends or they are
 * flushed, new objects exist only once their command has run, and a snapshot of a framebuffer
 * that does not exist yet is taken of the screen.
 */
function phoneGL(screen: number) {
  let waiting: (() => void)[] = [];
  let ids = 0;
  let bound = SCREEN;
  let viewport: Area = [0, 0, screen, screen];
  let scissor: Area | null = null;
  const exists = new Set<number>();
  const sizes = new Map<number, [number, number]>();
  const targets = new Map<number, number>();
  const drawn = new Map<number, { viewport: Area; scissor: Area | null }[]>();
  let texture = 0;

  const run = () => {
    const commands = waiting;
    waiting = [];
    commands.forEach((command) => command());
  };
  const later = (command: () => void) => void waiting.push(command);
  const create = () => {
    const id = ++ids;
    later(() => exists.add(id));
    return { id };
  };
  const known: Record<string, unknown> = {
    drawingBufferWidth: screen,
    drawingBufferHeight: screen,
    createFramebuffer: create,
    createTexture: create,
    bindTexture: (_: number, object: { id: number } | null) => later(() => (texture = object?.id ?? 0)),
    texImage2D: (...args: unknown[]) =>
      later(() => args.length === 9 && sizes.set(texture, [args[3] as number, args[4] as number])),
    bindFramebuffer: (_: number, object: { id: number } | null) => later(() => (bound = object?.id ?? SCREEN)),
    framebufferTexture2D: (...args: unknown[]) =>
      later(() => targets.set(bound, (args[3] as { id: number }).id)),
    viewport: (...area: Area) => later(() => (viewport = area)),
    scissor: (...area: Area) => later(() => (scissor = area)),
    enable: () => {},
    disable: () => later(() => (scissor = null)),
    drawArrays: () => later(() => drawn.set(bound, [...(drawn.get(bound) ?? []), { viewport, scissor }])),
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getAttribLocation: () => 0,
    getUniformLocation: () => ({}),
    flushEXP: run,
    endFrameEXP: run,
  };
  const gl = new Proxy(known, {
    get: (target, name) => target[name as string] ?? (/^[A-Z0-9_]+$/.test(String(name)) ? String(name) : () => ({})),
  }) as unknown as ExpoWebGLRenderingContext;

  jest.mocked(GLView.takeSnapshotAsync).mockImplementation(async (_, options) => {
    const { id } = options!.framebuffer as unknown as { id: number };
    const from = exists.has(id) ? id : SCREEN;
    snapshots.push({ from, rect: options!.rect!, size: sizes.get(targets.get(from)!), drawn: drawn.get(from) ?? [] });
    return { uri: 'file:///cache/GLView/a.jpeg', localUri: 'file:///cache/GLView/a.jpeg', width: 0, height: 0 };
  });
  const snapshots: {
    from: number;
    rect: { x: number; y: number; width: number; height: number };
    size?: [number, number];
    drawn: { viewport: Area; scissor: Area | null }[];
  }[] = [];
  return { gl, snapshots };
}

const photo = (width: number, height: number) => ({ uri: 'file:///cache/photo.jpg', width, height });
const source = {} as TexImageSource;

// Pixels across the print on screen: phones of 1, 2, 2.625, 3.125 and 4 pixels to a point.
describe.each([296, 592, 777, 913, 1184])('on a print %i pixels wide', (screen) => {
  it.each([
    ['a square from the camera', 1440, 1440],
    ['a small square', 480, 480],
    ['a tall photo', 1152, 1440],
    ['a wide photo', 1440, 1152],
  ])('fills the kept file with %s', async (_, width, height) => {
    const { gl, snapshots } = phoneGL(screen);
    const darkroom = new Darkroom(gl, source, photo(width, height));
    darkroom.show({ film: 4, next: 4, reveal: 0, develop: 1 });
    for (const film of FILMS.keys()) await darkroom.print(film);

    expect(snapshots).toHaveLength(FILMS.length);
    for (const { from, rect, size, drawn } of snapshots) {
      expect(from).not.toBe(SCREEN);
      expect(size).toEqual([width, height]);
      expect(rect).toEqual({ x: 0, y: 0, width, height });
      expect(drawn).toEqual([{ viewport: [0, 0, width, height], scissor: null }]);
    }
  });

  it('draws a sample of every film before taking their picture', async () => {
    const { gl, snapshots } = phoneGL(screen);
    await new Darkroom(gl, source, photo(1440, 1152)).samples();
    expect(snapshots[0].from).not.toBe(SCREEN);
    expect(snapshots[0].drawn.map(({ scissor }) => scissor)).toEqual(
      FILMS.map((_, film) => [film * SAMPLE, 0, SAMPLE, SAMPLE]),
    );
  });
});

it('finishes drawing before any framebuffer is saved', async () => {
  const { gl, snapshots } = phoneGL(100);
  const framebuffer = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  await framebufferPicture(gl, framebuffer, { width: 50, height: 50, format: 'png' });
  expect(snapshots[0].from).not.toBe(SCREEN);
  expect(snapshots[0].drawn).toHaveLength(1);
});
