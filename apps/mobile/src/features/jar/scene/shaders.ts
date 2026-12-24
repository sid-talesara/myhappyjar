/** GLSL ES 3.00 programs for the jar scene. uDusk goes from daylight (0) to lamplight (1). */
import { FOLD_GLSL, SHEET } from './fold';
import { CELL_REACH, SHAPE_COUNT } from './shapes';

/** Height of the name's picture for a width of one. */
export const NAME_SHAPE = 0.36;

const HEADER = `#version 300 es
precision highp float;
precision highp int;
/* smoothstep, but also defined when the edges run downwards. */
float ramp(float from, float to, float x) {
  float t = clamp((x - from) / (to - from), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
`;

const CAMERA = `
uniform mat4 uViewProjection;
uniform vec3 uEye;
uniform float uDusk;
`;

const ROTATE = `
vec3 rotateBy(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;

/** Paper colored in with a pencil: flat color, hatched where it is in shade, and an ink edge. */
const DRAWN_PAPER = `
const vec3 KEY = vec3(-0.46, 0.68, 0.57);
const vec3 INK = vec3(0.17, 0.137, 0.10);
float wander(float t, float seed) {
  return (sin(t * 1.7 + seed * 12.9) + sin(t * 0.73 + seed * 4.1) + 0.6 * sin(t * 3.1 + seed * 7.7)) / 2.6;
}
/* A line of the given half width where distance is zero, smooth at any size. */
float stroke(float distance, float halfWidth) {
  float soft = fwidth(distance);
  return 1.0 - smoothstep(halfWidth - soft, halfWidth + soft, distance);
}
vec3 colorIn(vec3 paper, vec2 place, float shade) {
  const float gap = 0.030;
  vec3 pencil = paper * paper * vec3(0.86, 0.80, 0.80);
  float across = place.x + place.y * 0.7 + wander(place.y * 40.0, 1.0) * gap * 0.18;
  float hatch = stroke(abs(fract(across / gap) - 0.5) * gap, gap * (0.10 + 0.14 * shade));
  /* From far away the lines would shimmer, so they give way to a plain tone. */
  float clear = 1.0 - smoothstep(0.25, 0.6, fwidth(across) / gap);
  return mix(paper, pencil, shade * (0.2 + mix(0.22, hatch * 0.72, clear)));
}
`;

export const BACKDROP = {
  vertex: `${HEADER}
in vec2 aPoint;
out vec2 vScreen;
void main() { vScreen = aPoint; gl_Position = vec4(aPoint, 0.999, 1.0); }`,
  fragment: `${HEADER}
in vec2 vScreen;
uniform float uDusk;
uniform vec2 uCenter;
uniform vec2 uReach;
out vec4 color;
void main() {
  float d = length((vScreen - uCenter) / uReach);
  vec3 day = vec3(0.9608, 0.9412, 0.9098);
  vec3 night = mix(vec3(0.125, 0.098, 0.078), vec3(0.235, 0.182, 0.138), exp(-d * d * 0.35));
  float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 255.0;
  color = vec4(mix(day, night, uDusk) + dither, 1.0);
}`,
};

/** Pen strokes and flat color, already laid out in screen points. */
export const INK = {
  vertex: `${HEADER}
uniform vec2 uView;
in vec2 aPoint;
in vec4 aColor;
out vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = vec4(aPoint.x / uView.x * 2.0 - 1.0, 1.0 - aPoint.y / uView.y * 2.0, 0.0, 1.0);
}`,
  fragment: `${HEADER}
in vec4 vColor;
out vec4 color;
void main() { color = vColor; }`,
};

/** The paper tag hanging from the twine, stamped with the year. */
export const LABEL = {
  vertex: `${HEADER}
${CAMERA}
${ROTATE}
uniform vec4 uTurn;
uniform vec3 uOffset;
uniform vec2 uSize;
in vec2 aPoint;
out vec2 vPlace;
void main() {
  vPlace = aPoint * uSize * 0.5;
  /* Hangs from its hole, following the curve of the shoulder a little. */
  vec3 local = vec3(vPlace.x, vPlace.y - uSize.y * 0.5, -0.05 * aPoint.x * aPoint.x);
  gl_Position = uViewProjection * vec4(rotateBy(uTurn, local) + uOffset, 1.0);
}`,
  fragment: `${HEADER}
${CAMERA}
${DRAWN_PAPER}
uniform vec2 uSize;
uniform vec4 uDigits;
uniform sampler2D uAtlas;
uniform sampler2D uName;
uniform float uHasName;
in vec2 vPlace;
out vec4 color;
void main() {
  vec2 halfSize = uSize * 0.5;
  vec2 corner = halfSize - abs(vPlace) + 0.004 * vec2(wander(vPlace.y * 24.0, 2.0), wander(vPlace.x * 24.0, 5.0));
  float cut = corner.x + corner.y - uSize.x * 0.3;
  if (vPlace.y > 0.0 && cut < 0.0) discard;
  float hole = length(vPlace - vec2(0.0, halfSize.y - uSize.y * 0.15));
  if (hole < 0.026) discard;
  vec3 paper = vec3(0.985, 0.955, 0.895);
  float edge = min(corner.x, corner.y);
  if (vPlace.y > 0.0) edge = min(edge, cut * 0.7);
  paper = mix(paper, vec3(0.77, 0.40, 0.23), stroke(abs(hole - 0.042), 0.007));
  if (gl_FrontFacing) {
    /* The year sits in the middle, or below the owner's name once there is one. */
    float tall = uHasName > 0.5 ? 0.115 : 0.185;
    vec2 cell = vec2(vPlace.x / (tall * 0.57) + 2.0, (vPlace.y + (uHasName > 0.5 ? 0.245 : 0.175)) / tall);
    if (uDigits.x >= 0.0 && cell.x >= 0.0 && cell.x < 4.0 && cell.y >= 0.0 && cell.y <= 1.0) {
      int column = int(cell.x);
      float digit = column == 0 ? uDigits.x : column == 1 ? uDigits.y : column == 2 ? uDigits.z : uDigits.w;
      float written = texture(uAtlas, vec2((digit + fract(cell.x)) / 10.0, 1.0 - cell.y)).r;
      paper = mix(paper, INK, written * (uHasName > 0.5 ? 0.6 : 0.9));
    }
    vec2 line = vec2(vPlace.x / (uSize.x * 0.9) + 0.5, (vPlace.y + 0.125) / (uSize.x * 0.9 * ${NAME_SHAPE.toFixed(3)}));
    /* Read outside the condition, because the size to read it at is unknown along the edge of one. */
    float name = texture(uName, vec2(line.x, 1.0 - line.y)).g;
    if (uHasName > 0.5 && line.x > 0.0 && line.x < 1.0 && line.y > 0.0 && line.y < 1.0) {
      paper = mix(INK, paper, name);
    }
  } else {
    /* The back has a small heart, drawn in crayon. */
    vec2 p = vec2(abs(vPlace.x), vPlace.y + 0.15) / 0.14;
    float heart = p.x + p.y > 1.0
      ? length(p - vec2(0.25, 0.75)) - 0.35355
      : sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
    paper = mix(paper, colorIn(vec3(0.86, 0.50, 0.36), vPlace, 0.6), ramp(0.04, -0.04, heart + 0.05 * wander(vPlace.y * 40.0, 3.0)));
    paper *= 0.96;
  }
  color = vec4(mix(paper, INK, stroke(edge, 0.009) * 0.92) * mix(1.0, 0.95, uDusk), 1.0);
}`,
};

/** The resting notes, all drawn together. */
export const NOTES = {
  vertex: `${HEADER}
uniform mat4 uViewProjection;
uniform float uSpin;
in vec2 aPoint;
in vec4 iPlace; /* its middle, and its radius */
in vec3 iLook; /* which shape, how far it is rolled over, and how much it catches the eye */
out vec2 vCell;
out vec2 vShadow;
out float vShape;
out float vNear;
void main() {
  /* A shape seen a little from the side is narrower, which is what makes the pile turn. */
  float side = iPlace.x / 0.95;
  float narrow = (1.0 - 0.2 * side * side) * mix(0.8, 1.0, abs(cos(uSpin * 0.5 + iLook.y * 3.0)));
  float c = cos(iLook.y), s = sin(iLook.y);
  vec2 corner = aPoint * ${CELL_REACH.toFixed(2)};
  vec2 rolled = vec2((c * corner.x - s * corner.y) * narrow, s * corner.x + c * corner.y);
  vCell = aPoint;
  vShadow = vec2(c * -0.07 + s * 0.16, -s * -0.07 + c * 0.16);
  vShape = iLook.x;
  vNear = max(iLook.z, ramp(-0.75, 0.6, iPlace.z));
  gl_Position = uViewProjection * vec4(iPlace.xyz + vec3(rolled, 0.0) * iPlace.w, 1.0);
}`,
  fragment: `${HEADER}
uniform sampler2D uShapes;
uniform float uDusk;
in vec2 vCell;
in vec2 vShadow;
in float vShape;
in float vNear;
out vec4 color;
vec4 shapeAt(vec2 p) {
  vec2 inside = step(abs(p), vec2(0.985));
  return texture(uShapes, vec2((vShape + 0.5 + p.x * 0.5) / ${SHAPE_COUNT.toFixed(1)}, 0.5 + p.y * 0.5)) * inside.x * inside.y;
}
void main() {
  vec4 drawn = shapeAt(vCell);
  /* Further back the ink is lighter and the paper a shade deeper, as if drawn with less care. */
  float ink = 1.0 - ramp(0.2, 0.5, dot(drawn.rgb, vec3(0.30, 0.59, 0.11)) / max(drawn.a, 0.01));
  vec3 far = mix(drawn.rgb * vec3(0.86, 0.83, 0.84), vec3(0.42, 0.34, 0.28) * drawn.a, ink);
  drawn.rgb = mix(far, drawn.rgb, vNear) * mix(1.0, 0.95, uDusk);
  float shadow = shapeAt(vCell + vShadow).a * 0.2 * (1.0 - drawn.a);
  color = vec4(drawn.rgb + vec3(0.17, 0.12, 0.08) * shadow, drawn.a + shadow);
}`,
};

/** The page being saved, folded live and carrying the user's own writing. */
export const PAGE = {
  vertex: `${HEADER}
${CAMERA}
${ROTATE}
${FOLD_GLSL}
uniform vec3 uOffset;
uniform vec4 uTurn;
uniform vec2 uScale;
in vec2 aPoint;
out vec2 vSheet;
out vec3 vNormal;
void main() {
  vSheet = aPoint;
  const float e = 0.0015;
  vec3 p = foldPoint(aPoint);
  vec3 u = foldPoint(aPoint + vec2(e, 0.0)) - foldPoint(aPoint - vec2(e, 0.0));
  vec3 v = foldPoint(aPoint + vec2(0.0, e)) - foldPoint(aPoint - vec2(0.0, e));
  vNormal = rotateBy(uTurn, normalize(cross(u, v)));
  vec3 place = rotateBy(uTurn, vec3(p.xy * uScale, p.z)) + uOffset;
  gl_Position = uViewProjection * vec4(place, 1.0);
}`,
  fragment: `${HEADER}
${CAMERA}
${DRAWN_PAPER}
uniform vec3 uFold;
uniform vec3 uColor;
uniform vec3 uGuide; /* which crease to press next, how strongly to show it, and time */
uniform sampler2D uWriting;
uniform float uHasWriting;
uniform float uLit;
in vec2 vSheet;
in vec3 vNormal;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal);
  vec3 paper = uColor;
  vec2 size = vec2(${SHEET.width.toFixed(4)}, ${SHEET.height.toFixed(4)});
  vec2 uv = vSheet / size + 0.5;
  if (!gl_FrontFacing) {
    n = -n;
  } else if (uHasWriting > 0.5) {
    paper = texture(uWriting, vec2(uv.x, 1.0 - uv.y)).rgb;
  } else {
    float row = (1.0 - uv.y - 0.08) / 0.157;
    float rule = ramp(0.03, 0.0, abs(fract(row + 0.5) - 0.5)) * step(0.5, row) * step(row, 5.5);
    paper *= 1.0 - 0.12 * rule * step(0.045, uv.x) * step(uv.x, 0.955);
  }
  float shade = clamp(0.62 - dot(n, KEY) * 0.75, 0.0, 1.0) * (gl_FrontFacing ? 0.6 : 1.0);
  vec3 drawn = colorIn(paper, vSheet, shade);
  vec2 edge = size * 0.5 - abs(vSheet) + 0.003 * vec2(wander(vSheet.y * 26.0, 2.0), wander(vSheet.x * 22.0, 5.0));
  float ink = stroke(min(edge.x, edge.y), 0.0075);
  float third = ${(SHEET.width / 6).toFixed(5)};
  vec3 crease = abs(vec3(vSheet.y, vSheet.x + third, vSheet.x - third));
  vec3 pressed = step(0.02, uFold) * vec3(stroke(crease.x, 0.003), stroke(crease.y, 0.003), stroke(crease.z, 0.003));
  ink = max(ink, 0.75 * max(pressed.x, max(pressed.y, pressed.z)));
  drawn = mix(drawn, INK, ink * 0.92);
  if (uGuide.y > 0.0) {
    /* The next crease glows in short dashes that move along it. */
    float away = uGuide.x < 0.5 ? crease.x : uGuide.x < 1.5 ? crease.y : crease.z;
    float along = uGuide.x < 0.5 ? vSheet.x : vSheet.y;
    float dash = ramp(0.32, 0.26, abs(fract(along / 0.062 - uGuide.z * 0.9) - 0.5));
    drawn = mix(drawn, vec3(0.93, 0.62, 0.30), exp(-away * away * 900.0) * 0.45 * uGuide.y);
    drawn = mix(drawn, vec3(0.77, 0.36, 0.16), stroke(away, 0.0055) * dash * uGuide.y);
  }
  color = vec4(mix(paper, drawn, uLit), 1.0);
}`,
};
