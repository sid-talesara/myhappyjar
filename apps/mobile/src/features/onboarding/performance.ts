/**
 * The introduction's jar, moved by the user's own hand. It holds where everything is, follows
 * drags, and finishes a movement the finger has carried far enough. It knows nothing about
 * React and draws nothing itself: each frame it answers with what the scene should show.
 */
import { FALL, lerpLayout, type JarLayout, type RitualMoment } from '../jar/scene/ritual';
import type { SceneView } from '../jar/scene/JarScene';
import { clamp01, easeInOut, lerp } from '../jar/scene/math';

/** What the user is doing now, in order. */
export const STEPS = [
  'light',
  'turn',
  'name',
  'write',
  'gather',
  'fold',
  'lid',
  'drop',
  'keep',
  'seal',
  'home',
] as const;
export type Step = (typeof STEPS)[number];

export type PerformanceEvent =
  | 'tag-found'
  | 'fold-started'
  | 'crease-pressed'
  | 'folded'
  | 'lid-moved'
  | 'lid-off'
  | 'let-go'
  | 'landed'
  | 'closed';

export interface Stage {
  width: number;
  height: number;
  home: JarLayout;
  /** Where the jar stands while a note goes in. */
  folding: JarLayout;
}

const TAG_FORWARD = -0.42;
/** Finger travel, in points, for a whole fold, lid or drop. */
const REACH = { fold: 170, lid: 150, drop: 150 };
/** Past this much of the way, letting go finishes the movement. */
const ENOUGH = 0.4;
const FLICK = 500;
/** Seconds without a touch before the jar offers its help. */
const QUIET = 4;
const TURN = Math.PI * 2;
const RADIANS_PER_POINT = 0.012;

/** The way a finger goes for each of the three folds: down, right, left. */
const FOLD_WAYS = [
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
] as const;

/** The jar while it is sealed, small enough to draw a circle around. */
export const sealingLayout = ({ width, height }: { width: number; height: number }): JarLayout => ({
  centerX: width / 2,
  bottom: height * 0.8,
  height: Math.min(height * 0.42, width * 0.78),
});

const nearestTurn = (angle: number, near: number) => angle + Math.round((near - angle) / TURN) * TURN;

export class JarPerformance {
  step: Step = 'light';
  private clock = 0;
  private stepStarted = 0;
  private layout: JarLayout;
  private from: JarLayout;
  private spin = TAG_FORWARD - 2.3;
  private spinTarget: number | null = null;
  private spinSpeed = 0;
  private dusk = 1;
  private folds = [0, 0, 0];
  /** Where a movement is heading once the finger is gone, or null while it is held. */
  private heading: number | null = 0;
  private lid = 0;
  private shaped = 0;
  private carry = 0;
  private falling: number | null = null;
  private pageRise = 0;
  private held: { start: number } | null = null;
  private touched = false;
  /** When the jar was last let go of. After a while it rocks, to show that it turns. */
  private letGoAt = -QUIET;
  private found = false;

  constructor(
    private stage: Stage,
    private reducedMotion: boolean,
    private emit: (event: PerformanceEvent) => void,
  ) {
    this.layout = this.place('light');
    this.from = this.layout;
  }

  resize(stage: Stage) {
    this.stage = stage;
    this.from = this.place(this.step);
  }

  private place(step: Step): JarLayout {
    const { width, height, home, folding } = this.stage;
    const middle = {
      centerX: width / 2,
      bottom: height * 0.84,
      height: Math.min(height * 0.52, width * 0.98),
    };
    switch (step) {
      case 'name':
        return { ...middle, bottom: height * 1.08 };
      case 'write':
      case 'gather':
        return { ...middle, bottom: height * 1.42 };
      case 'fold':
      case 'lid':
      case 'drop':
      case 'keep':
        return folding;
      case 'seal':
        return sealingLayout(this.stage);
      case 'home':
        return home;
      default:
        return middle;
    }
  }

  go(step: Step) {
    this.step = step;
    this.stepStarted = this.clock;
    this.from = this.layout;
    this.held = null;
    this.touched = false;
    this.letGoAt = this.clock - QUIET;
    this.heading = 0;
    if (step !== 'light' && step !== 'turn')
      this.spinTarget = nearestTurn(step === 'name' ? TAG_FORWARD : 0, this.spin);
  }

  /** Which fold comes next. */
  private get crease(): 0 | 1 | 2 {
    return (this.folds[0] < 1 ? 0 : this.folds[1] < 1 ? 1 : 2) as 0 | 1 | 2;
  }

  private get ready() {
    // The page first floats up from where it was written.
    return this.step !== 'fold' || this.pageRise >= 1;
  }

  private get progress(): number {
    if (this.step === 'fold') return this.folds[this.crease];
    return this.step === 'lid' ? this.lid : this.carry;
  }

  private set progress(value: number) {
    if (this.step === 'fold') this.folds[this.crease] = value;
    else if (this.step === 'lid') this.lid = value;
    else if (this.step === 'drop') this.carry = value;
  }

  private get handled() {
    return this.ready && (this.step === 'fold' || this.step === 'lid' || this.step === 'drop');
  }

  private announceStart() {
    if (this.step === 'fold') this.emit('fold-started');
    if (this.step === 'lid') this.emit('lid-moved');
  }

  grab() {
    if (this.found && this.step === 'turn') return;
    this.touched = true;
    this.spinTarget = this.step === 'turn' ? null : this.spinTarget;
    if (this.step === 'turn') {
      this.held = { start: this.spin };
      this.spinSpeed = 0;
    } else if (this.handled && this.heading !== 1) {
      this.held = { start: this.progress };
      this.heading = null;
      this.announceStart();
    }
  }

  drag(dx: number, dy: number) {
    if (!this.held) return;
    if (this.step === 'turn') {
      this.spin = this.held.start + dx * RADIANS_PER_POINT;
      return;
    }
    if (!this.handled) return;
    const way = this.step === 'fold' ? FOLD_WAYS[this.crease] : { x: 0, y: this.step === 'lid' ? -1 : 1 };
    const travel = dx * way.x + dy * way.y;
    const reach = REACH[this.step as 'fold' | 'lid' | 'drop'];
    this.progress = Math.min(0.985, clamp01(this.held.start + travel / reach));
  }

  release(vx: number, vy: number) {
    if (!this.held) return;
    this.held = null;
    if (this.step === 'turn') {
      this.letGoAt = this.clock;
      this.spinSpeed = this.reducedMotion ? 0 : vx * RADIANS_PER_POINT;
      return;
    }
    if (!this.handled) return;
    const way = this.step === 'fold' ? FOLD_WAYS[this.crease] : { x: 0, y: this.step === 'lid' ? -1 : 1 };
    const flicked = vx * way.x + vy * way.y > FLICK;
    this.heading = this.progress > ENOUGH || flicked ? 1 : 0;
  }

  /** Does the whole movement at once, for a tap or a screen reader. */
  tap() {
    if (this.found && this.step === 'turn') return;
    this.touched = true;
    if (this.step === 'turn') this.spinTarget = nearestTurn(TAG_FORWARD, this.spin + Math.PI / 2);
    else if (this.handled && this.heading !== 1) {
      this.announceStart();
      this.heading = 1;
    }
  }

  /** Moves everything on by `elapsed` seconds. */
  advance(elapsed: number) {
    this.clock += elapsed;
    const here = this.clock - this.stepStarted;
    const settle = easeInOut(clamp01(here / (this.step === 'home' ? 1.3 : 1)));
    this.layout = lerpLayout(this.from, this.place(this.step), this.reducedMotion ? 1 : settle);
    this.dusk = this.step === 'home' ? 1 - settle : 1;

    this.turn(elapsed);
    if (this.step === 'fold') this.pageRise = Math.min(1, this.pageRise + elapsed / 0.85);
    if (this.handled && this.heading !== null) this.finishMovement(elapsed);

    if (this.folds[2] === 1) this.shaped = Math.min(1, this.shaped + elapsed / 0.42);

    if (this.falling !== null) {
      const before = this.falling;
      this.falling += elapsed;
      if (before < FALL && this.falling >= FALL) this.emit('landed');
    }
    if (this.step === 'keep' && this.lid > 0) {
      this.lid = Math.max(0, this.lid - elapsed / 0.95);
      if (this.lid === 0) this.emit('closed');
    }
  }

  private turn(elapsed: number) {
    if (this.spinTarget !== null) {
      this.spin += (this.spinTarget - this.spin) * (1 - Math.exp(-elapsed * 6));
    } else if (!this.held) {
      this.spin += this.spinSpeed * elapsed;
      this.spinSpeed *= 0.05 ** elapsed;
    }
    if (this.step !== 'turn' || !this.touched || this.found) return;
    // The tag has come round far enough to be read. Let the jar settle there.
    if (Math.cos(this.spin - TAG_FORWARD) > 0.9 && Math.abs(this.spinSpeed) < 4) {
      this.spinTarget = nearestTurn(TAG_FORWARD, this.spin);
      this.held = null;
      this.found = true;
      this.emit('tag-found');
    }
  }

  private finishMovement(elapsed: number) {
    const goal = this.heading!;
    const speed = this.step === 'lid' ? 1.5 : 2.6;
    const now = this.progress;
    if (goal === 1 && now === 1) return;
    const next = goal > now ? Math.min(goal, now + elapsed * speed) : Math.max(goal, now - elapsed * speed);
    const { step, crease } = this;
    this.progress = next;
    if (goal !== 1 || next < 1) return;
    this.heading = 0;
    if (step === 'fold') {
      this.emit('crease-pressed');
      if (crease === 2) this.emit('folded');
    } else if (step === 'lid') {
      this.heading = 1;
      this.emit('lid-off');
    } else {
      this.heading = 1;
      if (this.falling === null) {
        this.falling = 0;
        this.emit('let-go');
      }
    }
  }

  /** A small movement that shows what can be moved, until it is touched. */
  private get invitation() {
    const here = this.clock - this.stepStarted;
    if (this.reducedMotion || this.held || this.heading === 1 || !this.ready || here < 0.6) return 0;
    return 0.5 - 0.5 * Math.cos((here - 0.6) * 2.6);
  }

  moment(): RitualMoment {
    const { step, folds, crease } = this;
    const invite = this.invitation;
    const shown = folds.map((fold, i) =>
      step === 'fold' && i === crease ? Math.max(fold, invite * 0.07) : fold,
    ) as RitualMoment['fold'];
    const rise = easeInOut(this.pageRise);
    return {
      rise,
      lean: easeInOut(clamp01((folds[0] + folds[1] + folds[2]) / 3)),
      press: 0,
      fold: shown,
      lid: step === 'lid' ? Math.max(this.lid, invite * 0.13) : this.lid,
      shaped: this.shaped,
      carry: easeInOut(step === 'drop' ? Math.max(this.carry, invite * 0.12) : this.carry),
      falling: this.falling,
      dusk: this.dusk,
      stage: 0,
      turned: 0,
      lit: clamp01(this.pageRise * 2.5),
      composerShape: 1 - rise,
    };
  }

  view(): SceneView {
    const { width, height } = this.stage;
    const quiet = this.clock - this.letGoAt - QUIET;
    const rocking = this.step === 'turn' && !this.held && !this.found && !this.reducedMotion && quiet > 0;
    const waiting = this.step === 'fold' && this.ready ? 1 - this.folds[this.crease] * 1.4 : 0;
    return {
      width,
      height,
      layout: this.layout,
      spin: this.spin + (rocking ? Math.sin(quiet * 1.7) * 0.22 * clamp01(quiet) : 0),
      tilt: 0,
      dusk: this.dusk,
      redraw: this.reducedMotion ? 0 : Math.floor(this.clock * 4.5) % 3,
      gleam: this.reducedMotion ? 0 : Math.sin(this.clock * 0.6) * 0.5,
      guide: {
        crease: this.crease,
        strength: clamp01(waiting) * lerp(0.75, 1, this.invitation),
        time: this.clock,
      },
    };
  }
}
