/**
 * The choreography of one note going into the jar, as a pure function of time. Nothing
 * here touches the GPU, so the timing can be tested and tuned on its own.
 */
import { foldRadius, type FoldProgress } from './fold';
import {
  axisAngle,
  clamp01,
  easeInOut,
  easeOut,
  lerp,
  lerp3,
  multiply,
  slerp,
  span,
  type Quat,
  type Vec3,
} from './math';

/** Seconds from the tap on "Fold into my jar". */
export const BEATS = {
  creases: [1.02, 1.5, 1.98],
  lidOff: 1.7,
  release: 2.72,
  land: 3.42,
  lidOn: 3.85,
  lidClosed: 4.5,
  end: 4.95,
} as const;

/** Where the jar sits in its canvas, in points. */
export interface JarLayout {
  centerX: number;
  bottom: number;
  height: number;
}

export interface Pose {
  position: Vec3;
  turn: Quat;
}

export interface RitualFrame {
  dusk: number;
  /** 0 is the resting layout, 1 is the ritual's own framing. */
  stage: number;
  /** How far the jar has turned to show the side the note lands on. */
  turned: number;
  page: Pose & {
    fold: FoldProgress;
    foldRadius: Vec3;
    /** 0 while the page is still the flat, unlit paper of the composer. */
    lit: number;
    /** 1 while the page still has the exact proportions of the composer's paper. */
    composerShape: number;
    /** 0 in the open, 1 once it is one of the notes in the pile. */
    settled: number;
  };
  lid: Pose;
  /** Push on the neighbouring notes, fading as they settle. */
  nudge: number;
  /** Progress of the motes, or null before the note lands. */
  motes: number | null;
}

interface RitualPath {
  /** Page pose that covers the composer's paper exactly. */
  start: Pose;
  /** Where the page is held while it folds, close to the viewer. */
  hold: Pose;
  /** Its resting place in the pile. */
  rest: Pose;
}

const MOUTH: Vec3 = [0, 3.52, 0];
const NECK_Y = 2.35;
const MOUTH_TURN = multiply(axisAngle([0, 1, 0], 0.35), axisAngle([1, 0, 0], -1.05));

function bezier(a: Vec3, b: Vec3, c: Vec3, t: number): Vec3 {
  return lerp3(lerp3(a, b, t), lerp3(b, c, t), t);
}

function lidPose(time: number): Pose {
  // Off: two easy turns, up, then aside. On is the same path backwards, a little quicker.
  const off =
    time < BEATS.lidOn
      ? span(time, BEATS.lidOff, BEATS.lidOff + 0.85)
      : 1 - span(time, BEATS.lidOn, BEATS.lidClosed);
  const unscrew = easeInOut(span(off, 0, 0.5));
  const away = easeInOut(span(off, 0.36, 1));
  return {
    position: [away * 1.08, unscrew * 0.16 + Math.sin(away * Math.PI * 0.5) * 0.7, away * -0.7],
    turn: multiply(axisAngle([0, 0, 1], away * -0.42), axisAngle([0, 1, 0], unscrew * Math.PI * 1.6)),
  };
}

function pagePose(time: number, { start, hold, rest }: RitualPath): Pose {
  if (time < BEATS.creases[2] - 0.08) {
    const rise = easeInOut(span(time, 0.08, 0.72));
    // The page dips a little under each press, as if a thumb ran along the crease.
    const press = BEATS.creases.reduce((sum, at) => sum + Math.exp(-(((time - at) / 0.07) ** 2)), 0);
    const tilt = easeInOut(span(time, 0.2, 1.9));
    const position = lerp3(start.position, hold.position, rise);
    return {
      position: [position[0], position[1] - press * 0.012, position[2] - press * 0.02],
      turn: multiply(
        slerp(start.turn, hold.turn, rise),
        multiply(axisAngle([1, 0, 0], -0.3 * tilt), axisAngle([0, 1, 0], 0.28 * tilt)),
      ),
    };
  }

  const held = multiply(hold.turn, multiply(axisAngle([1, 0, 0], -0.3), axisAngle([0, 1, 0], 0.28)));
  if (time < BEATS.release) {
    const t = easeInOut(span(time, BEATS.creases[2] - 0.08, BEATS.release));
    const above: Vec3 = [hold.position[0] * 0.4, MOUTH[1] + 0.62, hold.position[2] * 0.42];
    return { position: bezier(hold.position, above, MOUTH, t), turn: slerp(held, MOUTH_TURN, t) };
  }

  // Released: it falls, turning once in the air, and stays inside the neck on the way down.
  const drop = MOUTH[1] - rest.position[1];
  if (time < BEATS.land) {
    const t = span(time, BEATS.release, BEATS.land);
    const y = MOUTH[1] - drop * (0.3 * t + 0.7 * t * t);
    const inside = easeOut(clamp01((NECK_Y - y) / Math.max(0.2, NECK_Y - rest.position[1])));
    return {
      position: [rest.position[0] * inside, y, rest.position[2] * inside],
      turn: multiply(slerp(MOUTH_TURN, rest.turn, easeInOut(t)), axisAngle([1, 0.35, 0.2], (1 - t) * t * 2.4)),
    };
  }

  // One small hop and a rock before it is still.
  const after = time - BEATS.land;
  const hop = after < 0.2 ? Math.sin((after / 0.2) * Math.PI) * 0.075 : 0;
  const rock = Math.exp(-after * 9) * Math.sin(after * 24) * 0.22;
  return {
    position: [rest.position[0], rest.position[1] + hop, rest.position[2]],
    turn: multiply(rest.turn, axisAngle([1, 0.6, 0], rock)),
  };
}

export function ritualFrame(time: number, path: RitualPath): RitualFrame {
  const fold = BEATS.creases.map((pressed, i) => {
    const t = span(time, pressed - (i === 0 ? 0.52 : 0.46), pressed);
    return easeInOut(t);
  }) as FoldProgress;
  const after = time - BEATS.land;
  return {
    dusk: easeInOut(span(time, 0, 0.6)) * (1 - easeInOut(span(time, BEATS.lidOn + 0.2, BEATS.end))),
    stage: easeInOut(span(time, 0, 1.2)) * (1 - easeInOut(span(time, BEATS.lidOn, BEATS.end))),
    turned: easeInOut(span(time, 0.5, 2.6)) * (1 - easeInOut(span(time, BEATS.lidOn, BEATS.end))),
    page: {
      ...pagePose(time, path),
      fold,
      foldRadius: [foldRadius(0, fold[0]), foldRadius(1, fold[1]), foldRadius(2, fold[2])],
      lit: easeInOut(span(time, 0, 0.5)),
      composerShape: 1 - easeInOut(span(time, 0.1, 0.7)),
      settled: span(time, BEATS.land - 0.12, BEATS.land + 0.06),
    },
    lid: lidPose(time),
    nudge: after > 0 ? Math.exp(-after * 7) * Math.sin(after * 26) * 0.05 : 0,
    motes: after > 0 ? clamp01(after / 1.5) : null,
  };
}

export const lerpLayout = (a: JarLayout, b: JarLayout, t: number): JarLayout => ({
  centerX: lerp(a.centerX, b.centerX, t),
  bottom: lerp(a.bottom, b.bottom, t),
  height: lerp(a.height, b.height, t),
});
