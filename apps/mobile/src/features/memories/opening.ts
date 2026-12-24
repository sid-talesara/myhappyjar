/**
 * Taking notes out of the jar. The jar waits for an answer, tips over, a few folded notes roll out,
 * and the user pulls one open. Like the introduction's `JarPerformance`, it knows nothing about React: it is moved on
 * by time and by a finger, and answers with what the scene should show.
 */
import type { SceneView } from '../jar/scene/JarScene';
import { clamp01, easeInOut, lerp, span } from '../jar/scene/math';
import { lerpLayout, type JarLayout, type RitualMoment } from '../jar/scene/ritual';

export type OpeningStep = 'asking' | 'tipping' | 'choosing' | 'unfolding' | 'reading';

export type OpeningEvent = 'poured' | 'settled' | 'grabbed' | 'crease-opened' | 'unfolded' | 'flat';

export interface OpeningStage {
  width: number;
  height: number;
  /** Where Home shows the jar, which is where this begins. */
  home: JarLayout;
}

/** Seconds into the tipping. */
const BEATS = { tip: 0.5, over: 1.2, pour: 1.05, back: 2.1, upright: 2.8 };
/** Finger travel, in points, that opens the page completely. */
const REACH = 230;
const ENOUGH = 0.35;
const FLICK = 500;
/** The page opens in the opposite order to the one it was folded in. */
const CREASES: [from: number, to: number][] = [
  [0.62, 1],
  [0.3, 0.68],
  [0, 0.36],
];

/** The jar on its side, held up over the table. */
export const pouring = ({ width, height }: { width: number; height: number }): JarLayout => {
  const size = Math.min(height * 0.31, width * 0.64);
  return { centerX: width / 2, bottom: height * 0.5, height: size };
};

/** The open jar, small enough to leave room for a question above it and the answers below. */
const asking = ({ width, height }: { width: number; height: number }): JarLayout => ({
  centerX: width / 2,
  bottom: height * 0.535,
  height: Math.min(height * 0.29, width * 0.62),
});

/** The middle of the tipped jar's mouth, in points. */
export function mouthOf({ centerX, bottom, height }: JarLayout) {
  const unit = height / 2.94;
  return { x: centerX + 1.25 * unit, y: bottom - height / 2 + 0.4 * unit };
}

export class JarOpening {
  step: OpeningStep;
  private clock = 0;
  private started = 0;
  private from: JarLayout;
  private layout: JarLayout;
  private poured = false;
  private open = 0;
  private flat = 0;
  /** Where the page is heading once the finger is gone, or null while it is held. */
  private heading: 0 | 1 | null = 0;
  private held: number | null = null;
  private dusk: number;
  private lid: number;
  /** 0 while the lamp is on the jar, 1 once it is on the page. */
  private lamp = 0;

  constructor(
    private stage: OpeningStage,
    private emit: (event: OpeningEvent) => void,
    /** `alone`: one note is already out. `still`: nothing moves by itself, for reduced motion. */
    private how: { alone?: boolean; still?: boolean } = {},
  ) {
    const { alone, still } = how;
    this.step = alone ? 'unfolding' : 'asking';
    this.layout = alone ? this.away : still ? asking(stage) : stage.home;
    this.from = this.layout;
    this.dusk = still ? 1 : 0;
    this.lid = alone || still ? 2 : 0.62;
  }

  private get away(): JarLayout {
    return { ...pouring(this.stage), bottom: this.stage.height * 1.6 };
  }

  private go(step: OpeningStep) {
    this.step = step;
    this.started = this.clock;
    this.from = this.layout;
  }

  /** Tips the jar, the first time and every time after. */
  tip() {
    if (this.how.still) {
      this.go('choosing');
      return;
    }
    this.poured = false;
    this.go('tipping');
  }

  /** Back to the notes that are still on the table. */
  chooseAgain() {
    this.go('choosing');
  }

  take() {
    this.open = 0;
    this.flat = 0;
    this.heading = 0;
    this.held = null;
    this.go('unfolding');
    if (this.how.still) this.openAtOnce();
  }

  private openAtOnce() {
    this.open = 1;
    this.flat = 1;
    this.go('reading');
    this.emit('unfolded');
    this.emit('flat');
  }

  private get handled() {
    return this.step === 'unfolding' && this.heading !== 1 && this.clock - this.started > 0.35;
  }

  grab() {
    if (!this.handled) return;
    this.held = this.open;
    this.heading = null;
    this.emit('grabbed');
  }

  /** Any direction opens it: paper is pulled apart, not pushed the right way. */
  drag(dx: number, dy: number) {
    if (this.held === null) return;
    this.unfoldTo(Math.min(0.97, this.held + Math.hypot(dx, dy) / REACH));
  }

  release(vx: number, vy: number) {
    if (this.held === null) return;
    this.held = null;
    this.heading = this.open > ENOUGH || Math.hypot(vx, vy) > FLICK ? 1 : 0;
  }

  tap() {
    if (!this.handled) return;
    this.emit('grabbed');
    this.heading = 1;
  }

  private unfoldTo(next: number) {
    for (const [, end] of CREASES) {
      const pressed = end - 0.06;
      if (this.open < pressed && next >= pressed) this.emit('crease-opened');
    }
    this.open = next;
  }

  advance(elapsed: number) {
    this.clock += elapsed;
    const here = this.clock - this.started;
    this.dusk = Math.min(1, this.dusk + elapsed / 0.6);
    this.lid = Math.min(2, this.lid + elapsed / 0.6);

    const onPage = this.step === 'unfolding' || this.step === 'reading';
    this.lamp = clamp01(this.lamp + (onPage ? elapsed : -elapsed) / 0.8);
    const place = onPage ? this.away : this.step === 'asking' ? asking(this.stage) : pouring(this.stage);
    this.layout = lerpLayout(this.from, place, easeInOut(clamp01(here / 0.9)));

    if (this.step === 'tipping') {
      if (!this.poured && here >= BEATS.pour) {
        this.poured = true;
        this.emit('poured');
      }
      if (here >= BEATS.upright) {
        this.go('choosing');
        this.emit('settled');
      }
    }

    if (this.step === 'unfolding' && this.heading !== null) {
      if (this.heading === 0) this.open = Math.max(0, this.open - elapsed * 2.2);
      else {
        this.unfoldTo(Math.min(1, this.open + elapsed * 1.7));
        if (this.open === 1) {
          this.go('reading');
          this.emit('unfolded');
        }
      }
    }
    if (this.step === 'reading' && this.flat < 1) {
      this.flat = Math.min(1, this.flat + elapsed / 0.5);
      if (this.flat === 1) this.emit('flat');
    }
  }

  /** The page as the scene should draw it, or null while nothing is being unfolded. */
  moment(): RitualMoment | null {
    if (this.step !== 'unfolding' && this.step !== 'reading') return null;
    const here = this.clock - this.started;
    const waiting = this.step === 'unfolding' && this.heading === 0 && this.open === 0 && here > 0.9;
    const open = waiting ? 0.05 * (0.5 - 0.5 * Math.cos((here - 0.9) * 3)) : this.open;
    const flat = easeInOut(this.flat);
    return {
      rise: 1 - flat,
      lean: 1 - easeInOut(open),
      press: 0,
      fold: CREASES.map(([from, to]) => 1 - easeInOut(span(open, from, to))) as RitualMoment['fold'],
      lid: 1,
      shaped: this.step === 'unfolding' ? 1 - clamp01((here - 0.25) / 0.3) : 0,
      carry: 0,
      falling: null,
      dusk: 1,
      stage: 0,
      turned: 0,
      lit: 1 - flat,
      composerShape: flat,
    };
  }

  private light() {
    const { width, height } = this.stage;
    const jar = this.layout;
    const t = easeInOut(this.lamp);
    // The jar slides out of the picture, but the light only goes as far as the page.
    const y = Math.min(jar.bottom - jar.height * 0.49, height * 0.45);
    return {
      x: lerp(jar.centerX, width / 2, t),
      y: lerp(this.lamp ? y : jar.bottom - jar.height * 0.49, height * 0.4, t),
      reach: lerp(jar.height, width * 1.1, t),
    };
  }

  view(): SceneView {
    const { width, height } = this.stage;
    const here = this.clock - this.started;
    const tip =
      this.step === 'tipping'
        ? easeInOut(span(here, BEATS.tip, BEATS.over)) * (1 - easeInOut(span(here, BEATS.back, BEATS.upright)))
        : 0;
    // A small shake at the bottom of the tip, to help them out.
    const shake = tip === 1 ? Math.sin((here - BEATS.over) * 26) * 0.025 * Math.exp(-(here - BEATS.over) * 3) : 0;
    return {
      width,
      height,
      layout: this.layout,
      spin: 0,
      tilt: 0,
      dusk: easeInOut(this.dusk),
      redraw: Math.floor(this.clock * 4.5) % 3,
      gleam: lerp(0, 0.5, Math.sin(this.clock * 0.6)),
      lid: this.lid,
      tip: tip + shake,
      lamp: this.light(),
    };
  }
}
