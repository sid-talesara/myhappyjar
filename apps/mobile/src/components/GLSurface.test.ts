import type { GLViewProps } from 'expo-gl';
import { GLSurface } from './GLSurface';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
// As in expo-gl: the context is looked up and used without checking that it is there.
jest.mock('expo-gl', () => {
  function GLView(this: Record<string, unknown>, props: GLViewProps) {
    this._onSurfaceCreate = (event: { nativeEvent: { exglCtxId: number } }) => {
      const gl = (global as unknown as { __EXGLContexts: never[] }).__EXGLContexts[event.nativeEvent.exglCtxId];
      Object.defineProperty(gl, '__expoSetLogging', { value: jest.fn(), configurable: true });
      props.onContextCreate(gl);
    };
  }
  return { GLView };
});

it('ignores a surface that was gone before the news of it arrived', () => {
  const onContextCreate = jest.fn();
  const surface = new GLSurface({ onContextCreate } as unknown as GLViewProps);
  const gl = {};
  Object.assign(global, { __EXGLContexts: { 2: gl } });
  expect(() => surface._onSurfaceCreate({ nativeEvent: { exglCtxId: 1 } })).not.toThrow();
  expect(onContextCreate).not.toHaveBeenCalled();
  surface._onSurfaceCreate({ nativeEvent: { exglCtxId: 2 } });
  expect(onContextCreate).toHaveBeenCalledWith(gl);
});
