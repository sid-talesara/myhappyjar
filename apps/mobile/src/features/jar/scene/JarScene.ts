/** Draws the jar. It knows nothing about React: give it a GL context, then ask for frames. */
import type { KeepsakeKind } from '@myhappyjar/core';
import { DIGIT_ATLAS } from './digits';
import {
  charmPlace,
  drawBehind,
  drawBurst,
  drawCharm,
  drawFront,
  drawLid,
  drawSeal,
  drawSparks,
  JAR_HEIGHT,
  TAG,
  type Drawing,
} from './drawing';
import { buildSheet, SHEET } from './fold';
import { createDataTexture, createGeometry, createImageTexture, createProgram, type GL, type Program } from './gl';
import { Pen } from './ink';
import { axisAngle, clamp01, easeOut, lerp, multiply, rotate, turnAbout, type Quat, type Vec3 } from './math';
import { NOTE_RADIUS, PILE } from './pile';
import {
  lerpLayout,
  momentAt,
  lidPose,
  ritualFrame,
  type JarLayout,
  type Pose,
  type RitualFrame,
  type RitualMoment,
  type RitualPath,
} from './ritual';
import { BACKDROP, LABEL, NOTES, PAGE } from './shaders';
import { CHARM_ANGLES, charmFor, type HangingKind } from './charms';
import { drawShapes } from './shapes';

/** Where the tag's string is tied, and which way it faces. */
const TAG_PLACE: Vec3 = [0.345, 2.47, 0.735];
const TAG_TURN = 0.42;

export const MAX_NOTES = PILE.length / 3;

/** A jar on its side with its mouth a little low, so that things roll out. */
const TIPPED = 1.85;
const DISTANCE = 9;
const BASE_PITCH = 0.17;
const NO_TURN: Quat = [0, 0, 0, 1];
const CLOSED: Pose = { position: [0, 0, 0], turn: NO_TURN };
/** Height in points at which the pen draws at its natural weight. */
const POINTS_PER_WEIGHT = 115;

export type Color = Vec3;

export function parseColor(hex: string): Color {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How a note looks: the color of its paper, and the shape its mood folds into. */
export interface NoteLook {
  color: Color;
  shape: number;
}

export interface RitualRequest {
  /** Position of the note in the year, which decides where it lands. */
  index: number;
  look: NoteLook;
  /** The composer's paper, in the canvas's own points. */
  from: Rect;
  /** Leaves the light and the jar's place alone, for showing only the drop. */
  inPlace?: boolean;
}

export interface SceneView {
  width: number;
  height: number;
  layout: JarLayout;
  spin: number;
  tilt: number;
  /** Light, from day (0) to the lamp (1). A ritual can only make it darker. */
  dusk?: number;
  /** Which version of the wobbling lines to draw. Changing it a few times a second makes them live. */
  redraw?: number;
  /** Where the light falls on the glass, from -1 to 1. */
  gleam?: number;
  /** How far the phone leans to one side, from -1 to 1. The notes and the tag follow. */
  lean?: number;
  /** How far the lid is off, from 0 to 1, when no note is going in. From 1 to 2 it leaves the picture. */
  lid?: number;
  /** How far the open jar is tipped over to its right, from 0 to 1. Its notes slide to the mouth. */
  tip?: number;
  /** Where the light falls on the table, when it is not on the jar. */
  lamp?: { x: number; y: number; reach: number };
  /** The next crease to press on the held page, glowing. `time` in seconds moves it. */
  guide?: { crease: 0 | 1 | 2; strength: number; time: number };
}

/** A steady number from 0 to 1 for each note. */
const chance = (index: number, salt: number) => {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Notes are drawn larger than the space they settled in, most of all while there are few of them. */
const noteScale = (count: number) => (count < 8 ? 2 : lerp(1.75, 1.42, Math.min(1, count / 200)));

const restingPlace = (index: number, scale: number): Vec3 => {
  const [x, y, z] = PILE.slice(index * 3, index * 3 + 3);
  // A larger note stands taller on the floor of the jar.
  return [x / 1000, y / 1000 + (scale - 1) * NOTE_RADIUS * 0.8, z / 1000];
};

/** Hearts, houses and boats stay more or less upright. Stars and leaves land any way they like. */
const UPRIGHT = [0.9, 0.35, 0.4, 0.9, 0.35, 0.5];
const restingRoll = (index: number, shape: number) =>
  (chance(index, 3) - 0.5) * 2.2 * (index === 0 ? 0.2 : UPRIGHT[shape]);

/** A note ready to be drawn: its middle, its radius, its shape and roll, and how strongly it is drawn. */
interface PlacedNote {
  at: Vec3;
  radius: number;
  shape: number;
  roll: number;
  near: number;
}

/**
 * The layout used while a note goes in: a lower, smaller jar with air above it. It stays in
 * the middle, and is small enough that the lid fits beside its mouth.
 */
export const stageLayout = ({ width, height }: { width: number; height: number }): JarLayout => ({
  centerX: width / 2,
  bottom: height * 0.9,
  height: Math.min(height * 0.47, width * 0.88),
});

export class JarScene {
  private gl: GL;
  private programs;
  private shapes;
  private pen: Pen;
  private atlas: WebGLTexture;
  private writing: WebGLTexture;
  private hasWriting = false;
  private name: WebGLTexture;
  private hasName = false;
  private stamps: WebGLTexture;
  private notes: { index: number; shape: number }[] = [];
  private noteScale = 1;
  private digits: [number, number, number, number] = [-1, -1, -1, -1];
  private showTag = true;
  private keepsakes: HangingKind[] = [];
  private sealed = false;
  private ritual: { request: RitualRequest; moment: RitualMoment } | null = null;

  constructor(gl: GL) {
    this.gl = gl;
    const programs = {
      backdrop: createProgram(gl, BACKDROP.vertex, BACKDROP.fragment),
      label: createProgram(gl, LABEL.vertex, LABEL.fragment),
      notes: createProgram(gl, NOTES.vertex, NOTES.fragment),
      page: createProgram(gl, PAGE.vertex, PAGE.fragment),
    };
    this.programs = programs;

    const quad = { name: 'aPoint', size: 2, data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]) };
    const sheet = buildSheet();
    const empty = new Float32Array(4);
    this.shapes = {
      backdrop: createGeometry(gl, programs.backdrop, [quad], null, gl.TRIANGLE_STRIP),
      label: createGeometry(gl, programs.label, [quad], null, gl.TRIANGLE_STRIP),
      page: createGeometry(gl, programs.page, [{ name: 'aPoint', size: 2, data: sheet.points }], sheet.indices),
      notes: createGeometry(
        gl,
        programs.notes,
        [
          quad,
          { name: 'iPlace', size: 4, data: empty, perInstance: true },
          { name: 'iLook', size: 3, data: empty, perInstance: true },
        ],
        null,
        gl.TRIANGLE_STRIP,
      ),
    };
    this.atlas = createDataTexture(gl, DIGIT_ATLAS.width, DIGIT_ATLAS.height, DIGIT_ATLAS.pixels());
    const blank = new Uint8Array([255, 255, 255, 255]);
    this.writing = createDataTexture(gl, 1, 1, blank);
    this.name = createDataTexture(gl, 1, 1, blank);
    this.pen = new Pen(gl);
    this.stamps = drawShapes(gl, this.pen);
  }

  /** The notes in the order they were written. `without` leaves out those that are in the user's hands. */
  setNotes(looks: NoteLook[], without: number[] = []) {
    this.noteScale = noteScale(looks.length);
    this.notes = looks
      .slice(0, MAX_NOTES)
      .map(({ shape }, index) => ({ index, shape }))
      .filter(({ index }) => !without.includes(index));
  }

  /** The year on the tag. Null hides the tag. */
  setYear(year: number | null) {
    this.showTag = year !== null;
    if (year !== null) this.digits = [...String(year).padStart(4, '0')].map(Number) as typeof this.digits;
  }

  /** A picture of the owner's name in dark ink on white, for the tag. Null leaves only the year. */
  setName(source: TexImageSource | null) {
    this.hasName = source !== null;
    if (source) this.name = createImageTexture(this.gl, source);
  }

  /** The keepsakes on the string, and the seal on the lid of a finished year. */
  setKeepsakes(kinds: KeepsakeKind[]) {
    this.keepsakes = kinds.filter((kind) => kind !== 'year');
    this.sealed = kinds.includes('year');
  }

  /** Whether a touch is on the hanging tag, while its front can be seen. */
  tagAt(view: SceneView, x: number, y: number): boolean {
    const { x: tagX, y: tagY, unit, facing } = this.tagPlace(view);
    const near = (gap: number, size: number) => Math.abs(gap) < Math.max(24, (size * unit) / 2 + 6);
    return this.showTag && facing > 0.2 && near(x - tagX, TAG.width) && near(y - tagY, TAG.height);
  }

  /** The keepsake under a point on screen, if there is one. */
  keepsakeAt(view: SceneView, x: number, y: number): KeepsakeKind | null {
    const drawing = this.drawingFor(view, this.camera(view, view.layout), view.spin, 0);
    const reach = Math.max(22, view.layout.height * 0.055);
    const near = this.keepsakes.filter((kind) => {
      const at = charmPlace(drawing, CHARM_ANGLES[kind]);
      return at && Math.abs(at[0] - x) < reach && Math.abs(at[1] - y) < reach * 1.3;
    });
    return near[0] ?? null;
  }

  private drawingFor(
    view: SceneView,
    camera: { viewProjection: Float32Array; pitch: number },
    spin: number,
    dusk: number,
  ): Drawing {
    return {
      pen: this.pen,
      project: this.projector(view, camera.viewProjection),
      dusk,
      spin,
      facing: [0, Math.sin(camera.pitch), Math.cos(camera.pitch)],
    };
  }

  private drawKeepsakes(drawing: Drawing, lean: number, near: boolean) {
    for (const kind of this.keepsakes) {
      drawCharm(drawing, charmFor(kind), CHARM_ANGLES[kind], -lean * 0.55, near);
    }
  }

  /** A picture of the written page, printed on the paper as it folds. */
  setWriting(source: TexImageSource) {
    this.writing = createImageTexture(this.gl, source);
    this.hasWriting = true;
  }

  startRitual(request: RitualRequest) {
    const index = Math.min(request.index, MAX_NOTES - 1);
    this.ritual = { request: { ...request, index }, moment: momentAt(0) };
  }

  setRitualTime(seconds: number) {
    this.setRitualMoment(momentAt(seconds));
  }

  setRitualMoment(moment: RitualMoment) {
    if (this.ritual) this.ritual.moment = moment;
  }

  endRitual() {
    this.ritual = null;
  }

  private camera(view: SceneView, layout: JarLayout) {
    const pitch = BASE_PITCH + view.tilt;
    const middle = JAR_HEIGHT / 2;
    const sin = Math.sin(pitch);
    const cos = Math.cos(pitch);
    const eye: Vec3 = [0, middle + DISTANCE * sin, DISTANCE * cos];
    const pointsPerUnit = layout.height / JAR_HEIGHT;
    const sx = (2 * pointsPerUnit * DISTANCE) / view.width;
    const sy = (2 * pointsPerUnit * DISTANCE) / view.height;
    // Slide the picture so that the middle of the jar lands where the layout wants it.
    const ox = 1 - (2 * layout.centerX) / view.width;
    const oy = (2 * (layout.bottom - layout.height / 2)) / view.height - 1;
    const near = 0.6;
    const far = 20;
    const a = -(far + near) / (far - near);
    const b = (-2 * far * near) / (far - near);
    // View space: x right, y up, z toward the viewer. The camera pitches down at the jar.
    const ty = -(eye[1] * cos - eye[2] * sin);
    const tz = -(eye[1] * sin + eye[2] * cos);
    // prettier-ignore
    const viewProjection = new Float32Array([
      sx, 0, 0, 0,
      0, sy * cos + oy * sin, a * sin, -sin,
      ox, -sy * sin + oy * cos, a * cos, -cos,
      ox * tz, sy * ty + oy * tz, a * tz + b, -tz,
    ]);
    return { viewProjection, eye, pitch, pointsPerUnit };
  }

  /** Where a place in the scene falls on screen, in points. */
  private projector(view: SceneView, m: Float32Array) {
    return (x: number, y: number, z: number): [number, number] => {
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return [
        (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2) * view.width,
        ((1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2) * view.height,
      ];
    };
  }

  /** The middle of the hanging tag on screen, and how much of its front shows, from -1 to 1. */
  tagPlace(view: SceneView): { x: number; y: number; unit: number; facing: number } {
    const camera = this.camera(view, view.layout);
    const at = rotate(axisAngle([0, 1, 0], view.spin), TAG_PLACE);
    const [x, y] = this.projector(view, camera.viewProjection)(at[0], at[1] - TAG.height / 2, at[2]);
    return { x, y, unit: camera.pointsPerUnit, facing: Math.cos(view.spin + TAG_TURN) };
  }

  /** The pose that puts the page exactly over a rectangle on screen. */
  private poseOver(rect: Rect, layout: JarLayout, camera: ReturnType<JarScene['camera']>): Pose {
    const depth = (SHEET.width * camera.pointsPerUnit * DISTANCE) / rect.width;
    const perPoint = depth / (camera.pointsPerUnit * DISTANCE);
    const x = (rect.x + rect.width / 2 - layout.centerX) * perPoint;
    const y = (layout.bottom - layout.height / 2 - rect.y - rect.height / 2) * perPoint;
    const turn = axisAngle([1, 0, 0], -camera.pitch);
    const offset = rotate(turn, [x, y, -depth]);
    return {
      position: [camera.eye[0] + offset[0], camera.eye[1] + offset[1], camera.eye[2] + offset[2]],
      turn,
    };
  }

  /** Works out this moment of the ritual, including a camera that moves with it. */
  private choreograph(view: SceneView): { frame: RitualFrame; layout: JarLayout; spin: number; dusk: number } | null {
    if (!this.ritual) return null;
    const { request, moment } = this.ritual;
    const stage = stageLayout(view);
    const rest = restingPlace(request.index, this.noteScale);
    const roll = restingRoll(request.index, request.look.shape);
    const path = (layout: JarLayout, turn: Quat): RitualPath => {
      const camera = this.camera(view, layout);
      const width = Math.min(view.width * 0.72, 340);
      const height = (width * SHEET.height) / SHEET.width;
      return {
        start: this.poseOver(request.from, layout, camera),
        hold: this.poseOver(
          { x: (view.width - width) / 2, y: view.height * 0.3 - height / 2, width, height },
          layout,
          camera,
        ),
        rest: rotate(turn, rest),
        roll,
      };
    };
    const layout = lerpLayout(view.layout, stage, request.inPlace ? 0 : moment.stage);
    // Turn the jar just enough that the note lands where it can be seen.
    const behind = Math.atan2(rest[0], rest[2]);
    const spin = view.spin - Math.sign(behind) * Math.max(0, Math.abs(behind) - 0.5) * moment.turned;
    const frame = ritualFrame(moment, path(layout, axisAngle([0, 1, 0], spin)));
    return { frame, layout, spin, dusk: request.inPlace ? 0 : moment.dusk };
  }

  /** `transparent` leaves the backdrop out, for exporting stills. */
  render(view: SceneView, pixelWidth: number, pixelHeight: number, transparent = false) {
    const { gl, programs, shapes, pen } = this;
    const moment = this.choreograph(view);
    const frame = moment?.frame;
    const layout = moment?.layout ?? view.layout;
    const turned = moment?.spin ?? view.spin;
    const upright = this.camera(view, layout);
    const tip = view.tip ?? 0;
    const camera = tip
      ? { ...upright, viewProjection: turnAbout(upright.viewProjection, tip * TIPPED, JAR_HEIGHT / 2) }
      : upright;
    const dusk = Math.max(view.dusk ?? 0, moment?.dusk ?? 0);
    const spin = axisAngle([0, 1, 0], turned);

    const begin = (program: (typeof programs)[keyof typeof programs]) => {
      program.use();
      program.matrix('uViewProjection', camera.viewProjection);
      program.set('uDusk', dusk);
      return program;
    };

    gl.viewport(0, 0, pixelWidth, pixelHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);

    if (!transparent) {
      gl.depthMask(false);
      const backdrop = begin(programs.backdrop);
      const { x, y, reach } = view.lamp ?? {
        x: layout.centerX,
        y: layout.bottom - layout.height * 0.49,
        reach: layout.height,
      };
      const across = Math.min(reach * 0.75, view.width / 2);
      backdrop.set('uCenter', (2 * x) / view.width - 1, 1 - (2 * y) / view.height);
      backdrop.set('uReach', (2 * across) / view.width, (2 * reach * 0.54) / view.height);
      shapes.backdrop.draw();
      gl.depthMask(true);
    }

    const weight = Math.max(0.75, camera.pointsPerUnit / POINTS_PER_WEIGHT);
    pen.begin(view.width, view.height, weight, view.redraw ?? 0, pixelWidth);
    const drawing = this.drawingFor(view, camera, turned, dusk);

    // The pen has no depth, so things are drawn from the back of the scene to the front.
    drawBehind(drawing, transparent ? 1.25 : 1.7, 1 - clamp01(tip * 3));
    this.drawKeepsakes(drawing, view.lean ?? 0, false);
    const tagInFront = rotate(spin, TAG_PLACE)[2] >= 0;
    if (!tagInFront) this.drawTag(begin(programs.label), spin, view.lean ?? 0);

    const page = frame?.page;
    const held = this.ritual?.moment;
    const open = held ? held.shaped : 0;
    const inside = held?.falling != null;
    this.drawNotes(begin(programs.notes), turned, frame, inside, view.lean ?? 0, tip);

    drawFront(drawing, view.gleam ?? 0);
    this.drawKeepsakes(drawing, view.lean ?? 0, true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    if (tagInFront) this.drawTag(begin(programs.label), spin, view.lean ?? 0);
    const lid = view.lid ?? 0;
    if (view.tip === undefined) drawLid(drawing, frame?.lid ?? (lid ? lidPose(lid) : CLOSED));
    else if (lid < 2) drawLid({ ...drawing, project: this.projector(view, upright.viewProjection) }, lidPose(lid));
    if (this.sealed && !frame && !lid && view.tip === undefined) drawSeal(drawing, charmFor('year'));
    if (page && held && !inside) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      if (open < 0.6) this.drawPage(begin(programs.page), frame!, this.ritual!.request, held, view, 1 - open);
      if (open > 0.15) {
        // Springs open a little too far, then settles.
        const spring = 1 + Math.sin(open * Math.PI) * 0.22;
        const radius = NOTE_RADIUS * this.noteScale * easeOut(clamp01((open - 0.15) / 0.6)) * spring;
        this.stamp(begin(programs.notes), [
          { at: page.position, radius, shape: this.ritual!.request.look.shape, roll: page.roll, near: 1 },
        ]);
        if (open < 1) drawBurst(drawing, page.position, open);
      }
    }
    if (frame?.sparks != null && frame.sparks < 1) drawSparks(drawing, frame.sparks, camera.pointsPerUnit);
  }

  private drawTag(label: Program, spin: Quat, lean: number) {
    if (!this.showTag) return;
    label.texture('uAtlas', this.atlas, 0);
    label.texture('uName', this.name, 1);
    label.set('uHasName', this.hasName ? 1 : 0);
    label.set('uDigits', ...this.digits);
    label.set('uSize', TAG.width, TAG.height);
    const hang = multiply(spin, multiply(axisAngle([0, 1, 0], TAG_TURN), axisAngle([1, 0, 0], -0.34)));
    label.set('uTurn', ...multiply(hang, axisAngle([0, 0, 1], -0.07 + lean * 0.3)));
    label.set('uOffset', ...rotate(spin, TAG_PLACE));
    this.shapes.label.draw();
  }

  /** Notes have no depth either: they are sorted, and stamped from the back of the jar to the front. */
  private drawNotes(
    program: Program,
    turned: number,
    frame: RitualFrame | undefined,
    inside: boolean,
    lean: number,
    tip: number,
  ) {
    const spin = axisAngle([0, 1, 0], turned);
    const radius = NOTE_RADIUS * this.noteScale;
    const newest = this.notes.length - 1;
    const landing = frame?.page.position;
    const placed = this.notes.map(({ index, shape }, i): PlacedNote => {
      const at = rotate(spin, restingPlace(index, this.noteScale));
      if (frame?.nudge && landing) {
        // Neighbours are pushed down and aside as the new note settles.
        const away = Math.hypot(at[0] - landing[0], at[1] - landing[1], at[2] - landing[2]);
        const push = Math.exp(-away * away * 9) * frame.nudge;
        at[0] += Math.sign(at[0] - landing[0]) * push * 0.5;
        at[1] -= push;
      }
      // Notes on top slide further than the ones they rest on.
      const slide = lean * (0.02 + 0.05 * chance(index, 5) + 0.02 * at[1]);
      at[0] += slide * (1 - Math.min(1, Math.abs(at[0] + slide) / 0.95) ** 3);
      if (tip) {
        // They pour onto the lower side and toward the mouth.
        const wall = Math.sqrt(Math.max(0.05, 0.86 - at[2] * at[2]));
        at[0] = lerp(at[0], wall - Math.min(at[1], 1.4) * 0.75 * (0.4 + 0.6 * chance(index, 8)), tip);
        at[1] = lerp(at[1], 0.2 + 1.95 * chance(index, 7) ** 1.3, tip);
      }
      const isNewest = i === newest && !this.ritual;
      return {
        at,
        radius: isNewest ? radius * 1.1 : radius,
        shape,
        roll: restingRoll(index, shape) - lean * (0.1 + 0.25 * chance(index, 6)),
        near: isNewest ? 0.9 : 0,
      };
    });
    if (inside && frame && this.ritual) {
      const { position, roll } = frame.page;
      placed.push({ at: position, radius: radius * 1.1, shape: this.ritual.request.look.shape, roll, near: 0.9 });
    }
    // The newest note is never hidden behind another.
    placed.sort((a, b) => (a.near || b.near ? a.near - b.near : a.at[2] - b.at[2]));
    program.set('uSpin', turned);
    this.stamp(program, placed);
  }

  private stamp(program: Program, notes: PlacedNote[]) {
    if (notes.length === 0) return;
    const { gl } = this;
    const { notes: quad } = this.shapes;
    gl.disable(gl.DEPTH_TEST);
    program.texture('uShapes', this.stamps, 0);
    quad.update('iPlace', new Float32Array(notes.flatMap(({ at, radius }) => [...at, radius])));
    quad.update('iLook', new Float32Array(notes.flatMap(({ shape, roll, near }) => [shape, roll, near])));
    quad.draw(notes.length);
    gl.enable(gl.DEPTH_TEST);
  }

  private drawPage(
    program: Program,
    { page }: RitualFrame,
    { from, look }: RitualRequest,
    { lit, composerShape }: RitualMoment,
    { guide }: SceneView,
    size: number,
  ) {
    const stretch = from.height / from.width / (SHEET.height / SHEET.width);
    program.set('uFold', ...page.fold);
    program.set('uFoldRadius', ...page.foldRadius);
    program.set('uOffset', ...page.position);
    program.set('uTurn', ...page.turn);
    program.set('uScale', size, size * (1 + (stretch - 1) * composerShape));
    program.set('uColor', ...look.color);
    program.set('uLit', lit);
    program.set('uGuide', guide?.crease ?? 0, guide?.strength ?? 0, guide?.time ?? 0);
    program.set('uHasWriting', this.hasWriting ? 1 : 0);
    program.texture('uWriting', this.writing, 0);
    this.shapes.page.draw();
  }
}
