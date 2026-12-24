/**
 * Browsers have all of WebGL 2. expo-gl, which draws on phones, does not: some methods throw as soon as
 * they are called. This reads which ones from expo-gl itself, and draws the jar without them.
 */
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { GLView } from 'expo-gl';
import { JarScene } from './JarScene';
import { drawPortrait } from './portrait';

jest.mock('expo-gl', () => ({
  GLView: { createContextAsync: jest.fn(), destroyContextAsync: jest.fn(), takeSnapshotAsync: jest.fn() },
}));

const folder = join(dirname(require.resolve('expo-gl/package.json')), 'common');
const source = readFileSync(join(folder, 'EXWebGLMethods.cpp'), 'utf8');
const missing = new Set([...source.matchAll(/UNIMPL_NATIVE_METHOD\((\w+)\)/g)].map(([, name]) => name));
const refused = source.slice(source.indexOf('// Unimplemented...'), source.indexOf("getParameter() doesn't support"));
const unreadable = new Set([...refused.matchAll(/case GL_(\w+):/g)].map(([, name]) => name));
// The same number as DRAW_FRAMEBUFFER_BINDING.
unreadable.add('FRAMEBUFFER_BINDING');

function phoneGL() {
  const known: Record<string, unknown> = {
    drawingBufferWidth: 1080,
    drawingBufferHeight: 2340,
    contextId: 1,
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getAttribLocation: () => 0,
    getParameter: (name: string) => {
      if (unreadable.has(name)) throw new Error(`getParameter() doesn't support ${name}`);
      return 4096;
    },
    blitFramebuffer: jest.fn(),
    flushEXP: jest.fn(),
  };
  return new Proxy(known, {
    get(target, name: string) {
      // Not a promise.
      if (name === 'then') return undefined;
      if (missing.has(name)) {
        return () => {
          throw new Error(`${name}() isn't implemented`);
        };
      }
      return target[name] ?? (/^[A-Z0-9_]+$/.test(name) ? name : () => ({}));
    },
  }) as unknown as WebGL2RenderingContext;
}

const look = { color: [1, 1, 1] as [number, number, number], shape: 0 };

it('knows what expo-gl leaves out', () => {
  expect(missing).toContain('renderbufferStorageMultisample');
  expect(unreadable).toContain('RENDERBUFFER_BINDING');
});

it('draws the jar, and a note going into it, on a phone', () => {
  const scene = new JarScene(phoneGL());
  scene.setYear(2026);
  scene.setName({} as TexImageSource);
  scene.setKeepsakes(['first', 'year']);
  scene.setNotes([look, look], [1]);
  scene.setWriting({} as TexImageSource);
  scene.startRitual({ index: 1, look, from: { x: 20, y: 200, width: 320, height: 176 } });
  const layout = { centerX: 180, bottom: 600, height: 300 };
  for (let time = 0; time < 9; time += 0.25) {
    scene.setRitualTime(time);
    scene.render({ width: 360, height: 780, layout, spin: 0, tilt: 0 }, 1080, 2340);
  }
});

it('draws the picture of a jar that is shared', async () => {
  const gl = phoneGL();
  jest.mocked(GLView.createContextAsync).mockResolvedValue(gl as never);
  jest.mocked(GLView.takeSnapshotAsync).mockResolvedValue({ localUri: 'file:///cache/jar.png' } as never);
  const request = { looks: [look], year: 2026, name: null, keepsakes: [], width: 300, height: 290, scale: 3 };
  await expect(drawPortrait(request)).resolves.toBe('file:///cache/jar.png');
  // Android closes the app when it meets an option without a value.
  expect(Object.values(jest.mocked(GLView.takeSnapshotAsync).mock.calls[0][1]!)).not.toContain(undefined);
  expect(jest.mocked(gl.blitFramebuffer).mock.calls[0].slice(0, 8)).toEqual([0, 0, 1800, 1740, 0, 0, 900, 870]);
});
