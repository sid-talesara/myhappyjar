/** A thin layer over WebGL 2, which both expo-gl and browsers provide. */

export type GL = WebGL2RenderingContext;

export interface Program {
  use(): void;
  set(name: string, ...values: number[]): void;
  matrix(name: string, value: Float32Array): void;
  texture(name: string, texture: WebGLTexture, unit: number): void;
  attribute(name: string): number;
}

export function createProgram(gl: GL, vertex: string, fragment: string): Program {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(`Jar shader failed to compile: ${gl.getShaderInfoLog(shader)}`);
    }
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Jar program failed to link: ${gl.getProgramInfoLog(program)}`);
  }

  const locations = new Map<string, WebGLUniformLocation | null>();
  const locate = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name)!;
  };
  return {
    use: () => gl.useProgram(program),
    set(name, ...v) {
      const at = locate(name);
      if (!at) return;
      if (v.length === 1) gl.uniform1f(at, v[0]);
      else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]);
      else gl.uniform4f(at, v[0], v[1], v[2], v[3]);
    },
    matrix: (name, value) => gl.uniformMatrix4fv(locate(name), false, value),
    texture(name, texture, unit) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(locate(name), unit);
    },
    attribute: (name) => gl.getAttribLocation(program, name),
  };
}

export interface Attribute {
  name: string;
  size: number;
  data: Float32Array;
  /** True when the value belongs to a whole instance rather than a vertex. */
  perInstance?: boolean;
}

export interface Geometry {
  draw(instances?: number): void;
  update(name: string, data: Float32Array): void;
}

export function createGeometry(
  gl: GL,
  program: Program,
  attributes: Attribute[],
  indices: Uint16Array | null,
  mode: number = gl.TRIANGLES,
): Geometry {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffers = new Map<string, WebGLBuffer>();
  for (const { name, size, data, perInstance } of attributes) {
    const location = program.attribute(name);
    if (location < 0) continue;
    const buffer = gl.createBuffer()!;
    buffers.set(name, buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, perInstance ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    if (perInstance) gl.vertexAttribDivisor(location, 1);
  }
  if (indices) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  const vertexCount = attributes[0].data.length / attributes[0].size;

  return {
    draw(instances) {
      gl.bindVertexArray(vao);
      if (!indices && instances !== undefined) gl.drawArraysInstanced(mode, 0, vertexCount, instances);
      else if (!indices) gl.drawArrays(mode, 0, vertexCount);
      else if (instances === undefined) gl.drawElements(mode, indices.length, gl.UNSIGNED_SHORT, 0);
      else gl.drawElementsInstanced(mode, indices.length, gl.UNSIGNED_SHORT, 0, instances);
      gl.bindVertexArray(null);
    },
    update(name, data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.get(name)!);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    },
  };
}

function finishTexture(gl: GL) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

export function createDataTexture(gl: GL, width: number, height: number, rgba: Uint8Array): WebGLTexture {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
  finishTexture(gl);
  return texture;
}

/** `source` is an image element in a browser, or `{ localUri }` in expo-gl. */
export function createImageTexture(gl: GL, source: TexImageSource): WebGLTexture {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  finishTexture(gl);
  // Handwriting is shown much smaller than it was photographed, and breaks up without this.
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}
