/** Draws the jar. It knows nothing about React: give it a GL context, then ask for frames. */
import { DIGIT_ATLAS } from './digits';
import { buildPacket, buildSheet, SHEET } from './fold';
import { createDataTexture, createGeometry, createImageTexture, createProgram, type GL } from './gl';
import { axisAngle, multiply, rotate, type Quat, type Vec3 } from './math';
import { buildGlass, buildInnerGlass, buildLid, buildTwine, JAR_HEIGHT, LID_Y, TAG } from './meshes';
import { PILE } from './pile';
import { lerpLayout, ritualFrame, type JarLayout, type Pose, type RitualFrame } from './ritual';
import { BACKDROP, GLASS, LABEL, MOTES, NOTES, PAGE, SOLID, TABLE } from './shaders';

export const MAX_NOTES = PILE.length / 7;

const DISTANCE = 9;
const BASE_PITCH = 0.17;
const NO_TURN: Quat = [0, 0, 0, 1];
const MOTE_COUNT = 34;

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

export interface RitualRequest {
  /** Position of the note in the year, which decides where it lands. */
  index: number;
  color: Color;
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
}

const restingPose = (index: number): Pose => {
  const v = PILE.slice(index * 7, index * 7 + 7).map((n) => n / 1000);
  const length = Math.hypot(v[3], v[4], v[5], v[6]);
  return {
    position: [v[0], v[1], v[2]],
    turn: [v[3] / length, v[4] / length, v[5] / length, v[6] / length],
  };
};

/**
 * How buried a note is, and in which direction. Summing over close neighbours is a cheap
 * stand-in for ambient occlusion, and is what makes the pile read as a pile.
 */
function occlusionAt([x, y, z]: Vec3, self: number, count: number): [number, number, number, number] {
  let ox = 0;
  let oy = 0;
  let oz = 0;
  let total = 0;
  for (let j = 0; j < count; j++) {
    if (j === self) continue;
    const dx = PILE[j * 7] / 1000 - x;
    const dy = PILE[j * 7 + 1] / 1000 - y;
    const dz = PILE[j * 7 + 2] / 1000 - z;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (distance > 0.42 || distance === 0) continue;
    const weight = (1 - distance / 0.42) ** 1.5 * 0.42;
    ox += (dx / distance) * weight;
    oy += (dy / distance) * weight;
    oz += (dz / distance) * weight;
    total += weight;
  }
  // The table below counts too, for the notes lying on the base.
  const floor = Math.max(0, 1 - y / 0.3) * 0.5;
  return [ox, oy - floor, oz, Math.min(2, total + floor * 0.5)];
}

export class JarScene {
  private gl: GL;
  private programs;
  private shapes;
  private atlas: WebGLTexture;
  private writing: WebGLTexture;
  private hasWriting = false;
  private drawn = 0;
  private digits: [number, number, number, number] = [-1, -1, -1, -1];
  private showTag = true;
  private ritual: { request: RitualRequest; time: number; occlusion: number[] } | null = null;

  constructor(gl: GL) {
    this.gl = gl;
    const programs = {
      backdrop: createProgram(gl, BACKDROP.vertex, BACKDROP.fragment),
      table: createProgram(gl, TABLE.vertex, TABLE.fragment),
      glass: createProgram(gl, GLASS.vertex, GLASS.fragment),
      brass: createProgram(gl, SOLID.vertex, SOLID.brass),
      twine: createProgram(gl, SOLID.vertex, SOLID.twine),
      label: createProgram(gl, LABEL.vertex, LABEL.fragment),
      notes: createProgram(gl, NOTES.vertex, NOTES.fragment),
      page: createProgram(gl, PAGE.vertex, PAGE.fragment),
      motes: createProgram(gl, MOTES.vertex, MOTES.fragment),
    };
    this.programs = programs;

    const quad = { name: 'aPoint', size: 2, data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]) };
    const mesh = (program: keyof typeof programs, { positions, normals, indices }: ReturnType<typeof buildGlass>) =>
      createGeometry(
        gl,
        programs[program],
        [
          { name: 'aPosition', size: 3, data: positions },
          { name: 'aNormal', size: 3, data: normals },
        ],
        indices,
      );
    const packet = buildPacket();
    const sheet = buildSheet();
    const empty = new Float32Array(4);
    this.shapes = {
      backdrop: createGeometry(gl, programs.backdrop, [quad], null, gl.TRIANGLE_STRIP),
      table: createGeometry(gl, programs.table, [quad], null, gl.TRIANGLE_STRIP),
      label: createGeometry(gl, programs.label, [quad], null, gl.TRIANGLE_STRIP),
      glass: mesh('glass', buildGlass()),
      innerGlass: mesh('glass', buildInnerGlass()),
      lid: mesh('brass', buildLid()),
      twine: mesh('twine', buildTwine()),
      page: createGeometry(gl, programs.page, [{ name: 'aPoint', size: 2, data: sheet.points }], sheet.indices),
      notes: createGeometry(
        gl,
        programs.notes,
        [
          { name: 'aPosition', size: 3, data: packet.positions },
          { name: 'aNormal', size: 3, data: packet.normals },
          { name: 'iPlace', size: 3, data: empty, perInstance: true },
          { name: 'iTurn', size: 4, data: empty, perInstance: true },
          { name: 'iColor', size: 3, data: empty, perInstance: true },
          { name: 'iOcclusion', size: 4, data: empty, perInstance: true },
        ],
        packet.indices,
      ),
      motes: createGeometry(
        gl,
        programs.motes,
        [{ name: 'aSeed', size: 4, data: Float32Array.from({ length: MOTE_COUNT * 4 }, () => Math.random()) }],
        null,
        gl.POINTS,
      ),
    };
    this.atlas = createDataTexture(gl, DIGIT_ATLAS.width, DIGIT_ATLAS.height, DIGIT_ATLAS.pixels());
    this.writing = createDataTexture(gl, 1, 1, new Uint8Array([255, 255, 255, 255]));
  }

  /** Colours of the notes in the order they were written. `without` leaves out the one being folded. */
  setNotes(colors: Color[], without?: number) {
    const indexes = colors.map((_, i) => i).filter((i) => i !== without && i < MAX_NOTES);
    const count = Math.min(colors.length, MAX_NOTES);
    const place = new Float32Array(indexes.length * 3);
    const turn = new Float32Array(indexes.length * 4);
    const color = new Float32Array(indexes.length * 3);
    const occlusion = new Float32Array(indexes.length * 4);
    indexes.forEach((index, slot) => {
      const pose = restingPose(index);
      place.set(pose.position, slot * 3);
      turn.set(pose.turn, slot * 4);
      color.set(colors[index], slot * 3);
      occlusion.set(occlusionAt(pose.position, index, count), slot * 4);
    });
    this.drawn = indexes.length;
    if (indexes.length === 0) return;
    this.shapes.notes.update('iPlace', place);
    this.shapes.notes.update('iTurn', turn);
    this.shapes.notes.update('iColor', color);
    this.shapes.notes.update('iOcclusion', occlusion);
  }

  /** The year on the tag. Null hides the tag. */
  setYear(year: number | null) {
    this.showTag = year !== null;
    if (year !== null) this.digits = [...String(year).padStart(4, '0')].map(Number) as typeof this.digits;
  }

  /** A picture of the written page, printed on the paper as it folds. */
  setWriting(source: TexImageSource) {
    this.writing = createImageTexture(this.gl, source);
    this.hasWriting = true;
  }

  startRitual(request: RitualRequest, noteCount: number) {
    const index = Math.min(request.index, MAX_NOTES - 1);
    this.ritual = {
      request: { ...request, index },
      time: 0,
      occlusion: occlusionAt(restingPose(index).position, index, Math.min(noteCount, MAX_NOTES)),
    };
  }

  setRitualTime(seconds: number) {
    if (this.ritual) this.ritual.time = seconds;
  }

  endRitual() {
    this.ritual = null;
  }

  /**
   * The layout used while a note goes in: a lower, smaller jar with air above it, set left
   * of centre so that the lid has somewhere to go.
   */
  private stageLayout({ width, height }: SceneView): JarLayout {
    return { centerX: width * 0.41, bottom: height * 0.9, height: Math.min(height * 0.47, width * 0.88) };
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
  private choreograph(view: SceneView): { frame: RitualFrame; layout: JarLayout; spin: number } | null {
    if (!this.ritual) return null;
    const { request, time } = this.ritual;
    const stage = this.stageLayout(view);
    const rest = restingPose(request.index);
    const path = (layout: JarLayout, turn: Quat) => {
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
        rest: { position: rotate(turn, rest.position), turn: multiply(turn, rest.turn) },
      };
    };
    const { stage: moved, turned } = ritualFrame(time, path(view.layout, NO_TURN));
    const amount = request.inPlace ? 0 : moved;
    const layout = lerpLayout(view.layout, stage, amount);
    // Turn the jar just enough that the note lands where it can be seen.
    const behind = Math.atan2(rest.position[0], rest.position[2]);
    const spin = view.spin - Math.sign(behind) * Math.max(0, Math.abs(behind) - 0.5) * turned;
    const frame = ritualFrame(time, path(layout, axisAngle([0, 1, 0], spin)));
    return { frame: request.inPlace ? { ...frame, dusk: 0 } : frame, layout, spin };
  }

  /** `transparent` leaves the backdrop out, for exporting stills. */
  render(view: SceneView, pixelWidth: number, pixelHeight: number, transparent = false) {
    const { gl, programs, shapes } = this;
    const moment = this.choreograph(view);
    const frame = moment?.frame;
    const layout = moment?.layout ?? view.layout;
    const turned = moment?.spin ?? view.spin;
    const camera = this.camera(view, layout);
    const dusk = frame?.dusk ?? 0;
    const pixelsPerPoint = pixelWidth / view.width;

    const begin = (program: (typeof programs)[keyof typeof programs]) => {
      program.use();
      program.matrix('uViewProjection', camera.viewProjection);
      program.set('uEye', ...camera.eye);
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

    gl.depthMask(false);
    if (!transparent) {
      const backdrop = begin(programs.backdrop);
      // The pool of shade behind the jar ends before the canvas does, so no edge shows.
      const middle = layout.bottom - layout.height * 0.49;
      const across = Math.min(layout.height * 0.75, view.width / 2);
      backdrop.set('uCenter', (2 * layout.centerX) / view.width - 1, 1 - (2 * middle) / view.height);
      backdrop.set('uReach', (2 * across) / view.width, (2 * layout.height * 0.54) / view.height);
      shapes.backdrop.draw();
    }
    // Stills have nothing around them for the shadow to run into, so it ends sooner.
    begin(programs.table).set('uSpread', transparent ? 1.4 : 2.6);
    shapes.table.draw();

    // Far side of the glass first, then what is inside, then the near side.
    const glass = begin(programs.glass);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    glass.set('uStrength', 0.62);
    shapes.glass.draw();
    glass.set('uStrength', 0.4);
    shapes.innerGlass.draw();
    gl.disable(gl.CULL_FACE);
    gl.depthMask(true);

    const spin = axisAngle([0, 1, 0], turned);
    const twine = begin(programs.twine);
    twine.set('uTurn', ...spin);
    twine.set('uOffset', 0, 0, 0);
    twine.set('uPivot', 0, 0, 0);
    shapes.twine.draw();

    if (this.showTag) {
      const label = begin(programs.label);
      label.texture('uAtlas', this.atlas, 0);
      label.set('uDigits', ...this.digits);
      label.set('uSize', TAG.width, TAG.height);
      const hang = multiply(spin, multiply(axisAngle([0, 1, 0], 0.42), axisAngle([1, 0, 0], -0.34)));
      label.set('uTurn', ...multiply(hang, axisAngle([0, 0, 1], -0.07)));
      label.set('uOffset', ...rotate(spin, [0.345, 2.47, 0.735]));
      shapes.label.draw();
    }

    if (this.drawn > 0) {
      const notes = begin(programs.notes);
      const landing = this.ritual && restingPose(this.ritual.request.index).position;
      notes.set('uSpin', turned);
      notes.set('uNudge', ...(landing ?? [0, 0, 0]), frame?.nudge ?? 0);
      shapes.notes.draw(this.drawn);
    }

    if (frame && this.ritual) {
      const { page } = frame;
      const { from, color } = this.ritual.request;
      const program = begin(programs.page);
      const stretch = from.height / from.width / (SHEET.height / SHEET.width);
      program.set('uFold', ...page.fold);
      program.set('uFoldRadius', ...page.foldRadius);
      program.set('uOffset', ...page.position);
      program.set('uTurn', ...page.turn);
      program.set('uScale', 1, 1 + (stretch - 1) * page.composerShape);
      program.set('uColor', ...color);
      program.set('uLit', page.lit);
      program.set('uOcclusion', ...this.ritual.occlusion.map((v) => v * page.settled));
      program.set('uHasWriting', this.hasWriting ? 1 : 0);
      program.texture('uWriting', this.writing, 0);
      shapes.page.draw();
    }

    const lid = begin(programs.brass);
    const lidPose = frame?.lid;
    lid.set('uTurn', ...multiply(lidPose?.turn ?? NO_TURN, spin));
    lid.set('uPivot', 0, 0.18, 0);
    lid.set('uOffset', lidPose?.position[0] ?? 0, LID_Y + (lidPose?.position[1] ?? 0), lidPose?.position[2] ?? 0);
    shapes.lid.draw();

    gl.depthMask(false);
    const front = begin(programs.glass);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    front.set('uStrength', 0.35);
    shapes.innerGlass.draw();
    front.set('uStrength', 1);
    shapes.glass.draw();
    gl.disable(gl.CULL_FACE);

    if (frame?.motes != null && frame.motes < 1) {
      const motes = begin(programs.motes);
      motes.set('uAge', frame.motes * 1.4);
      motes.set('uOrigin', 0, 1.7, 0);
      motes.set('uPixels', camera.pointsPerUnit * pixelsPerPoint);
      shapes.motes.draw();
    }
    gl.depthMask(true);
  }
}
