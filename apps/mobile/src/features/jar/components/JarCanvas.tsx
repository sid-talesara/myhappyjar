import React, { useCallback, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { colors } from '@myhappyjar/ui';
import type { Note } from '@myhappyjar/core';
import { JarScene, parseColor, type NoteLook, type SceneView } from '../scene/JarScene';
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

  const start = useCallback((gl: ExpoWebGLRenderingContext) => {
    try {
      const scene = new JarScene(gl);
      callbacks.current.onReady({
        scene,
        paint(view) {
          scene.render(view, gl.drawingBufferWidth, gl.drawingBufferHeight);
          gl.endFrameEXP();
        },
      });
    } catch (error) {
      console.warn('The 3D jar is unavailable', error);
      callbacks.current.onUnavailable();
    }
  }, []);

  return <GLView style={StyleSheet.absoluteFill} msaaSamples={4} onContextCreate={start} pointerEvents="none" />;
}
