import React, { useCallback, useEffect, useRef } from 'react';
import { PixelRatio, Platform, StyleSheet, type LayoutChangeEvent } from 'react-native';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { colors } from '@myhappyjar/ui';
import type { Note } from '@myhappyjar/core';
import { GLSurface } from '../../../components/GLSurface';
import { JarScene, parseColor, type NoteLook, type SceneView } from '../scene/JarScene';
import { say } from '../../../Diag';
import { shapeIndex } from '../scene/shapes';

export type JarNote = Pick<Note, 'id' | 'color'>;

export const noteLooks = (notes: JarNote[]): NoteLook[] =>
  notes.map(({ color }) => ({ color: parseColor(colors.noteColors[color]), shape: shapeIndex(color) }));

/** A scene bound to its canvas. */
export interface JarPainter {
  scene: JarScene;
  paint(view: SceneView): void;
}

interface JarCanvasProps {
  onReady: (painter: JarPainter) => void;
  /** Called when this phone cannot run the scene, so a still picture can stand in. */
  onUnavailable: () => void;
}

export function JarCanvas({ onReady, onUnavailable }: JarCanvasProps) {
  const callbacks = useRef({ onReady, onUnavailable });
  callbacks.current = { onReady, onUnavailable };

  // On phones the context keeps reporting the size it was made with, so a canvas that is resized later
  // would draw the jar at the old size, into a corner of the new one.
  const pixels = useRef<{ width: number; height: number } | null>(null);
  const again = useRef<() => void>(() => {});
  const frame = useRef(0);
  const resized = useCallback(({ nativeEvent }: LayoutChangeEvent) => {
    if (Platform.OS === 'web') return;
    const width = PixelRatio.getPixelSizeForLayoutSize(nativeEvent.layout.width);
    const height = PixelRatio.getPixelSizeForLayoutSize(nativeEvent.layout.height);
    const before = pixels.current;
    pixels.current = { width, height };
    if (!before || (before.width === width && before.height === height)) return;
    // The buffers take their new size as frames are shown, so the still picture is shown a few times.
    let left = 3;
    const repeat = () => {
      again.current();
      frame.current = --left > 0 ? requestAnimationFrame(repeat) : 0;
    };
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(repeat);
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const start = useCallback((gl: ExpoWebGLRenderingContext) => {
    say(`ctx ${gl.contextId} ${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`);
    let first = 0;
    try {
      const scene = new JarScene(gl);
      const paint = (view: SceneView) => {
        const size = pixels.current ?? { width: gl.drawingBufferWidth, height: gl.drawingBufferHeight };
        scene.render(view, size.width, size.height);
        if (first++ < 2) say(`ctx ${gl.contextId} frame err ${gl.getError()} ${size.width}x${size.height}`);
        gl.endFrameEXP();
        again.current = () => paint(view);
      };
      callbacks.current.onReady({ scene, paint });
    } catch (error) {
      say(`ctx ${gl.contextId} THREW ${String(error).slice(0, 300)} lost ${gl.isContextLost()}`);
      // The screen was left while the scene was being made. Coming back starts a new one.
      if (gl.isContextLost() !== false) return;
      console.warn('The 3D jar is unavailable', error);
      callbacks.current.onUnavailable();
    }
  }, []);

  return (
    <GLSurface
      style={StyleSheet.absoluteFill}
      msaaSamples={4}
      onContextCreate={start}
      onLayout={resized}
      pointerEvents="none"
    />
  );
}
