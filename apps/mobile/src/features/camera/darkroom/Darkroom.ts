/** Develops a photo on the phone's graphics chip: on screen as it appears, and into a file to keep. */
import { Platform } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { createGeometry, createImageTexture, createProgram, type Geometry, type Program } from '../../jar/scene/gl';
import { FILMS } from './films';
import type { Picture } from './trim';

/** An undeveloped print, as a CSS color and in the shader below. */
export const BLANK = '#C9CBBD';

const VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = vec2(aPosition.x, -aPosition.y) * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uPhoto;
uniform vec2 uShape;
uniform float uSaturation, uContrast, uVignette, uGrain, uDevelop;
uniform vec3 uGamma, uShadows, uHighlights;
in vec2 vUv;
out vec4 outColor;

const vec3 LIGHT = vec3(0.299, 0.587, 0.114);
const vec3 BLANK = vec3(0.788, 0.796, 0.741);

float hash(vec2 p) {
  p = fract(p * vec2(0.1231, 0.1547));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x * 13.7);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec3 photo = texture(uPhoto, vUv).rgb;
  float light = dot(photo, LIGHT);
  vec3 color = mix(vec3(light), photo, uSaturation);
  color = pow(clamp((color - 0.5) * uContrast + 0.5, 0.0, 1.0), uGamma);
  color = mix(uShadows, uHighlights, color);
  color *= 1.0 - uVignette * smoothstep(0.3, 0.75, length(vUv - 0.5));
  /* Measured across the print, so the grain is the same on screen and in the kept file. */
  color += (noise(vUv * uShape * 460.0) - 0.5) * uGrain * (1.2 - light);

  /* Dark parts come up first and unevenly. Color arrives after the shapes. */
  float arrived = smoothstep(0.0, 1.0, uDevelop * 1.8 - light * 0.45 - noise(vUv * uShape * 3.0 + 7.0) * 0.35);
  vec3 early = vec3(dot(color, LIGHT)) * vec3(1.04, 0.97, 0.86) + 0.05;
  color = mix(early, color, smoothstep(0.35, 1.0, uDevelop));
  outColor = vec4(mix(BLANK, color, arrived), 1.0);
}`;

export interface PrintView {
  film: number;
  /** The film being swiped in, and how much of the print it covers: from the right if positive, the left if not. */
  next: number;
  reveal: number;
  /** From an undeveloped print (0) to a finished one (1). */
  develop: number;
}

/** Small prints for choosing a film, side by side in one picture. */
export const SAMPLE = 132;

export class Darkroom {
  private program: Program;
  private sheet: Geometry;
  private texture: WebGLTexture;

  constructor(
    private gl: ExpoWebGLRenderingContext,
    source: TexImageSource,
    private picture: Picture,
  ) {
    this.program = createProgram(gl, VERTEX, FRAGMENT);
    this.sheet = createGeometry(
      gl,
      this.program,
      [{ name: 'aPosition', size: 2, data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]) }],
      null,
      gl.TRIANGLE_STRIP,
    );
    this.texture = createImageTexture(gl, source);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
  }

  private draw(film: number, develop: number) {
    const { program, picture } = this;
    const { saturation, contrast, vignette, grain, gamma, shadows, highlights } = FILMS[film];
    program.use();
    program.texture('uPhoto', this.texture, 0);
    program.set('uShape', 1, picture.height / picture.width);
    program.set('uSaturation', saturation);
    program.set('uContrast', contrast);
    program.set('uVignette', vignette);
    program.set('uGrain', grain);
    program.set('uGamma', ...gamma);
    program.set('uShadows', ...shadows);
    program.set('uHighlights', ...highlights);
    program.set('uDevelop', develop);
    this.sheet.draw();
  }

  show({ film, next, reveal, develop }: PrintView) {
    const { gl } = this;
    const [width, height] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    gl.viewport(0, 0, width, height);
    this.draw(film, develop);
    const covered = Math.round(Math.abs(reveal) * width);
    if (covered > 0) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(reveal > 0 ? width - covered : 0, 0, covered, height);
      this.draw(next, develop);
      gl.disable(gl.SCISSOR_TEST);
    }
    gl.endFrameEXP();
  }

  /** The finished photo on this film, as a new temporary file. */
  print(film: number): Promise<string> {
    const { width, height } = this.picture;
    return this.expose(width, height, () => {
      this.gl.viewport(0, 0, width, height);
      this.draw(film, 1);
    });
  }

  /** One small square for each film, in order. */
  samples(): Promise<string> {
    const { gl, picture } = this;
    // Larger than its square on the longer side, so that the middle of the photo fills it.
    const scale = SAMPLE / Math.min(picture.width, picture.height);
    const [width, height] = [Math.round(picture.width * scale), Math.round(picture.height * scale)];
    return this.expose(SAMPLE * FILMS.length, SAMPLE, () => {
      gl.enable(gl.SCISSOR_TEST);
      FILMS.forEach((_, film) => {
        gl.scissor(film * SAMPLE, 0, SAMPLE, SAMPLE);
        gl.viewport(film * SAMPLE - (width - SAMPLE) / 2, -(height - SAMPLE) / 2, width, height);
        this.draw(film, 1);
      });
      gl.disable(gl.SCISSOR_TEST);
    });
  }

  private async expose(width: number, height: number, draw: () => void): Promise<string> {
    const { gl } = this;
    const target = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const framebuffer = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    try {
      draw();
      if (Platform.OS === 'web') return readOnWeb(gl, width, height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const rect = { x: 0, y: 0, width, height };
      const { localUri } = await GLView.takeSnapshotAsync(gl, { framebuffer, rect, format: 'jpeg', compress: 0.9 });
      return localUri.startsWith('file://') ? localUri : `file://${localUri}`;
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(target);
    }
  }
}

/** The browser build's snapshot cannot read a framebuffer, so its pixels are copied out here. */
function readOnWeb(gl: WebGL2RenderingContext, width: number, height: number): string {
  const pixels = new Uint8ClampedArray(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  // Rows come from the bottom up.
  for (let y = 0; y < height; y++) {
    const row = pixels.slice(y * width * 4, (y + 1) * width * 4);
    context.putImageData(new ImageData(row, width, 1), 0, height - 1 - y);
  }
  return canvas.toDataURL('image/jpeg', 0.9);
}

/** Hands a picture file to `createImageTexture` in the form each platform reads. */
export async function loadPicture({ uri, width, height }: Picture): Promise<TexImageSource> {
  if (Platform.OS !== 'web') return { localUri: uri, width, height } as unknown as TexImageSource;
  const image = new window.Image();
  image.src = uri;
  await image.decode();
  return image;
}
