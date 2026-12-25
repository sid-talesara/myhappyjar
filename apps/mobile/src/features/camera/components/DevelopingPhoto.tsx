import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { GLSurface } from '../../../components/GLSurface';
import { easeOut, clamp01 } from '../../jar/scene/math';
import { BLANK, Darkroom, loadPicture, type PrintView } from '../darkroom/Darkroom';
import { FILMS, filmAt } from '../darkroom/films';
import type { Picture } from '../darkroom/trim';

const DEVELOPING_MS = 5200;
const SLIDE_MS = 260;
/** Past this much of the print, or this fast in points per second, a swipe goes through. */
const ENOUGH = 0.3;
const FLICK = 500;

export interface DevelopingHandle {
  /** The finished photo as a new temporary file. */
  print(film: number): Promise<string>;
}

interface DevelopingPhotoProps {
  picture: Picture;
  width: number;
  height: number;
  film: number;
  reducedMotion: boolean;
  onFilm: (film: number) => void;
  onSamples: (uri: string) => void;
  /** Called when this phone cannot develop, so the photo can be shown as it is. */
  onUnavailable: () => void;
}

/** The photo coming up on its print. Swipe across it to lay another film over it. */
export const DevelopingPhoto = forwardRef<DevelopingHandle, DevelopingPhotoProps>(function DevelopingPhoto(
  { picture, width, height, film, reducedMotion, onFilm, onSamples, onUnavailable },
  ref,
) {
  const darkroom = useRef<Darkroom | null>(null);
  const view = useRef<PrintView>({ film, next: film, reveal: 0, develop: reducedMotion ? 1 : 0 });
  const slide = useRef<{ from: number; to: number; started: number } | null>(null);
  const began = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const callbacks = useRef({ onFilm, onSamples, onUnavailable });
  callbacks.current = { onFilm, onSamples, onUnavailable };

  // Draws only while something changes.
  const draw = useCallback(() => {
    if (frame.current !== null) return;
    const step = (now: number) => {
      frame.current = null;
      if (!darkroom.current) return;
      const showing = view.current;
      if (showing.develop < 1) {
        began.current ??= now;
        showing.develop = clamp01((now - began.current) / DEVELOPING_MS);
      }
      const moving = slide.current;
      if (moving) {
        const t = clamp01((now - moving.started) / SLIDE_MS);
        showing.reveal = moving.from + (moving.to - moving.from) * easeOut(t);
        if (t === 1) {
          slide.current = null;
          if (moving.to !== 0) showing.film = showing.next;
          showing.reveal = 0;
        }
      }
      darkroom.current.show(showing);
      if (showing.develop < 1 || slide.current) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  const slideTo = useCallback(
    (to: number) => {
      slide.current = { from: view.current.reveal, to, started: performance.now() };
      draw();
    },
    [draw],
  );

  // A film chosen below the print, or by a swipe that has just ended.
  useEffect(() => {
    const showing = view.current;
    if (film === showing.film && !slide.current) return;
    if (slide.current && film === showing.next && slide.current.to !== 0) return;
    if (slide.current && slide.current.to !== 0) showing.film = showing.next;
    showing.next = film;
    showing.reveal = 0;
    if (reducedMotion) {
      slide.current = null;
      showing.film = film;
      draw();
    } else slideTo(film > showing.film ? 1 : -1);
  }, [film, draw, slideTo, reducedMotion]);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      darkroom.current = null;
    },
    [],
  );

  useImperativeHandle(ref, () => ({
    print(chosen) {
      if (!darkroom.current) throw new Error('The print is not ready');
      return darkroom.current.print(chosen);
    },
  }));

  const start = useCallback(
    async (gl: ExpoWebGLRenderingContext) => {
      try {
        darkroom.current = new Darkroom(gl, await loadPicture(picture), picture);
        draw();
        callbacks.current.onSamples(await darkroom.current.samples());
      } catch (error) {
        console.warn('The print cannot be developed', error);
        callbacks.current.onUnavailable();
      }
    },
    [picture, draw],
  );

  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .activeOffsetX([-10, 10])
        .onUpdate(({ translationX }) => {
          if (slide.current) return;
          const showing = view.current;
          showing.reveal = Math.max(-1, Math.min(1, -translationX / width));
          showing.next = filmAt(showing.film + (translationX < 0 ? 1 : -1));
          draw();
        })
        .onEnd(({ velocityX }) => {
          if (slide.current) return;
          const { reveal, next } = view.current;
          const way = Math.sign(reveal);
          const through = Math.abs(reveal) > ENOUGH || -velocityX * way > FLICK;
          slideTo(through ? way : 0);
          if (through) callbacks.current.onFilm(next);
        }),
    [draw, slideTo, width],
  );

  const change = (by: number) => onFilm(filmAt(film + by));
  return (
    <GestureDetector gesture={swipe}>
      <View
        style={[styles.photo, { width, height }]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Your photo"
        accessibilityValue={{ text: `${FILMS[film].name} film` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => change(nativeEvent.actionName === 'increment' ? 1 : -1)}
        testID="developing-photo"
      >
        <GLSurface style={StyleSheet.absoluteFill} msaaSamples={0} onContextCreate={start} pointerEvents="none" />
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  photo: { backgroundColor: BLANK, overflow: 'hidden' },
});
