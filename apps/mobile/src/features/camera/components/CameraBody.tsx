import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { Sketch, boxPoints, colors, penStroke, washShape, type DrawingName } from '@myhappyjar/ui';
import { CHALK } from '../../../theme/lamp';
import { CHIN, HEAD } from '../layout';

const STRAP = 420;
const SHUTTER = 76;

/** How far the top of the camera is set in from its sides. */
const SHOULDER = 40;

const move = (points: number[], x: number, y: number) => points.map((n, i) => n + (i % 2 ? y : x));

/** Going round from the top left: a narrow top, sloping shoulders, straight sides and a wider foot. */
function silhouette(w: number, h: number, seam: number): number[] {
  const s = SHOULDER;
  return [
    ...[s + 14, 3, w * 0.35, 2, w * 0.66, 3.5, w - s - 14, 2.5, w - s - 3, 6, w - s + 3, 18],
    ...[w - s + 8, HEAD - 26, w - s + 15, HEAD - 17, w - 14, HEAD - 11, w - 7, HEAD + 2],
    ...[w - 7.5, HEAD + (seam - HEAD) * 0.3, w - 5.5, HEAD + (seam - HEAD) * 0.7, w - 6.5, seam - 4, w - 6.5, seam - 4],
    ...[w - 2, seam + 7, w - 3, h - 44, w - 9, h - 16, w - 34, h - 4],
    ...[w * 0.7, h - 3, w * 0.32, h - 4.5, 34, h - 3.5, 9, h - 15, 3, h - 44, 2.5, seam + 7],
    ...[7, seam - 4, 7, seam - 4, 6, HEAD + (seam - HEAD) * 0.7, 7.5, HEAD + (seam - HEAD) * 0.3, 7, HEAD + 2],
    ...[14, HEAD - 11, s - 15, HEAD - 17, s - 8, HEAD - 26, s - 3, 18, s + 3, 6.5, s + 15, 2.5],
  ];
}

interface CameraBodyProps {
  width: number;
  height: number;
  rim: number;
  view: number;
  flash: boolean;
  /** Front cameras have no flash. */
  hasFlash: boolean;
  canShoot: boolean;
  onFlash: () => void;
  onTurn: () => void;
  onLibrary: () => void;
  onShoot: () => void;
}

/** The camera, drawn around a hole for the live picture. It hangs by its strap from above the screen. */
export function CameraBody(props: CameraBodyProps) {
  const { width, height, rim, view, flash, hasFlash, canShoot, onFlash, onTurn, onLibrary, onShoot } = props;
  const paths = useMemo(() => {
    const seam = HEAD + view + 14;
    const body = silhouette(width, height, seam);
    const hole = move(boxPoints(view, view, 16, 1.5, 7), rim, HEAD);
    const chin = height - 34;
    const slot = move(boxPoints(width - rim * 2.6, 13, 6, 1, 3), rim * 1.3, chin - 2);
    const lens = move(boxPoints(26, 26, 13, 1, 5), width - SHOULDER - 42, 15);
    const pen = (points: number[], w: number, seed: number) => penStroke(points, { width: w, seed, closed: true });
    const strap = (x: number, lean: number, seed: number) =>
      penStroke([x, 14, x + lean * 0.16, -STRAP * 0.2, x + lean * 0.5, -STRAP * 0.55, x + lean, -STRAP], { width: 7, seed });
    return {
      straps: [strap(SHOULDER + 16, width * 0.24, 3), strap(width - SHOULDER - 16, -width * 0.24, 8)],
      // Even-odd filling leaves the window open.
      shell: washShape(body, 5) + washShape(hole, 5),
      outline: pen(body, 2.4, 6),
      window: pen(hole, 3, 9),
      inner: pen(move(boxPoints(view + 12, view + 12, 20, 1.5, 11), rim - 6, HEAD - 6), 1.1, 12),
      seam: penStroke([7, seam - 1, width * 0.5, seam - 2, width - 6, seam], {
        width: 1.3,
        seed: 14,
      }),
      band: washShape(
        [
          ...[7, seam, 7, seam, width * 0.5, seam - 2, width - 6, seam, width - 6, seam],
          ...[width - 3, seam + 8, width - 4, height - 44, width - 10, height - 16, width - 34, height - 5],
          ...[width * 0.5, height - 5, 34, height - 5, 10, height - 16, 4, height - 44, 4, seam + 8, 7, seam],
        ],
        5,
      ),
      slot: washShape(slot, 3),
      slotLine: pen(slot, 1.6, 15),
      lens: washShape(lens, 3),
      lensLine: pen(lens, 1.8, 16),
      glint: penStroke(move([7, 12, 9, 8, 13, 6.5], width - SHOULDER - 42, 15), { width: 1.6, seed: 17 }),
    };
  }, [width, height, rim, view]);

  return (
    <View style={{ width, height }} pointerEvents="box-none">
      <Svg
        width={width}
        height={height + STRAP}
        viewBox={`0 ${-STRAP} ${width} ${height + STRAP}`}
        style={styles.drawing}
        pointerEvents="none"
      >
        {paths.straps.map((strap) => (
          <Path key={strap} d={strap} fill="#B98A5E" />
        ))}
        <Path d={paths.shell} fill={colors.paper} fillRule="evenodd" />
        <Path d={paths.band} fill={colors.noteColors.ecru} />
        <Path d={paths.seam} fill={colors.ink} />
        <Path d={paths.inner} fill="#2C231A66" />
        <Path d={paths.window} fill={colors.ink} />
        <Path d={paths.outline} fill={colors.ink} />
        <G>
          <Path d={paths.slot} fill={colors.ink} />
          <Path d={paths.slotLine} fill={colors.ink} />
          <Path d={paths.lens} fill={colors.accentCool} />
          <Path d={paths.lensLine} fill={colors.ink} />
          <Path d={paths.glint} fill={colors.bg} />
        </G>
      </Svg>

      {hasFlash && <FlashLamp on={flash} onPress={onFlash} left={SHOULDER + 14} />}

      <View style={[styles.controls, { top: HEAD + view + 16 }]} pointerEvents="box-none">
        <Knob drawing="photo" label="Choose a photo you have" onPress={onLibrary} />
        <Shutter disabled={!canShoot} onPress={onShoot} />
        <Knob drawing="turnAround" label="Turn the camera around" onPress={onTurn} />
      </View>
    </View>
  );
}

function FlashLamp({ on, onPress, left }: { on: boolean; onPress: () => void; left: number }) {
  const lamp = useMemo(() => {
    const points = boxPoints(62, 34, 9, 1.5, 6);
    return { fill: washShape(points, 3), line: penStroke(points, { width: 1.8, seed: 5, closed: true }) };
  }, []);
  return (
    <Pressable
      onPress={onPress}
      style={[styles.flash, { left }]}
      accessibilityRole="switch"
      accessibilityLabel="Flash"
      accessibilityState={{ checked: on }}
    >
      <Svg width={62} height={34} style={StyleSheet.absoluteFill}>
        <Path d={lamp.fill} fill={on ? '#F7DD7A' : '#CFC4AE'} />
        <Path d={lamp.line} fill={colors.ink} />
      </Svg>
      <View style={!on && styles.off}>
        <Sketch name="bolt" size={22} wash={on ? CHALK : undefined} />
      </View>
    </Pressable>
  );
}

function Knob({ drawing, label, onPress }: { drawing: DrawingName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.knob, pressed && styles.off]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Sketch name={drawing} size={30} />
    </Pressable>
  );
}

function Shutter({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const [pressed, setPressed] = useState(false);
  const paths = useMemo(() => {
    const ring = boxPoints(SHUTTER, SHUTTER, SHUTTER / 2, 2, 4);
    const button = move(boxPoints(56, 56, 28, 1.5, 9), 10, 10);
    return {
      ring: washShape(ring, 3),
      ringLine: penStroke(ring, { width: 2, seed: 4, closed: true }),
      button: washShape(button, 3),
      buttonLine: penStroke(button, { width: 2.2, seed: 7, closed: true }),
      shine: penStroke([21, 35, 25, 26, 34, 21], { width: 2.4, seed: 2 }),
    };
  }, []);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Take the photo"
      accessibilityState={{ disabled }}
      testID="shutter"
    >
      <Svg width={SHUTTER} height={SHUTTER} pointerEvents="none">
        <Path d={paths.ring} fill={colors.paper} />
        <Path d={paths.ringLine} fill={colors.ink} />
        <G transform={pressed ? 'translate(3 4) scale(0.92)' : undefined}>
          <Path d={paths.button} fill={disabled ? '#C9A48F' : colors.accentWarm} />
          <Path d={paths.buttonLine} fill={colors.ink} />
          <Path d={paths.shine} fill="#F2C9A8" />
        </G>
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drawing: { position: 'absolute', top: -STRAP, left: 0 },
  controls: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: CHIN - 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  knob: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  flash: {
    position: 'absolute',
    top: 11,
    width: 62,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.55 },
});
