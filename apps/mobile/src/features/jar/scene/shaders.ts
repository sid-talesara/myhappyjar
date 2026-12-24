/** GLSL ES 3.00 programs for the jar scene. uDusk goes from daylight (0) to the dimmed ritual (1). */
import { FOLD_GLSL, SHEET } from './fold';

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

/** The room the glass and brass reflect: a tall paned window on the left, a softer one on the right. */
const ROOM = `
float pane(vec2 p, vec2 size, float soft) {
  vec2 d = abs(p) - size;
  return ramp(soft, -soft, max(d.x, d.y));
}
vec3 room(vec3 d) {
  vec3 base = mix(vec3(0.60, 0.50, 0.40), vec3(1.0, 0.96, 0.90), ramp(-0.5, 0.9, d.y));
  base = mix(base, vec3(0.16, 0.12, 0.09) + 0.14 * max(d.y, 0.0), uDusk);
  float az = atan(d.x, d.z);
  vec2 left = vec2(az + 0.98, d.y - 0.26);
  float window = pane(left, vec2(0.23, 0.36), 0.025);
  window *= 1.0 - 0.75 * pane(left, vec2(0.012, 0.5), 0.012);
  window *= 1.0 - 0.75 * pane(left - vec2(0.0, 0.03), vec2(0.4, 0.014), 0.012);
  float strip = pane(vec2(az - 1.35, d.y - 0.12), vec2(0.07, 0.42), 0.05);
  vec3 light = mix(vec3(1.0, 0.98, 0.94), vec3(1.0, 0.86, 0.66), uDusk);
  return base + light * (window * 1.5 + strip * 0.9);
}
`;

const PAPER_LIGHT = `
const vec3 KEY = vec3(-0.46, 0.68, 0.57);
float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
/* occlusion: xyz points toward the neighbours pressing on this note, w is how many there are. */
vec3 lightPaper(vec3 color, vec3 n, vec4 occlusion, float y, vec3 toEye) {
  float key = dot(n, KEY);
  float direct = ramp(-0.35, 1.0, key);
  float covered = clamp(occlusion.w * 0.42 + dot(occlusion.xyz, n) * 0.62, 0.0, 1.0);
  float shadowed = clamp(dot(occlusion.xyz, KEY) * 0.75 + occlusion.w * 0.12, 0.0, 0.8);
  float open = 1.0 - covered * 0.6;
  vec3 sky = mix(vec3(0.68, 0.62, 0.58), vec3(0.77, 0.76, 0.75), n.y * 0.5 + 0.5);
  vec3 sun = vec3(0.36, 0.34, 0.30) * direct * (1.0 - shadowed);
  vec3 day = color * (sky * open + sun);
  /* Under the lamp the eye still reads pale blue paper as blue, so deepen the tint to match. */
  vec3 tinted = max(mix(vec3(dot(color, vec3(0.30, 0.59, 0.11))), color, 1.4), 0.0);
  vec3 lamp = tinted * (vec3(0.49, 0.46, 0.44) * open + vec3(0.51, 0.485, 0.45) * direct * (1.0 - shadowed));
  /* Paper lets a little light through, so shaded paper stays warm and saturated. */
  vec3 glow = color * color * vec3(0.05, 0.03, 0.02) * (1.0 - covered * 0.5);
  float rim = pow(1.0 - abs(dot(n, toEye)), 4.0) * 0.06;
  return mix(day, lamp, uDusk) + glow + rim * open;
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
  float pool = ramp(1.0, 0.1, d);
  vec3 day = vec3(0.9608, 0.9412, 0.9098) - vec3(0.060, 0.072, 0.092) * pool;
  vec3 night = mix(vec3(0.125, 0.098, 0.078), vec3(0.30, 0.225, 0.165), exp(-d * d * 0.35));
  float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 255.0;
  color = vec4(mix(day, night, uDusk) + dither, 1.0);
}`,
};

/** The jar's shadow on the table, with the light it focuses beside it. */
export const TABLE = {
  vertex: `${HEADER}
${CAMERA}
in vec2 aPoint;
out vec2 vPlace;
void main() {
  vPlace = aPoint * vec2(2.6, 1.7);
  gl_Position = uViewProjection * vec4(vPlace.x, 0.0, vPlace.y, 1.0);
}`,
  fragment: `${HEADER}
${CAMERA}
uniform float uSpread;
in vec2 vPlace;
out vec4 color;
void main() {
  float contact = ramp(1.12, 0.84, length(vPlace)) * 0.17;
  vec2 thrown = vec2(vPlace.x - 0.42 , vPlace.y + 0.12) / vec2(1.55, 1.1);
  float soft = exp(-dot(thrown, thrown) * 2.6) * 0.26;
  float edge = ramp(uSpread, uSpread * 0.7, abs(vPlace.x)) * ramp(1.7, 1.0, abs(vPlace.y));
  float shade = max(contact, soft) * edge;
  vec2 focus = (vPlace - vec2(1.2, 0.42)) / vec2(0.24, 0.26);
  float caustic = exp(-dot(focus, focus) * 1.8) * mix(0.11, 0.13, uDusk) * edge;
  vec3 tint = mix(vec3(0.24, 0.17, 0.11), vec3(0.05, 0.035, 0.025), uDusk);
  float alpha = shade * mix(1.0, 1.8, uDusk) * (1.0 - caustic * 1.6);
  color = vec4(tint * alpha + vec3(1.0, 0.84, 0.6) * caustic * 0.5, alpha);
}`,
};

export const GLASS = {
  vertex: `${HEADER}
${CAMERA}
in vec3 aPosition;
in vec3 aNormal;
out vec3 vPosition;
out vec3 vNormal;
void main() {
  vPosition = aPosition;
  vNormal = aNormal;
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`,
  fragment: `${HEADER}
${CAMERA}
${ROOM}
uniform float uStrength;
in vec3 vPosition;
in vec3 vNormal;
out vec4 color;
void main() {
  vec3 toEye = normalize(uEye - vPosition);
  vec3 n = normalize(vNormal);
  if (dot(n, toEye) < 0.0) n = -n;
  float facing = dot(n, toEye);
  float grazing = 1.0 - facing;
  float fresnel = 0.05 + 0.95 * pow(grazing, 4.0);
  vec3 reflected = room(reflect(-toEye, n));
  float window = max(0.0, max(reflected.r, max(reflected.g, reflected.b)) - 1.0);
  /* Seen edge-on the light travels through far more glass, which darkens the outline. */
  float outline = ramp(0.62, 1.0, grazing);
  float body = 0.025 + 0.5 * outline * outline;
  vec3 tint = mix(vec3(0.40, 0.37, 0.30), vec3(0.78, 0.66, 0.50), uDusk);
  float shine = fresnel * mix(0.34, 0.75, uDusk) + window * mix(0.42, 0.34, uDusk);
  float alpha = clamp((body + shine * 0.75) * uStrength, 0.0, 1.0);
  color = vec4((tint * body + min(reflected, vec3(1.15)) * shine) * uStrength, alpha);
}`,
};

/** Everything solid that is not paper: the brass lid and the twine. */
export const SOLID = {
  vertex: `${HEADER}
${CAMERA}
${ROTATE}
uniform vec3 uOffset;
uniform vec3 uPivot;
uniform vec4 uTurn;
in vec3 aPosition;
in vec3 aNormal;
out vec3 vPosition;
out vec3 vLocal;
out vec3 vNormal;
void main() {
  vLocal = aPosition;
  vPosition = rotateBy(uTurn, aPosition - uPivot) + uPivot + uOffset;
  vNormal = aNormal;
  gl_Position = uViewProjection * vec4(vPosition, 1.0);
}`,
  brass: `${HEADER}
${CAMERA}
${ROTATE}
${ROOM}
uniform vec4 uTurn;
in vec3 vPosition;
in vec3 vLocal;
in vec3 vNormal;
out vec4 color;
void main() {
  vec3 local = normalize(vNormal);
  float angle = atan(vLocal.x, vLocal.z);
  float side = ramp(0.6, 0.95, length(local.xz));
  float band = side * ramp(0.07, 0.09, vLocal.y) * ramp(0.315, 0.29, vLocal.y);
  /* Knurling: narrow grooves pressed into the rim. */
  float groove = sin(angle * 84.0);
  vec3 tangent = vec3(cos(angle), 0.0, -sin(angle));
  local = normalize(local + tangent * groove * 0.42 * band);
  vec3 n = rotateBy(uTurn, local);
  if (!gl_FrontFacing) n = -n;
  vec3 toEye = normalize(uEye - vPosition);
  float brushed = grainless(vLocal);
  vec3 reflected = room(normalize(reflect(-toEye, n) + vec3(0.0, brushed * 0.05, 0.0)));
  float key = max(dot(n, vec3(-0.46, 0.68, 0.57)), 0.0);
  vec3 metal = mix(vec3(0.72, 0.52, 0.29), vec3(0.98, 0.84, 0.60), pow(1.0 - max(dot(n, toEye), 0.0), 3.0));
  vec3 lit = metal * (min(reflected, vec3(1.9)) * 0.66 + key * mix(0.38, 0.52, uDusk) + mix(0.10, 0.10, uDusk));
  lit *= 1.0 - 0.28 * band * ramp(0.2, -0.9, groove);
  lit *= mix(0.62, 1.0, ramp(0.0, 0.08, vLocal.y));
  if (!gl_FrontFacing) lit *= 0.4;
  color = vec4(lit, 1.0);
}`.replace('void main()', 'float grainless(vec3 p) { return sin(length(p.xz) * 420.0) * step(0.34, p.y); }\nvoid main()'),
  twine: `${HEADER}
${CAMERA}
in vec3 vPosition;
in vec3 vLocal;
in vec3 vNormal;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal);
  float angle = atan(vLocal.x, vLocal.z);
  float strand = 0.5 + 0.5 * sin(angle * 90.0 + vLocal.y * 130.0);
  float light = 0.5 + 0.5 * dot(n, vec3(-0.46, 0.68, 0.57));
  vec3 fibre = mix(vec3(0.50, 0.36, 0.22), vec3(0.86, 0.72, 0.52), strand);
  color = vec4(fibre * mix(0.45 + 0.65 * light, 0.12 + 0.62 * light, uDusk), 1.0);
}`,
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
uniform vec2 uSize;
uniform vec4 uDigits;
uniform sampler2D uAtlas;
in vec2 vPlace;
out vec4 color;
void main() {
  vec2 halfSize = uSize * 0.5;
  vec2 corner = halfSize - abs(vPlace);
  if (vPlace.y > 0.0 && corner.x + corner.y < 0.13) discard;
  float hole = length(vPlace - vec2(0.0, halfSize.y - 0.075));
  if (hole < 0.022) discard;
  vec3 paper = vec3(0.975, 0.945, 0.885);
  paper = mix(paper, vec3(0.70, 0.50, 0.30), ramp(0.042, 0.034, hole));
  float border = min(corner.x, corner.y);
  if (vPlace.y > 0.0) border = min(border, (corner.x + corner.y - 0.13) * 0.7);
  paper *= 1.0 - 0.16 * ramp(0.012, 0.0, border);
  float line = ramp(0.004, 0.0, abs(border - 0.026));
  paper = mix(paper, vec3(0.77, 0.40, 0.23), line * 0.55);
  vec2 cell = vec2((vPlace.x + 0.17) / 0.085, (vPlace.y + 0.135) / 0.15);
  if (gl_FrontFacing && uDigits.x >= 0.0 && cell.x >= 0.0 && cell.x < 4.0 && cell.y >= 0.0 && cell.y <= 1.0) {
    int column = int(cell.x);
    float digit = column == 0 ? uDigits.x : column == 1 ? uDigits.y : column == 2 ? uDigits.z : uDigits.w;
    float ink = texture(uAtlas, vec2((digit + fract(cell.x)) / 10.0, 1.0 - cell.y)).r;
    paper = mix(paper, vec3(0.17, 0.14, 0.10), ink * 0.9);
  }
  if (!gl_FrontFacing) {
    /* The back is stamped with a small heart. */
    vec2 p = vec2(abs(vPlace.x), vPlace.y + 0.125) / 0.115;
    float heart = p.x + p.y > 1.0
      ? length(p - vec2(0.25, 0.75)) - 0.35355
      : sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
    paper = mix(paper, vec3(0.77, 0.40, 0.23), ramp(0.02, -0.02, heart) * 0.85);
  }
  float facing = gl_FrontFacing ? 1.0 : 0.86;
  color = vec4(paper * facing * mix(0.98, 0.72, uDusk), 1.0);
}`,
};

/** The resting notes, all drawn together. */
export const NOTES = {
  vertex: `${HEADER}
${CAMERA}
${ROTATE}
uniform float uSpin;
uniform vec4 uNudge; /* where the newest note landed, and how hard it is still pushing */
in vec3 aPosition;
in vec3 aNormal;
in vec3 iPlace;
in vec4 iTurn;
in vec3 iColor;
in vec4 iOcclusion;
out vec3 vNormal;
out vec3 vColor;
out vec4 vOcclusion;
out vec3 vPosition;
out vec2 vSheet;
vec3 spin(vec3 v) { float c = cos(uSpin), s = sin(uSpin); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
void main() {
  vec3 place = iPlace;
  vec3 away = iPlace - uNudge.xyz;
  float near = exp(-dot(away, away) * 9.0) * uNudge.w;
  place += (normalize(away + vec3(0.0, 0.001, 0.0)) * vec3(0.5, 0.2, 0.5) - vec3(0.0, 0.8, 0.0)) * near;
  vPosition = spin(rotateBy(iTurn, aPosition) + place);
  vNormal = spin(rotateBy(iTurn, aNormal));
  vColor = iColor;
  vOcclusion = vec4(spin(iOcclusion.xyz), iOcclusion.w);
  vSheet = aPosition.xy;
  gl_Position = uViewProjection * vec4(vPosition, 1.0);
}`,
  fragment: `${HEADER}
${CAMERA}
${PAPER_LIGHT}
in vec3 vNormal;
in vec3 vColor;
in vec4 vOcclusion;
in vec3 vPosition;
in vec2 vSheet;
out vec4 color;
void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 paper = vColor * (0.985 + 0.03 * grain(vSheet * 260.0));
  vec3 lit = lightPaper(paper, n, vOcclusion, vPosition.y, normalize(uEye - vPosition));
  color = vec4(lit, 1.0);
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
out vec3 vPosition;
void main() {
  vSheet = aPoint;
  const float e = 0.0015;
  vec3 p = foldPoint(aPoint);
  vec3 u = foldPoint(aPoint + vec2(e, 0.0)) - foldPoint(aPoint - vec2(e, 0.0));
  vec3 v = foldPoint(aPoint + vec2(0.0, e)) - foldPoint(aPoint - vec2(0.0, e));
  vNormal = rotateBy(uTurn, normalize(cross(u, v)));
  vPosition = rotateBy(uTurn, vec3(p.xy * uScale, p.z)) + uOffset;
  gl_Position = uViewProjection * vec4(vPosition, 1.0);
}`,
  fragment: `${HEADER}
${CAMERA}
${PAPER_LIGHT}
uniform vec3 uFold;
uniform vec3 uColor;
uniform vec4 uOcclusion;
uniform sampler2D uWriting;
uniform float uHasWriting;
uniform float uLit;
in vec2 vSheet;
in vec3 vNormal;
in vec3 vPosition;
out vec4 color;
float creaseAt(float distance, float pressed) { return ramp(0.012, 0.0, abs(distance)) * pressed; }
void main() {
  vec3 n = normalize(vNormal);
  vec3 paper = uColor * (0.985 + 0.03 * grain(vSheet * 260.0));
  vec2 uv = vSheet / vec2(${SHEET.width.toFixed(4)}, ${SHEET.height.toFixed(4)}) + 0.5;
  vec3 flatColor = paper;
  if (gl_FrontFacing) {
    if (uHasWriting > 0.5) {
      paper = texture(uWriting, vec2(uv.x, 1.0 - uv.y)).rgb;
      flatColor = paper;
    } else {
      float row = (1.0 - uv.y - 0.08) / 0.157;
      float rule = ramp(0.03, 0.0, abs(fract(row + 0.5) - 0.5)) * step(0.5, row) * step(row, 5.5);
      paper *= 1.0 - 0.09 * rule * step(0.045, uv.x) * step(uv.x, 0.955);
    }
  } else {
    n = -n;
  }
  float third = ${(SHEET.width / 6).toFixed(5)};
  float creases = creaseAt(vSheet.y, uFold.x) + creaseAt(vSheet.x + third, uFold.y) + creaseAt(vSheet.x - third, uFold.z);
  vec3 lit = lightPaper(paper, n, uOcclusion, vPosition.y, normalize(uEye - vPosition));
  lit *= 1.0 - 0.10 * min(creases, 1.0);
  color = vec4(mix(flatColor, lit, uLit), 1.0);
}`,
};

/** Warm motes that drift up out of the jar when a note lands. */
export const MOTES = {
  vertex: `${HEADER}
${CAMERA}
uniform float uAge;
uniform vec3 uOrigin;
uniform float uPixels;
in vec4 aSeed;
out float vGlow;
void main() {
  float age = clamp(uAge * (0.75 + aSeed.w * 0.5) - aSeed.z * 0.18, 0.0, 1.0);
  float angle = aSeed.x * 6.2831 + age * (1.5 + aSeed.y * 2.0);
  float reach = 0.24 + 0.36 * aSeed.y * ramp(0.0, 0.5, age);
  vec3 p = uOrigin + vec3(cos(angle) * reach, age * (0.7 + 1.5 * aSeed.z), sin(angle) * reach);
  vGlow = ramp(0.0, 0.12, age) * ramp(1.0, 0.45, age) * uDusk;
  gl_Position = uViewProjection * vec4(p, 1.0);
  gl_PointSize = uPixels * (0.03 + 0.05 * aSeed.w);
}`,
  fragment: `${HEADER}
in float vGlow;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float glow = (exp(-d * d * 9.0) + 0.25 * ramp(1.0, 0.0, d)) * vGlow;
  color = vec4(vec3(1.0, 0.82, 0.52) * glow, 0.0);
}`,
};
