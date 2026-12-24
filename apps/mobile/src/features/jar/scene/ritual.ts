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

/**
 * How far along each part of the ritual is. The saving animation reads these from a clock,
 * and in the introduction they come from the user's own hand.
 */
export interface RitualMoment {
  /** 0 on the composer's paper, 1 held up in front of the jar. */
  rise: number;
  /** How far the held page leans back as it gets smaller. */
  lean: number;
  /** A dip as a thumb runs along a crease. */
  press: number;
  fold: FoldProgress;
  /** 0 closed, 1 lifted off and set aside. */
  lid: number;
  /** 0 is a flat packet, 1 has opened into the shape of its mood. */
  shaped: number;
  /** From being held to being just above the mouth of the jar. */
  carry: number;
  /** Seconds since the note was let go, or null while it is held. */
  falling: number | null;
  dusk: number;
  /** 0 is the resting layout, 1 is the ritual's own framing. */
  stage: number;
  /** How far the jar has turned to show the side the note lands on. */
  turned: number;
  /** 0 while the page is still the flat paper of the composer, 1 once it is drawn in the scene. */
  lit: number;
  /** 1 while the page still has the exact proportions of the composer's paper. */
  composerShape: number;
}

export interface RitualFrame {
  page: Pose & { fold: FoldProgress; foldRadius: Vec3; roll: number };
  lid: Pose;
  /** Push on the neighbouring notes, fading as they settle. */
  nudge: number;
  /** Progress of the sparks, or null before the note lands. */
  sparks: number | null;
}

export interface RitualPath {
  /** Page pose that covers the composer's paper exactly. */
  start: Pose;
  /** Where the page is held while it folds, close to the viewer. */
  hold: Pose;
  /** Its resting place in the pile, and how far it is rolled over there. */
  rest: Vec3;
  roll: number;
}

const MOUTH: Vec3 = [0, 3.52, 0];
const NECK_Y = 2.35;

function bezier(a: Vec3, b: Vec3, c: Vec3, t: number): Vec3 {
  return lerp3(lerp3(a, b, t), lerp3(b, c, t), t);
}

/** `off` goes from 0, closed, to 1, held aside. From 1 to 2 it is carried out of the picture. */
export function lidPose(off: number): Pose {
  // Two easy turns, up, then aside, tipped steeply so that all of it stays in the picture
  // next to a jar that stands in the middle. On is the same path backwards.
  const unscrew = easeInOut(span(off, 0, 0.5));
  const away = easeInOut(span(off, 0.36, 1));
  return {
    position: [
      away * 1.03 + Math.max(0, off - 1) * 4,
      unscrew * 0.16 + Math.sin(away * Math.PI * 0.5) * 0.42,
      away * -0.9,
    ],
    turn: multiply(axisAngle([0, 0, 1], away * -0.95), axisAngle([0, 1, 0], unscrew * Math.PI * 1.6)),
  };
}

/** Seconds a note takes to fall from the mouth to the pile. */
export const FALL = BEATS.land - BEATS.release;

function pagePose(moment: RitualMoment, { start, hold, rest, roll }: RitualPath): Pose & { roll: number } {
  const { rise, lean, press, carry, shaped, falling } = moment;
  const leaning = multiply(axisAngle([1, 0, 0], -0.3 * lean), axisAngle([0, 1, 0], 0.28 * lean));
  const turn = multiply(slerp(start.turn, hold.turn, rise), leaning);
  if (falling === null) {
    const position = lerp3(start.position, hold.position, rise);
    // It turns over once as it opens.
    const opening = (1 - easeOut(shaped)) * -2.4;
    if (carry === 0) {
      return { position: [position[0], position[1] - press * 0.012, position[2] - press * 0.02], turn, roll: opening };
    }
    const above: Vec3 = [position[0] * 0.4, MOUTH[1] + 0.62, position[2] * 0.42];
    return { position: bezier(position, above, MOUTH, carry), turn, roll: opening + carry * 0.35 };
  }

  // Released: it falls, turning in the air, and stays inside the neck on the way down.
  if (falling < FALL) {
    const t = falling / FALL;
    const y = MOUTH[1] - (MOUTH[1] - rest[1]) * (0.3 * t + 0.7 * t * t);
    const inside = easeOut(clamp01((NECK_Y - y) / Math.max(0.2, NECK_Y - rest[1])));
    return {
      position: [rest[0] * inside, y, rest[2] * inside],
      turn,
      roll: lerp(0.35, roll, t) + Math.sin(t * Math.PI) * 0.9,
    };
  }

  // One small hop and a rock before it is still.
  const after = falling - FALL;
  const hop = after < 0.2 ? Math.sin((after / 0.2) * Math.PI) * 0.075 : 0;
  const rock = Math.exp(-after * 9) * Math.sin(after * 24) * 0.3;
  return { position: [rest[0], rest[1] + hop, rest[2]], turn, roll: roll + rock };
}

/** The saving animation, `time` seconds in. */
export function momentAt(time: number): RitualMoment {
  const closing = 1 - easeInOut(span(time, BEATS.lidOn, BEATS.end));
  return {
    rise: easeInOut(span(time, 0.08, 0.72)),
    lean: easeInOut(span(time, 0.2, 1.9)),
    press: BEATS.creases.reduce((sum, at) => sum + Math.exp(-(((time - at) / 0.07) ** 2)), 0),
    fold: BEATS.creases.map((pressed, i) =>
      easeInOut(span(time, pressed - (i === 0 ? 0.52 : 0.46), pressed)),
    ) as FoldProgress,
    lid:
      time < BEATS.lidOn ? span(time, BEATS.lidOff, BEATS.lidOff + 0.85) : 1 - span(time, BEATS.lidOn, BEATS.lidClosed),
    shaped: span(time, BEATS.creases[2] - 0.02, BEATS.creases[2] + 0.3),
    carry: easeInOut(span(time, BEATS.creases[2] - 0.08, BEATS.release)),
    falling: time < BEATS.release ? null : time - BEATS.release,
    dusk: easeInOut(span(time, 0, 0.6)) * (1 - easeInOut(span(time, BEATS.lidOn + 0.2, BEATS.end))),
    stage: easeInOut(span(time, 0, 1.2)) * closing,
    turned: easeInOut(span(time, 0.5, 2.6)) * closing,
    lit: easeInOut(span(time, 0, 0.5)),
    composerShape: 1 - easeInOut(span(time, 0.1, 0.7)),
  };
}

export function ritualFrame(moment: RitualMoment, path: RitualPath): RitualFrame {
  const { fold, falling } = moment;
  const after = falling === null ? -1 : falling - FALL;
  return {
    page: {
      ...pagePose(moment, path),
      fold,
      foldRadius: [foldRadius(0, fold[0]), foldRadius(1, fold[1]), foldRadius(2, fold[2])],
    },
    lid: lidPose(moment.lid),
    nudge: after > 0 ? Math.exp(-after * 7) * Math.sin(after * 26) * 0.05 : 0,
    sparks: after > 0 ? clamp01(after / 1.5) : null,
  };
}

export const lerpLayout = (a: JarLayout, b: JarLayout, t: number): JarLayout => ({
  centerX: lerp(a.centerX, b.centerX, t),
  bottom: lerp(a.bottom, b.bottom, t),
  height: lerp(a.height, b.height, t),
});
