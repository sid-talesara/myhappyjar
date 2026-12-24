import { Platform } from 'react-native';
import { GLView, type GLViewProps } from 'expo-gl';

interface SurfaceCreated {
  nativeEvent: { exglCtxId: number };
}

/**
 * expo-gl's view, made safe to leave. It takes for granted that a surface still exists when the news of
 * it arrives, and closes the app when the screen was left in between. Coming back makes a new surface,
 * so the news about the old one can be ignored.
 */
export class GLSurface extends GLView {
  constructor(props: GLViewProps) {
    super(props);
    if (Platform.OS === 'web') return;
    const create = this._onSurfaceCreate;
    this._onSurfaceCreate = (event: SurfaceCreated) => {
      const contexts = (globalThis as { __EXGLContexts?: Record<string, unknown> }).__EXGLContexts;
      if (contexts?.[String(event.nativeEvent.exglCtxId)]) create(event);
    };
  }
}
