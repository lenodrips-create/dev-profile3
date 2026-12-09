"use client"

import * as React from "react"

/*
 * Glass Cube: a 2×2×2 cube of frosted glass standing on its corner above a round pedestal, lit from inside by soft
 * coloured light. Halves of it turn now and then; the camera flies around it by itself until someone drags, scrolls or
 * presses a key. Ray traced in one WebGL 2 shader (no three.js): exact hits on the eight small cubes, the glass's light
 * worked out per cube as a plain box, and a second pass that smooths only the pixels on edges. It keeps its frame rate
 * by lowering the resolution on a slow GPU, only when that really makes frames faster and never below 70%, and draws
 * nothing while it is off screen or the tab is hidden.
 *
 * Given `cycle`, it moves through ready colour sets by itself: each new set enters at one side of the cube and flows
 * across it as a soft-edged wave until the whole cube has changed.
 */

type Vec3 = [number, number, number]

/** Ready colour sets: the light inside, from the bottom corner to the top one, and the glass. */
export const GLASS_CUBE_PALETTES = {
  fire: { light: ["#e6264d", "#ff4d33", "#ff8c26", "#ffcc4d"], glass: "#ffe6db" },
  blue: { light: ["#1a2acc", "#2140f0", "#3366ff", "#5c8cff"], glass: "#ccd6f5" },
  violet: { light: ["#3030ff", "#4a3cff", "#6a4cff", "#8c6cff"], glass: "#d9d6f5" },
  sunset: { light: ["#4057ff", "#b84df2", "#ff5c80", "#ff8f38"], glass: "#edd6ff" },
  ocean: { light: ["#3340e6", "#338cff", "#33d9f2", "#73ffbf"], glass: "#d6edff" },
  lavender: { light: ["#734dff", "#a659ff", "#d980ff", "#ff99d9"], glass: "#ebdbff" },
  aurora: { light: ["#8040ff", "#3380ff", "#1ae6b3", "#80ff66"], glass: "#dbf5f2" },
  ice: { light: ["#5a78ff", "#8fb4ff", "#cfe6ff", "#ffffff"], glass: "#e8f0ff" },
} as const satisfies Record<string, { light: readonly [string, string, string, string]; glass: string }>

export type GlassCubePalette = keyof typeof GLASS_CUBE_PALETTES

export interface GlassCubeProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  /** A ready colour set. Default "fire". */
  palette?: GlassCubePalette
  /** Your own light colours, bottom corner to top: overrides the palette's. */
  lightColors?: [string, string, string, string]
  /** Your own glass colour: overrides the palette's. */
  glassColor?: string
  /**
   * Ready colour sets to move through by themselves, one after another and round again. Each new set flows across the
   * cube as a wave. Overrides palette, lightColors and glassColor. With reduced motion the sets change at once.
   */
  cycle?: GlassCubePalette[]
  /** Time from one colour change to the next, in ms. Default 5000. */
  cycleEvery?: number
  /** How long a colour wave takes to cross the whole cube, in ms. Default 2800. */
  waveDuration?: number
  /** 0 frosted, 1 clear. Default 0.52. */
  clarity?: number
  /** How bright the light inside is. Default 1.9. */
  glow?: number
  /** How strongly the light through the glass marks the pedestal, 0 to 1.6. Default 1. */
  shadow?: number
  /** Colour of that light: 0 the glass's, 1 the light inside's. Default 0.8. */
  shadowTint?: number
  /** The camera flies around and the halves turn. With reduced motion everything stays still. Default true. */
  autoplay?: boolean
  /** The camera flies around the cube by itself. False keeps it still while the cube goes on moving. Default true. */
  fly?: boolean
  /** Drag, pinch, arrow keys, + / − and Home move the camera. Default true. */
  interactive?: boolean
  /** The mouse wheel zooms. Set false when the cube sits in a scrolling page. Default true. */
  wheelZoom?: boolean
  /** Wheel, pinch and + / − zoom the camera. False keeps the camera at its distance; dragging still turns it. Default true. */
  zoom?: boolean
  /** Hold the camera at this distance from the cube, also while it flies around by itself (9.2 close up, 25 far). */
  distance?: number
  /** The light studio (default), the dark "dusk" one, or "auto" to follow the page's light or dark theme. */
  theme?: "light" | "dark" | "auto"
  /**
   * Words that stand in the room beside the cube as thin black solid type: to its left as first seen, staying where
   * they are as the camera goes round, so from behind they read mirrored. Set in the page's font.
   */
  caption?: string
  /** The caption's font weight. Default 450. */
  captionWeight?: number
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Shaders                                                                                                            */
/* ------------------------------------------------------------------------------------------------------------------ */

// shared by the picture and the light on the pedestal: the eight small cubes, a turning half, the light inside
const CUBE = /* glsl */ `
uniform vec3 uCube;
uniform mat3 uOrient;
uniform vec3 uMove;
uniform vec3 uColors[8];
uniform vec3 uLight;
uniform vec3 uGlowColors[8];
uniform float uGlowSize;

// the colour wave: the set being left (From) gives way to the new one along uWaveDir (cube frame); points behind the
// front uWaveEdge already wear the new colours, with uWaveSoft of blend either side of it
uniform vec3 uGlowFrom[8];
uniform vec3 uColorsFrom[8];
uniform vec3 uWaveDir;
uniform float uWaveEdge;
uniform float uWaveSoft;

const float PITCH = 0.96;
const float HALF = 0.45;
const float ROUND = 0.04;
const float REACH = 1.59;
const float IOR = 1.5;

// 0 where the old colours still are, 1 where the new ones have arrived
float waveAt(vec3 s) {
  return 1.0 - smoothstep(uWaveEdge - uWaveSoft, uWaveEdge + uWaveSoft, dot(s, uWaveDir));
}

vec3 turnAround(vec3 p, int axis, float angle) {
  float c = cos(angle), s = sin(angle);
  if (axis == 0) return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  if (axis == 1) return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}

vec3 toCube(vec3 p) { return transpose(uOrient) * (p - uCube); }
vec3 toCubeDir(vec3 d) { return transpose(uOrient) * d; }
vec3 fromCube(vec3 p) { return uOrient * p + uCube; }
vec3 fromCubeDir(vec3 d) { return uOrient * d; }

float roundedBox(vec3 p) {
  vec3 q = abs(p) - vec3(HALF - ROUND);
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - ROUND;
}

vec3 boxNormal(vec3 p) {
  vec3 q = abs(p) - vec3(HALF - ROUND);
  vec3 m = max(q, 0.0);
  if (dot(m, m) > 1e-12) return normalize(m) * sign(p);
  if (q.x > q.y && q.x > q.z) return vec3(sign(p.x), 0.0, 0.0);
  return q.y > q.z ? vec3(0.0, sign(p.y), 0.0) : vec3(0.0, 0.0, sign(p.z));
}

vec3 halfCell(vec3 q) {
  return vec3(q.x < 0.0 ? -0.5 : 0.5, q.y < 0.0 ? -0.5 : 0.5, q.z < 0.0 ? -0.5 : 0.5);
}

// the nearest small cube's own frame at q, and whether it belongs to the turning half
vec3 ownFrame(vec3 q, out bool turned) {
  int axis = int(uMove.x + 0.5);
  bool moving = uMove.x > -0.5;
  vec3 cell = halfCell(q);
  if (moving) cell[axis] = -0.5 * uMove.y;
  vec3 local = q - cell * PITCH;
  turned = false;
  if (moving) {
    vec3 r = turnAround(q, axis, -uMove.z);
    vec3 c = halfCell(r);
    c[axis] = 0.5 * uMove.y;
    vec3 other = r - c * PITCH;
    if (roundedBox(other) < roundedBox(local)) {
      local = other;
      turned = true;
    }
  }
  return local;
}

vec3 ownToCube(vec3 v, bool turned) {
  return turned ? turnAround(v, int(uMove.x + 0.5), uMove.z) : v;
}

// from inside a small cube (own frame) along d to its surface, as a plain box
float boxExit(vec3 l, vec3 d) {
  vec3 side = vec3(d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0);
  vec3 t = (HALF - l * side) / max(abs(d), vec3(1e-6));
  return max(min(t.x, min(t.y, t.z)), 0.0);
}

// where a ray from outside enters one small cube (own frame): the box exactly, the rounded edges by a few steps
float enterCube(vec3 o, vec3 d) {
  vec3 side = vec3(d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0);
  vec3 slow = max(abs(d), vec3(1e-6));
  vec3 near = (-HALF - o * side) / slow;
  vec3 far = (HALF - o * side) / slow;
  float enter = max(near.x, max(near.y, near.z));
  float leave = min(far.x, min(far.y, far.z));
  if (enter > leave || enter <= 0.0) return -1.0;
  vec3 p = abs(o + d * enter) - (HALF - ROUND);
  if ((p.x > 0.0 ? 1 : 0) + (p.y > 0.0 ? 1 : 0) + (p.z > 0.0 ? 1 : 0) < 2) return enter;
  float t = enter;
  for (int i = 0; i < 8; i++) {
    float s = roundedBox(o + d * t);
    if (s < 0.0002) return t;
    t += s;
    if (t > leave) return -1.0;
  }
  return t;
}

// the first small cube along a ray (cube frame): its distance or -1, and its cell
float hitCube(vec3 o, vec3 d, out float id) {
  id = -1.0;
  float b = dot(o, d);
  if (b * b - dot(o, o) + REACH * REACH < 0.0) return -1.0;
  int axis = int(uMove.x + 0.5);
  bool moving = uMove.x > -0.5;
  vec3 turnedO = moving ? turnAround(o, axis, -uMove.z) : o;
  vec3 turnedD = moving ? turnAround(d, axis, -uMove.z) : d;
  float best = 1e9;
  for (int i = 0; i < 8; i++) {
    vec3 cell = vec3(float(i / 4), float((i / 2) % 2), float(i % 2)) - 0.5;
    bool turning = moving && cell[axis] * uMove.y > 0.0;
    float t = enterCube((turning ? turnedO : o) - cell * PITCH, turning ? turnedD : d);
    if (t > 0.0 && t < best) {
      best = t;
      id = float(i);
    }
  }
  return id < 0.0 ? -1.0 : best;
}

vec3 glowPlace(int i) {
  return (vec3(float(i / 4), float((i / 2) % 2), float(i % 2)) - 0.5) * PITCH;
}

// the light inside in both colour sets: a soft glow in each of the eight places, which stay put while a half turns
// through them
void innerLights(vec3 s, out vec3 before, out vec3 after) {
  before = vec3(0.0);
  after = vec3(0.0);
  float k = 0.5 / (uGlowSize * uGlowSize);
  for (int i = 0; i < 8; i++) {
    vec3 d = s - glowPlace(i);
    float g = exp(-dot(d, d) * k);
    before += uGlowFrom[i] * g;
    after += uGlowColors[i] * g;
  }
}

// the light inside at a point, in whichever colours the wave has brought there
vec3 innerLight(vec3 s) {
  vec3 before, after;
  innerLights(s, before, after);
  return mix(before, after, waveAt(s));
}
`

// the round pedestal, drawn analytically
const STAGE = /* glsl */ `
const float STAGE_TOP = -1.06;
const float STAGE_SHOULDER = STAGE_TOP - 0.05;
const float STAGE_HEEL = STAGE_TOP - 0.55;
const float STAGE_BOTTOM = STAGE_TOP - 0.575;
const float STAGE_RADIUS = 2.42;
const float STAGE_TOP_RADIUS = 2.354;
const float STAGE_BOTTOM_RADIUS = 2.384;
const float STAGE_FLOOR = STAGE_BOTTOM - 0.004;

uniform vec3 uStageLow;
uniform vec3 uStageHigh;
uniform vec3 uStageLine;
uniform vec3 uStageShade;

vec3 stageTopLight(vec3 p, vec3 color);

struct StageHit {
  float depth;
  vec3 normal;
  bool isTop;
};

void stageDisk(vec3 origin, vec3 direction, float height, float radius, bool top, inout StageHit hit) {
  if (abs(direction.y) < 0.00001) return;
  float t = (height - origin.y) / direction.y;
  if (t <= 0.0 || t >= hit.depth) return;
  vec2 point = origin.xz + t * direction.xz;
  if (dot(point, point) > radius * radius) return;
  hit = StageHit(t, vec3(0.0, top ? 1.0 : -1.0, 0.0), top);
}

void stageSideHit(vec3 origin, vec3 direction, float t, vec2 heights, float slope, inout StageHit hit) {
  if (t <= 0.0 || t >= hit.depth) return;
  vec3 p = origin + t * direction;
  if (p.y < heights.x || p.y > heights.y) return;
  vec2 outward = normalize(p.xz);
  hit = StageHit(t, normalize(vec3(outward.x, -slope, outward.y)), false);
}

void stageSide(vec3 origin, vec3 direction, vec2 heights, vec2 radii, inout StageHit hit) {
  float slope = (radii.y - radii.x) / (heights.y - heights.x);
  float base = radii.x + slope * (origin.y - heights.x);
  float change = slope * direction.y;
  float a = dot(direction.xz, direction.xz) - change * change;
  float b = dot(origin.xz, direction.xz) - base * change;
  float c = dot(origin.xz, origin.xz) - base * base;
  if (abs(a) < 0.00001) {
    if (abs(b) > 0.00001) stageSideHit(origin, direction, -0.5 * c / b, heights, slope, hit);
    return;
  }
  float discriminant = b * b - a * c;
  if (discriminant < 0.0) return;
  float radical = sqrt(discriminant);
  float root = 1.0 / a;
  stageSideHit(origin, direction, (-b - radical) * root, heights, slope, hit);
  stageSideHit(origin, direction, (-b + radical) * root, heights, slope, hit);
}

float stageBand(float distance, float halfWidth) {
  return 1.0 - smoothstep(0.28 * halfWidth, halfWidth, abs(distance));
}

vec3 stageFinish(vec3 p, vec3 normal, bool top) {
  const vec3 light = vec3(-0.48, 0.77, 0.42);
  float key = max(dot(normal, light), 0.0);
  float sky = max(normal.y, 0.0);
  float fill = clamp(0.80 - 0.12 * p.x + 0.03 * p.z, 0.34, 1.0);
  float lit = clamp(0.52 * key + 0.36 * sky + 0.22 * fill, 0.0, 1.0);
  vec3 color = mix(uStageLow, uStageHigh, lit);
  float foot = 1.0 - smoothstep(STAGE_BOTTOM, STAGE_HEEL + 0.034, p.y);
  color = mix(color, color * uStageShade, foot * 0.34);
  if (top) {
    float radius = length(p.xz);
    float groove = stageBand(radius - 2.249, 0.021);
    float outerLip = stageBand(radius - 2.270, 0.014);
    float axial = min(abs(p.x), abs(p.z));
    float ticks = stageBand(axial, 0.036) * smoothstep(2.065, 2.095, radius) * (1.0 - smoothstep(2.214, 2.245, radius));
    float indexSpan = step(0.0, p.z) * smoothstep(0.32, 0.37, p.x) * (1.0 - smoothstep(0.82, 0.87, p.x));
    float indexMark = stageBand(radius - 2.113, 0.056) * indexSpan;
    float indexLip = stageBand(radius - 2.155, 0.026) * indexSpan;
    color = mix(color, mix(uStageHigh, vec3(1.0), 0.45), 0.55 * outerLip + 0.28 * indexLip);
    color = mix(color, uStageLine, 0.20 * groove + 0.42 * ticks + 0.58 * indexMark);
    color = stageTopLight(p, color);
  }
  return color;
}

vec4 stageFloorShadow(vec3 origin, vec3 direction, out float depth) {
  depth = 100.0;
  if (direction.y >= -0.00001) return vec4(0.0);
  float t = (STAGE_FLOOR - origin.y) / direction.y;
  if (t <= 0.0) return vec4(0.0);
  vec2 p = origin.xz + t * direction.xz;
  float radius = length(p - vec2(0.18, -0.15));
  float skirt = 1.0 - smoothstep(2.24, 3.14, radius);
  float contact = 1.0 - smoothstep(2.40, 2.63, length(p));
  float alpha = 0.25 * skirt + 0.18 * contact;
  if (alpha <= 0.0) return vec4(0.0);
  depth = t;
  return vec4(uStageLine * 0.62 * alpha, alpha);
}

vec4 renderStage(vec3 origin, vec3 direction, out float depth) {
  StageHit hit = StageHit(100.0, vec3(0.0), false);
  stageDisk(origin, direction, STAGE_TOP, STAGE_TOP_RADIUS, true, hit);
  stageDisk(origin, direction, STAGE_BOTTOM, STAGE_BOTTOM_RADIUS, false, hit);
  stageSide(origin, direction, vec2(STAGE_SHOULDER, STAGE_TOP), vec2(STAGE_RADIUS, STAGE_TOP_RADIUS), hit);
  stageSide(origin, direction, vec2(STAGE_HEEL, STAGE_SHOULDER), vec2(STAGE_RADIUS), hit);
  stageSide(origin, direction, vec2(STAGE_BOTTOM, STAGE_HEEL), vec2(STAGE_BOTTOM_RADIUS, STAGE_RADIUS), hit);
  depth = hit.depth;
  if (depth < 100.0) return vec4(stageFinish(origin + direction * depth, hit.normal, hit.isTop), 1.0);
  return stageFloorShadow(origin, direction, depth);
}
`

// the picture: room, pedestal, floor and the glass; two passes (the second smooths the edges)
const VIEW = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

in vec2 vUv;
out vec4 fragColor;

uniform float uAspect;
uniform float uViewHeight;
uniform float uCameraDistance;
uniform float uYaw;
uniform float uPitch;
uniform vec3 uLookAt;
uniform sampler2D uFloorLight;
uniform float uLightExtent;
uniform float uLightScale;
uniform int uPass;
uniform sampler2D uDrawn;
uniform float uDark;
uniform vec3 uBackLow;
uniform vec3 uBackHigh;
uniform vec3 uStudioLow;
uniform vec3 uStudioHigh;
uniform vec3 uBand;
uniform vec3 uFloorColor;
uniform float uVignette;
uniform float uSpill;
uniform vec3 uHalo;
uniform vec3 uGlass;
uniform vec3 uGlassFrom;
uniform float uShadow;
uniform float uMilk;

// the caption: words standing in the room as a thin solid of black, cut from a signed distance texture of the type
uniform float uTextOn;
uniform sampler2D uText;
uniform vec3 uTextCenter;
uniform vec2 uTextHalf;
uniform float uTextDepth;
uniform float uTextPx;
uniform float uTextBevel;

// the glass colour of the small cube being drawn, where the wave stands on it
vec3 gGlass;

${CUBE}

${STAGE}

vec3 orbit(vec3 p, vec2 yaw, vec2 pitch) {
  vec3 q = vec3(p.x, pitch.x * p.y - pitch.y * p.z, pitch.y * p.y + pitch.x * p.z);
  return vec3(yaw.x * q.x + yaw.y * q.z, q.y, yaw.x * q.z - yaw.y * q.x);
}

vec3 background(vec3 d) {
  return mix(uBackLow, uBackHigh, smoothstep(-0.35, 0.55, d.y));
}

// the studio as the glass sees it (blur softens it)
vec3 studio(vec3 r, float blur) {
  vec3 c = mix(uStudioLow, uStudioHigh, smoothstep(-0.3 - 0.3 * blur, 0.55 + 0.3 * blur, r.y));
  float band = (0.45 - 0.22 * blur) * (1.0 - smoothstep(0.0, 0.16 + 0.4 * blur, abs(r.y + 0.04)));
  c = mix(c, uBand, band * (1.0 - uDark));
  float soft = 0.2 * blur;
  float glow = smoothstep(0.93 - soft, 0.97, dot(r, normalize(vec3(-0.6, 0.6, 0.5))));
  c += mix(1.3, 0.5, uDark) * (1.0 - 0.5 * blur) * glow;
  return c;
}

float softbox(vec3 r, vec3 c, vec3 up, vec2 size, float softness) {
  float facing = dot(r, c);
  if (facing <= 0.0) return 0.0;
  vec3 side = normalize(cross(up, c));
  vec3 top = cross(c, side);
  vec2 q = abs(vec2(dot(r, side), dot(r, top)) / facing);
  vec2 inside = 1.0 - smoothstep(size - softness, size, q);
  return inside.x * inside.y;
}

// the lamps the glass mirrors: warm and cool boxes behind, a white one above, a strip in front, the sun's sparkle
vec3 lamps(vec3 r) {
  vec3 l = vec3(1.0, 0.8, 0.9) * 2.8 * softbox(r, normalize(vec3(-0.78, 0.4, -0.48)), vec3(0.0, 1.0, 0.0), vec2(0.45, 0.3), 0.1);
  l += vec3(0.74, 0.84, 1.0) * 2.4 * softbox(r, normalize(vec3(0.78, 0.4, -0.48)), vec3(0.0, 1.0, 0.0), vec2(0.45, 0.3), 0.1);
  l += vec3(1.0) * 1.8 * softbox(r, normalize(vec3(-0.2, 0.9, 0.38)), vec3(0.0, 0.0, -1.0), vec2(0.5, 0.36), 0.16);
  l += vec3(1.0, 0.92, 0.95) * 1.6 * softbox(r, normalize(vec3(0.1, 0.25, 0.97)), vec3(0.0, 1.0, 0.0), vec2(0.6, 0.1), 0.05);
  l += vec3(24.0 * pow(max(dot(r, uLight), 0.0), 1500.0));
  return l * (1.0 + 0.6 * uDark);
}

// the cube's own light on the pedestal and the floor
vec3 glowOn(vec3 p) {
  vec3 e = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 v = fromCube(glowPlace(i)) - p;
    float d2 = dot(v, v);
    vec3 color = mix(uGlowFrom[i], uGlowColors[i], waveAt(glowPlace(i)));
    e += color * max(v.y, 0.0) * inversesqrt(d2) / (d2 + 1.2);
  }
  return e;
}

// where a ray crosses the box the words stand in
bool textSpan(vec3 o, vec3 d, out vec2 span) {
  vec3 extent = vec3(uTextHalf, uTextDepth);
  vec3 side = vec3(d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0);
  vec3 inv = side / max(abs(d), vec3(1e-6));
  vec3 t0 = (uTextCenter - extent - o) * inv;
  vec3 t1 = (uTextCenter + extent - o) * inv;
  vec3 near = min(t0, t1);
  vec3 far = max(t0, t1);
  span = vec2(max(near.x, max(near.y, near.z)), min(far.x, min(far.y, far.z)));
  return span.y > max(span.x, 0.0);
}

// distance to the words: the letters' outline from the texture, pushed out front and back, edges slightly rounded
float textField(vec3 p) {
  vec3 local = p - uTextCenter;
  vec2 uv = vec2(local.x / (2.0 * uTextHalf.x) + 0.5, 0.5 - local.y / (2.0 * uTextHalf.y));
  vec2 outside = max(abs(local.xy) - uTextHalf, 0.0);
  float flat2 = texture(uText, clamp(uv, 0.0, 1.0)).r * uTextPx + length(outside);
  vec2 w = vec2(flat2 + uTextBevel, abs(local.z) - uTextDepth + uTextBevel);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - uTextBevel;
}

// the first point a ray meets the words, or -1, looking no farther than far
float textHit(vec3 o, vec3 d, float far) {
  if (uTextOn < 0.5) return -1.0;
  vec2 span;
  if (!textSpan(o, d, span)) return -1.0;
  float t = max(span.x, 0.0);
  float end = min(span.y, far);
  for (int i = 0; i < 128; i++) {
    if (t > end) return -1.0;
    float h = textField(o + d * t);
    if (h < 0.0005) return t;
    t += max(h * 0.9, 0.0006);
  }
  return -1.0;
}

vec3 textNormal(vec3 p) {
  vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(
    textField(p + e.xyy) - textField(p - e.xyy),
    textField(p + e.yxy) - textField(p - e.yxy),
    textField(p + e.yyx) - textField(p - e.yyx)));
}

// black satin: a little light from the room, the coloured light of the cube close by, the studio and its lamps in
// the gloss, strongest at a glancing angle so the sides and rounded edges read as solid
vec3 textColor(vec3 p, vec3 d) {
  vec3 n = textNormal(p);
  if (dot(n, d) > 0.0) n = -n;
  const vec3 key = vec3(-0.48, 0.77, 0.42);
  float lit = 0.55 * max(dot(n, normalize(key)), 0.0) + 0.3 * (0.5 + 0.5 * n.y);
  vec3 spill = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 v = fromCube(glowPlace(i)) - p;
    float d2 = dot(v, v);
    vec3 color = mix(uGlowFrom[i], uGlowColors[i], waveAt(glowPlace(i)));
    spill += color * max(dot(n, v), 0.0) * inversesqrt(d2) / (d2 + 1.2);
  }
  vec3 base = vec3(0.022) * (0.35 + lit) + spill * 0.05;
  vec3 r = reflect(d, n);
  float f = 0.04 + 0.96 * pow(1.0 - clamp(dot(-d, n), 0.0, 1.0), 5.0);
  return base + studio(r, 0.6) * f * 0.55 + lamps(r) * f * 0.25;
}

// the words' soft shadow on the pedestal and the floor, toward the sun
float textShadow(vec3 p) {
  if (uTextOn < 0.5) return 1.0;
  vec2 span;
  if (!textSpan(p, uLight, span)) return 1.0;
  float t = max(span.x, 0.0);
  float result = 1.0;
  for (int i = 0; i < 40; i++) {
    if (t > span.y) break;
    float h = textField(p + uLight * t);
    result = min(result, 5.0 * h / t);
    if (result < 0.01) break;
    t += clamp(h, 0.004, 0.15);
  }
  return mix(0.8, 1.0, smoothstep(0.0, 1.0, result));
}

vec3 stageTopLight(vec3 p, vec3 color) {
  color *= textShadow(p);
  vec2 uv = p.xz / (2.0 * uLightExtent) + 0.5;
  vec2 texel = 1.0 / vec2(textureSize(uFloorLight, 0));
  vec3 light = texture(uFloorLight, uv).rgb * 0.4;
  light += texture(uFloorLight, uv + vec2(texel.x, texel.y)).rgb * 0.15;
  light += texture(uFloorLight, uv + vec2(-texel.x, texel.y)).rgb * 0.15;
  light += texture(uFloorLight, uv + vec2(texel.x, -texel.y)).rgb * 0.15;
  light += texture(uFloorLight, uv + vec2(-texel.x, -texel.y)).rgb * 0.15;
  float direct = mix(0.45, 0.3, uDark) * uShadow;
  return color * (1.0 - direct + direct * light * uLightScale) + glowOn(p) * uSpill;
}

vec3 floorAt(vec3 p) {
  float r2 = dot(p.xz, p.xz);
  return uFloorColor * mix(0.8, 1.0, exp(-r2 / 30.0)) * textShadow(p) + glowOn(p) * uSpill;
}

vec3 world(vec3 o, vec3 d) {
  float depth;
  vec4 stage = renderStage(o, d, depth);
  float word = textHit(o, d, depth);
  if (word > 0.0) return textColor(o + d * word, d);
  if (stage.a > 0.999) return stage.rgb;
  vec3 back = background(d) + uHalo * exp(-22.0 * (1.0 - dot(d, normalize(uCube - o))));
  if (d.y < -0.0001) {
    float t = (STAGE_FLOOR - o.y) / d.y;
    if (t > 0.0) return stage.rgb + (1.0 - stage.a) * mix(floorAt(o + d * t), back, smoothstep(24.0, 90.0, t));
  }
  return stage.rgb + (1.0 - stage.a) * back;
}

vec3 roomInside(vec3 s, vec3 sun) {
  float depth = max(HALF - max(abs(s.x), max(abs(s.y), abs(s.z))), 0.0);
  float toSun = boxExit(s, sun);
  vec3 fill = 0.5 * pow(gGlass, vec3(depth * 1.5)) * exp(-1.1 * depth);
  vec3 lit = 0.9 * pow(gGlass, vec3(toSun * 1.5)) * exp(-1.1 * toSun);
  return (fill + lit) * mix(0.48, 0.3, uDark);
}

// the light inside one small cube at a point of its own frame: a rounded cube of light that turns with its small cube,
// in the colour of the light where that cube is
vec3 cubeGlow(vec3 l, vec3 color) {
  vec3 a = abs(l);
  a *= a;
  float r2 = pow(a.x * a.x * a.x + a.y * a.y * a.y + a.z * a.z * a.z, 1.0 / 3.0);
  return color * exp(-r2 * 0.5 / (uGlowSize * uGlowSize));
}

float edgeness(vec3 own) {
  return 1.0 - max(abs(own.x), max(abs(own.y), abs(own.z)));
}

// one small cube of glass: light inside it, what is behind bent through it, its far edges, and the lamps' gloss
vec3 glassCube(vec3 o, vec3 d, float t) {
  vec3 p = o + d * t;
  bool turned;
  vec3 own = ownFrame(p, turned);
  vec3 ownNormal = boxNormal(own);
  vec3 n = ownToCube(ownNormal, turned);
  int axis = int(uMove.x + 0.5);
  vec3 inside = refract(d, n, 1.0 / IOR);
  vec3 ownInside = turned ? turnAround(inside, axis, -uMove.z) : inside;
  vec3 sunCube = toCubeDir(uLight);
  vec3 ownSun = turned ? turnAround(sunCube, axis, -uMove.z) : sunCube;
  vec3 q = p - n * 0.003;
  vec3 ownQ = own - ownNormal * 0.003;
  float chord = boxExit(ownQ, ownInside);
  // the light where this small cube is, in the old colours and the new; the wave picks between them point by point,
  // so its front runs smoothly through the glass instead of switching one small cube at a time
  vec3 centre = p - ownToCube(own, turned);
  vec3 glowBefore, glowAfter;
  innerLights(centre, glowBefore, glowAfter);
  float here = waveAt(p);
  gGlass = mix(uGlassFrom, uGlass, here);
  float step = chord / 4.0;
  float scattered = 1.0 - exp(-uMilk * step);
  vec3 pass = pow(gGlass, vec3(step * 1.5)) * exp(-uMilk * step);
  vec3 seen = vec3(0.0);
  vec3 through = vec3(1.0);
  for (int i = 0; i < 4; i++) {
    float along = step * (float(i) + 0.5);
    vec3 at = ownQ + ownInside * along;
    vec3 glowColor = mix(glowBefore, glowAfter, waveAt(centre + ownToCube(at, turned)));
    seen += through * (scattered * roomInside(at, ownSun) * gGlass + cubeGlow(at, glowColor) * step);
    through *= pass;
  }
  vec3 far = q + inside * chord;
  vec3 ownFar = boxNormal(ownQ + ownInside * chord);
  vec3 nFar = ownToCube(ownFar, turned);
  vec3 leaving = refract(inside, -nFar, IOR);
  vec3 behind = dot(leaving, leaving) > 1e-6
    ? world(fromCube(far + nFar * 0.004), fromCubeDir(leaving))
    : studio(fromCubeDir(reflect(inside, nFar)), 0.7);
  seen += through * behind * gGlass;
  seen += through * smoothstep(0.006, 0.03, edgeness(ownFar)) * mix(gGlass, vec3(1.0), 0.5) * 0.45;
  seen += smoothstep(0.0005, 0.004, edgeness(ownNormal)) * cubeGlow(own - ownNormal * 0.12, mix(glowBefore, glowAfter, here)) * 0.35;
  vec3 r = fromCubeDir(reflect(d, n));
  float f = 0.04 + 0.96 * pow(1.0 - clamp(dot(-d, n), 0.0, 1.0), 5.0);
  return mix(seen, studio(r, 0.0), f) + f * lamps(r);
}

vec3 shade(vec3 origin, vec3 direction) {
  vec3 o = toCube(origin);
  vec3 d = toCubeDir(direction);
  float id;
  float t = hitCube(o, d, id);
  if (t < 0.0) return world(origin, direction);
  // the words may stand between the camera and the glass
  float word = textHit(origin, direction, t);
  if (word > 0.0) return textColor(origin + direction * word, direction);
  return glassCube(o, d, t);
}

vec3 render(vec2 uv) {
  vec2 screen = (uv - vec2(0.5, 0.45)) * vec2(uAspect, 1.0) * uViewHeight;
  vec2 yaw = vec2(cos(uYaw), sin(uYaw));
  vec2 pitch = vec2(cos(uPitch), sin(uPitch));
  vec3 origin = orbit(vec3(0.0, 0.0, uCameraDistance), yaw, pitch) + uLookAt;
  vec3 direction = normalize(orbit(vec3(screen, 0.0), yaw, pitch) + uLookAt - origin);
  vec3 color = shade(origin, direction);
  vec2 edge = (uv - vec2(0.5, 0.5)) * vec2(uAspect * 0.8, 1.0);
  color *= 1.0 - uVignette * smoothstep(0.3, 1.05, length(edge));
  color = color / (1.0 + 0.14 * max(color - 1.0, 0.0));
  return min(color, vec3(1.0));
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

void main() {
  if (uPass == 0) {
    fragColor = vec4(render(vUv), 1.0);
    return;
  }
  ivec2 size = textureSize(uDrawn, 0);
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 c = texelFetch(uDrawn, p, 0).rgb;
  float l0 = luma(c);
  float l1 = luma(texelFetch(uDrawn, clamp(p + ivec2(1, 0), ivec2(0), size - 1), 0).rgb);
  float l2 = luma(texelFetch(uDrawn, clamp(p - ivec2(1, 0), ivec2(0), size - 1), 0).rgb);
  float l3 = luma(texelFetch(uDrawn, clamp(p + ivec2(0, 1), ivec2(0), size - 1), 0).rgb);
  float l4 = luma(texelFetch(uDrawn, clamp(p - ivec2(0, 1), ivec2(0), size - 1), 0).rgb);
  float lo = min(l0, min(min(l1, l2), min(l3, l4)));
  float hi = max(l0, max(max(l1, l2), max(l3, l4)));
  if (hi - lo < 0.07) {
    fragColor = vec4(c, 1.0);
    return;
  }
  vec2 texel = 1.0 / vec2(size);
  vec3 sum = c;
  sum += render(vUv + vec2(-0.125, -0.375) * texel);
  sum += render(vUv + vec2(0.375, -0.125) * texel);
  sum += render(vUv + vec2(0.125, 0.375) * texel);
  sum += render(vUv + vec2(-0.375, 0.125) * texel);
  fragColor = vec4(sum / 5.0, 1.0);
}
`

// the sun's light on the pedestal's top through the glass, a texel per spot, soft-edged
const FLOOR = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

in vec2 vUv;
out vec4 outColor;

uniform float uExtent;
uniform float uStageTop;
uniform float uScale;
uniform float uShadowTint;

${CUBE}

const int SAMPLES = 12;
const float SUN_SIZE = 0.045;
const float COLOUR = 1.7;

vec3 throughGlass(vec3 o, vec3 d) {
  vec3 tint = vec3(1.0);
  float crossed = 0.0;
  float bright = 1.0;
  for (int e = 0; e < 3; e++) {
    float id;
    float t = hitCube(o, d, id);
    if (t < 0.0) break;
    vec3 q = o + d * t;
    bool turned;
    vec3 own = ownFrame(q, turned);
    vec3 ownD = turned ? turnAround(d, int(uMove.x + 0.5), -uMove.z) : d;
    float chord = boxExit(own, ownD);
    vec3 middle = q + d * (0.5 * chord);
    vec3 glow = innerLight(middle);
    vec3 hue = glow / max(max(glow.r, glow.g), max(glow.b, 0.001));
    int cell = int(id + 0.5);
    vec3 glass = mix(uColorsFrom[cell], uColors[cell], waveAt(middle));
    tint *= mix(pow(glass, vec3(COLOUR)), mix(vec3(1.0), hue, 0.7), uShadowTint);
    crossed += 1.0;
    bright *= mix(0.78, 0.98, smoothstep(0.2, 0.9, chord / (2.0 * HALF)));
    o = q + d * (chord + 0.006);
  }
  if (crossed < 0.5) return vec3(1.0);
  return pow(tint, vec3(1.0 / crossed)) * bright;
}

void main() {
  vec2 xz = (vUv * 2.0 - 1.0) * uExtent;
  vec3 o = toCube(vec3(xz.x, uStageTop, xz.y));
  vec3 L = uLight;
  vec3 u = normalize(cross(L, vec3(0.0, 1.0, 0.0)));
  vec3 v = cross(L, u);
  float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0);
  for (int k = 0; k < SAMPLES; k++) {
    float r = sqrt((float(k) + 0.5) / float(SAMPLES)) * SUN_SIZE;
    float a = float(k) * 2.39996 + turn;
    sum += throughGlass(o, toCubeDir(normalize(L + (u * cos(a) + v * sin(a)) * r)));
  }
  outColor = vec4(sum / float(SAMPLES) / uScale, 1.0);
}
`

const VERTEX = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = corner;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`

/* ------------------------------------------------------------------------------------------------------------------ */
/* Renderer                                                                                                           */
/* ------------------------------------------------------------------------------------------------------------------ */

interface Room {
  dark: number
  back: [Vec3, Vec3]
  floor: Vec3
  studio: [Vec3, Vec3]
  band: Vec3
  stage: [Vec3, Vec3, Vec3, Vec3]
  vignette: number
  spill: number
  halo: Vec3
}

const ROOMS: Record<"light" | "dark", Room> = {
  light: {
    dark: 0,
    back: [
      [0.79, 0.79, 0.797],
      [0.9, 0.9, 0.906],
    ],
    floor: [0.82, 0.82, 0.827],
    studio: [
      [0.72, 0.725, 0.74],
      [0.96, 0.962, 0.97],
    ],
    band: [0.5, 0.51, 0.56],
    stage: [
      [0.62, 0.62, 0.632],
      [0.82, 0.82, 0.828],
      [0.55, 0.55, 0.565],
      [0.74, 0.74, 0.76],
    ],
    vignette: 0.3,
    spill: 0.3,
    halo: [0, 0, 0],
  },
  // "Soft dusk": dark grey with a violet tint and a violet glow behind the cube, the glass staying light (the founder
  // found the black one «слишком черная» and chose this one on 30.11)
  dark: {
    dark: 0.5,
    back: [
      [0.14, 0.13, 0.185],
      [0.25, 0.23, 0.31],
    ],
    floor: [0.18, 0.17, 0.225],
    studio: [
      [0.1, 0.095, 0.13],
      [0.45, 0.43, 0.53],
    ],
    band: [0.08, 0.075, 0.11],
    stage: [
      [0.19, 0.18, 0.245],
      [0.36, 0.34, 0.43],
      [0.14, 0.13, 0.18],
      [0.7, 0.68, 0.76],
    ],
    vignette: 0.3,
    spill: 0.26,
    halo: [0.09, 0.055, 0.13],
  },
}

interface Look {
  light: readonly [string, string, string, string]
  glass: string
  glow: number
  clarity: number
  shadow: number
  shadowTint: number
}

interface Frame {
  yaw: number
  pitch: number
  distance: number
  look: number
  centre: Vec3
  orient: Float32Array
  move: Vec3
}

const SUN: Vec3 = (() => {
  const raw: Vec3 = [-0.22, 1, -0.2]
  const length = Math.hypot(...raw)
  return raw.map((v) => v / length) as Vec3
})()
const LIGHT_SIZE = 384
const LIGHT_EXTENT = 2.6
const STAGE_TOP = -1.06
const PIXEL_BUDGET = 5_000_000

// the colour wave: how far from the centre its front starts and ends (past the cube's farthest corner), and how wide
// the blend at the front is, in the cube's own units
const WAVE_SOFT = 0.6
const WAVE_REACH = 1.62 + WAVE_SOFT
const WAVE_DONE: [Vec3, number] = [[1, 0, 0], 99]

// the caption: where it stands and how long it may be, in the room's units
const CAPTION_HEIGHT = 1.39
const CAPTION_GAP = 2.3
const CAPTION_MARGIN = 0.55
const CAPTION_MIN = 1.6
const CAPTION_MAX = 4.6

interface CaptionField {
  data: Float32Array
  width: number
  height: number
  /** the letters' own length, in texels */
  ink: number
}

// one row or column of the exact distance transform (Felzenszwalb and Huttenlocher), squared distances in place
function distanceLine(grid: Float64Array, offset: number, stride: number, length: number, f: Float64Array, v: Uint16Array, z: Float64Array) {
  v[0] = 0
  z[0] = -1e20
  z[1] = 1e20
  f[0] = grid[offset]
  for (let q = 1, k = 0, s = 0; q < length; q++) {
    f[q] = grid[offset + q * stride]
    const q2 = q * q
    do {
      const r = v[k]
      s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2
    } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = 1e20
  }
  for (let q = 0, k = 0; q < length; q++) {
    while (z[k + 1] < q) k++
    const r = v[k]
    const qr = q - r
    grid[offset + q * stride] = f[r] + qr * qr
  }
}

function distanceField(grid: Float64Array, width: number, height: number) {
  const size = Math.max(width, height)
  const f = new Float64Array(size)
  const v = new Uint16Array(size)
  const z = new Float64Array(size + 1)
  for (let x = 0; x < width; x++) distanceLine(grid, x, width, height, f, v, z)
  for (let y = 0; y < height; y++) distanceLine(grid, y * width, 1, width, f, v, z)
}

// The caption set in the page's own type and turned into a signed distance texture: texels outside the letters are
// positive, inside negative, with the anti-aliased edge giving the outline to a fraction of a texel.
function captionField(text: string, font: string, weight: number): CaptionField | null {
  const SIZE = 128
  const PAD = 20
  const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!paint) return null
  const style = `${weight} ${SIZE}px ${font}`
  paint.font = style
  const m = paint.measureText(text)
  const ink = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight)
  const ascent = Math.ceil(m.actualBoundingBoxAscent)
  const descent = Math.ceil(m.actualBoundingBoxDescent)
  if (!ink || !ascent) return null
  const width = ink + 2 * PAD
  const height = ascent + descent + 2 * PAD
  paint.canvas.width = width
  paint.canvas.height = height
  paint.font = style
  paint.fillStyle = "#fff"
  paint.fillText(text, PAD + m.actualBoundingBoxLeft, PAD + ascent)
  const alpha = paint.getImageData(0, 0, width, height).data
  const outer = new Float64Array(width * height)
  const inner = new Float64Array(width * height)
  for (let i = 0; i < width * height; i++) {
    const a = alpha[4 * i + 3] / 255
    if (a >= 1) {
      outer[i] = 0
      inner[i] = 1e20
    } else if (a <= 0) {
      outer[i] = 1e20
      inner[i] = 0
    } else {
      const d = 0.5 - a
      outer[i] = d > 0 ? d * d : 0
      inner[i] = d < 0 ? d * d : 0
    }
  }
  distanceField(outer, width, height)
  distanceField(inner, width, height)
  const data = new Float32Array(width * height)
  for (let i = 0; i < width * height; i++) data[i] = Math.sqrt(outer[i]) - Math.sqrt(inner[i])
  return { data, width, height, ink }
}

function hexToRgb(value: string): Vec3 {
  const hex = value.replace("#", "")
  const full = hex.length === 3 ? hex.replace(/./g, (c) => c + c) : hex
  const n = Number.parseInt(full.slice(0, 6), 16)
  if (!Number.isFinite(n)) return [1, 1, 1]
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" })
  if (!gl) return null

  function compile(type: number, source: string) {
    const shader = gl!.createShader(type)!
    gl!.shaderSource(shader, source)
    gl!.compileShader(shader)
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(shader) ?? "shader")
    return shader
  }

  function program(fragment: string) {
    const p = gl!.createProgram()!
    gl!.attachShader(p, compile(gl!.VERTEX_SHADER, VERTEX))
    gl!.attachShader(p, compile(gl!.FRAGMENT_SHADER, fragment))
    gl!.linkProgram(p)
    if (!gl!.getProgramParameter(p, gl!.LINK_STATUS)) throw new Error(gl!.getProgramInfoLog(p) ?? "program")
    const cache = new Map<string, WebGLUniformLocation | null>()
    const at = (name: string) => {
      if (!cache.has(name)) cache.set(name, gl!.getUniformLocation(p, name))
      return cache.get(name)!
    }
    return { p, at }
  }

  function texture(filter: number) {
    const t = gl!.createTexture()!
    gl!.bindTexture(gl!.TEXTURE_2D, t)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, filter)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, filter)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    return t
  }

  let view: ReturnType<typeof program>
  let floor: ReturnType<typeof program>
  try {
    view = program(VIEW)
    floor = program(FLOOR)
  } catch (error) {
    console.error("GlassCube: the shaders did not build on this GPU.", error)
    return null
  }

  // the sun's light on the pedestal: half floats where the GPU can draw into them, otherwise bytes holding half of it
  gl.activeTexture(gl.TEXTURE0)
  const light = texture(gl.LINEAR)
  let lightScale = 1
  if (gl.getExtension("EXT_color_buffer_float")) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, LIGHT_SIZE, LIGHT_SIZE, 0, gl.RGBA, gl.HALF_FLOAT, null)
  } else {
    lightScale = 2
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, LIGHT_SIZE, LIGHT_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  }
  const lightTarget = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, lightTarget)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, light, 0)

  // the first pass's picture, which the second pass reads to smooth the edges
  gl.activeTexture(gl.TEXTURE1)
  const drawn = texture(gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  const drawnTarget = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, drawnTarget)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, drawn, 0)
  gl.bindTexture(gl.TEXTURE_2D, null)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)

  gl.useProgram(view.p)
  gl.uniform1i(view.at("uFloorLight"), 0)
  gl.uniform1i(view.at("uDrawn"), 1)
  gl.uniform1f(view.at("uLightExtent"), LIGHT_EXTENT)
  gl.uniform1f(view.at("uLightScale"), lightScale)
  gl.uniform3fv(view.at("uLight"), SUN)
  gl.useProgram(floor.p)
  gl.uniform1f(floor.at("uExtent"), LIGHT_EXTENT)
  gl.uniform1f(floor.at("uStageTop"), STAGE_TOP)
  gl.uniform1f(floor.at("uScale"), lightScale)
  gl.uniform3fv(floor.at("uLight"), SUN)

  gl.bindVertexArray(gl.createVertexArray())

  // the caption's distance texture, on its own unit
  gl.activeTexture(gl.TEXTURE2)
  const textTexture = texture(gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array([1]))
  gl.activeTexture(gl.TEXTURE0)
  gl.useProgram(view.p)
  gl.uniform1i(view.at("uText"), 2)
  gl.uniform1f(view.at("uTextOn"), 0)

  let quality = 1
  let viewHeight = 8.1
  let aspectNow = 1
  let caption: CaptionField | null = null
  let captionDistance = 9.2

  // The words stand at the cube's height, to its left as first seen, in the plane through its centre. They are as
  // long as the frame has room for beside the cube (within limits), and their thickness goes with their size.
  function layoutCaption() {
    if (!caption) return
    const halfFrame = 0.5 * aspectNow * viewHeight * (captionDistance / 17.15)
    const right = -CAPTION_GAP
    const length = Math.min(CAPTION_MAX, Math.max(CAPTION_MIN, halfFrame - CAPTION_MARGIN - CAPTION_GAP))
    const px = length / caption.ink
    const depth = Math.max(0.012, length * 0.0075)
    gl!.useProgram(view.p)
    gl!.uniform3f(view.at("uTextCenter"), right - length / 2, CAPTION_HEIGHT, 0)
    gl!.uniform2f(view.at("uTextHalf"), (caption.width * px) / 2, (caption.height * px) / 2)
    gl!.uniform1f(view.at("uTextPx"), px)
    gl!.uniform1f(view.at("uTextDepth"), depth)
    gl!.uniform1f(view.at("uTextBevel"), depth * 0.3)
  }

  function setCaption(field: CaptionField | null, distance: number) {
    caption = field
    captionDistance = distance
    gl!.useProgram(view.p)
    gl!.uniform1f(view.at("uTextOn"), field ? 1 : 0)
    if (!field) return
    gl!.activeTexture(gl!.TEXTURE2)
    gl!.bindTexture(gl!.TEXTURE_2D, textTexture)
    gl!.pixelStorei(gl!.UNPACK_ALIGNMENT, 1)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R16F, field.width, field.height, 0, gl!.RED, gl!.FLOAT, field.data)
    gl!.activeTexture(gl!.TEXTURE0)
    layoutCaption()
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    const scale = Math.min(window.devicePixelRatio || 1, Math.sqrt(PIXEL_BUDGET / (width * height))) * quality
    const w = Math.max(1, Math.floor(width * scale))
    const h = Math.max(1, Math.floor(height * scale))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl!.activeTexture(gl!.TEXTURE1)
      gl!.bindTexture(gl!.TEXTURE_2D, drawn)
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null)
      gl!.bindTexture(gl!.TEXTURE_2D, null)
      gl!.activeTexture(gl!.TEXTURE0)
    }
    const aspect = width / height
    viewHeight = Math.max(8.1, 8.4 / aspect)
    gl!.useProgram(view.p)
    gl!.uniform1f(view.at("uAspect"), aspect)
    aspectNow = aspect
    layoutCaption()
  }

  function setQuality(next: number) {
    if (Math.abs(next - quality) < 0.01) return
    quality = next
    resize()
  }

  function setRoom(room: Room) {
    gl!.useProgram(view.p)
    gl!.uniform1f(view.at("uDark"), room.dark)
    gl!.uniform3fv(view.at("uBackLow"), room.back[0])
    gl!.uniform3fv(view.at("uBackHigh"), room.back[1])
    gl!.uniform3fv(view.at("uStudioLow"), room.studio[0])
    gl!.uniform3fv(view.at("uStudioHigh"), room.studio[1])
    gl!.uniform3fv(view.at("uBand"), room.band)
    gl!.uniform3fv(view.at("uFloorColor"), room.floor)
    gl!.uniform1f(view.at("uVignette"), room.vignette)
    gl!.uniform1f(view.at("uSpill"), room.spill)
    gl!.uniform3fv(view.at("uHalo"), room.halo)
    gl!.uniform3fv(view.at("uStageLow"), room.stage[0])
    gl!.uniform3fv(view.at("uStageHigh"), room.stage[1])
    gl!.uniform3fv(view.at("uStageLine"), room.stage[2])
    gl!.uniform3fv(view.at("uStageShade"), room.stage[3])
  }

  function colours(look: Look) {
    const ramp = look.light.map(hexToRgb)
    const glass = hexToRgb(look.glass)
    const glowData = new Float32Array(24)
    const glassData = new Float32Array(24)
    for (let i = 0; i < 8; i++) {
      const level = (i >> 2) + ((i >> 1) & 1) + (i & 1)
      glowData.set(ramp[level].map((c) => c * look.glow), 3 * i)
      glassData.set(glass, 3 * i)
    }
    return { glow: glowData, glassData, glass }
  }

  // the colours to show; with `from`, the ones the wave is leaving behind (without, the cube wears `look` all over)
  function setLook(look: Look, from: Look = look) {
    const now = colours(look)
    const before = colours(from)
    for (const target of [view, floor]) {
      gl!.useProgram(target.p)
      gl!.uniform3fv(target.at("uGlowColors"), now.glow)
      gl!.uniform3fv(target.at("uGlowFrom"), before.glow)
      gl!.uniform1f(target.at("uGlowSize"), 0.25)
      gl!.uniform3fv(target.at("uColors"), now.glassData)
      gl!.uniform3fv(target.at("uColorsFrom"), before.glassData)
    }
    gl!.useProgram(view.p)
    gl!.uniform3fv(view.at("uGlass"), now.glass)
    gl!.uniform3fv(view.at("uGlassFrom"), before.glass)
    gl!.uniform1f(view.at("uShadow"), look.shadow)
    gl!.uniform1f(view.at("uMilk"), 0.5 * 10 ** (1 - Math.min(1, Math.max(0, look.clarity))))
    gl!.useProgram(floor.p)
    gl!.uniform1f(floor.at("uShadowTint"), look.shadowTint)
  }

  // where the front of the colour wave stands: a direction in the cube's frame and a distance along it
  function setWave(direction: Vec3, edge: number) {
    for (const target of [view, floor]) {
      gl!.useProgram(target.p)
      gl!.uniform3fv(target.at("uWaveDir"), direction)
      gl!.uniform1f(target.at("uWaveEdge"), edge)
      gl!.uniform1f(target.at("uWaveSoft"), WAVE_SOFT)
    }
  }
  setWave(...WAVE_DONE)

  function setCube(target: ReturnType<typeof program>, frame: Frame) {
    gl!.uniform3fv(target.at("uCube"), frame.centre)
    gl!.uniformMatrix3fv(target.at("uOrient"), false, frame.orient)
    gl!.uniform3fv(target.at("uMove"), frame.move)
  }

  function draw(frame: Frame) {
    if (gl!.isContextLost()) return
    // the sun's light on the pedestal
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, lightTarget)
    gl!.viewport(0, 0, LIGHT_SIZE, LIGHT_SIZE)
    gl!.useProgram(floor.p)
    setCube(floor, frame)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    // the picture, into a texture (not bound for reading while drawn into), then onto the screen with smooth edges
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.useProgram(view.p)
    setCube(view, frame)
    gl!.uniform1f(view.at("uYaw"), frame.yaw)
    gl!.uniform1f(view.at("uPitch"), frame.pitch)
    gl!.uniform1f(view.at("uCameraDistance"), frame.distance)
    gl!.uniform1f(view.at("uViewHeight"), (viewHeight * frame.distance) / 17.15)
    gl!.uniform3f(view.at("uLookAt"), 0, frame.look, 0)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, light)
    gl!.activeTexture(gl!.TEXTURE1)
    gl!.bindTexture(gl!.TEXTURE_2D, null)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, drawnTarget)
    gl!.uniform1i(view.at("uPass"), 0)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.bindTexture(gl!.TEXTURE_2D, drawn)
    gl!.uniform1i(view.at("uPass"), 1)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    gl!.activeTexture(gl!.TEXTURE0)
  }

  function dispose() {
    gl!.getExtension("WEBGL_lose_context")?.loseContext()
  }

  return { draw, resize, setQuality, setRoom, setLook, setWave, setCaption, dispose }
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Motion: the cube's turns, its stance, the camera                                                                    */
/* ------------------------------------------------------------------------------------------------------------------ */

// standing on a corner: the cube's diagonal (1, 1, 1) turned to the vertical, then a slow turn around it
const ALIGN = (() => {
  const k = [-Math.SQRT1_2, 0, Math.SQRT1_2]
  const cos = 1 / Math.sqrt(3)
  const sin = Math.sqrt(2 / 3)
  const cross = [
    [0, -k[2], k[1]],
    [k[2], 0, -k[0]],
    [-k[1], k[0], 0],
  ]
  const m: number[] = []
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m.push((r === c ? cos : 0) + sin * cross[r][c] + (1 - cos) * k[r] * k[c])
  return m
})()

function orientation(spin: number, out: Float32Array) {
  const c = Math.cos(spin)
  const s = Math.sin(spin)
  const turn = [c, 0, s, 0, 1, 0, -s, 0, c]
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 3; col++) {
      let v = 0
      for (let k = 0; k < 3; k++) v += turn[r * 3 + k] * ALIGN[k * 3 + col]
      out[col * 3 + r] = v
    }
  }
  return out
}

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Move = { axis: number; side: number; dir: number } | { pause: number }

// two to four quarter turns in a row, a short breath; never the same half twice in a row
function turns() {
  const rand = seeded(11)
  const TURN = 0.55
  const GAP = 0.14
  const plan: Move[] = []
  let last: { axis: number; side: number } | null = null
  let current: Move | null = { pause: 2.4 }
  let clock = 0
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  return (delta: number): Vec3 => {
    clock += delta
    if (!current) {
      if (!plan.length) {
        const count = 2 + Math.floor(rand() * 3)
        for (let i = 0; i < count; i++) {
          let move: { axis: number; side: number; dir: number }
          do move = { axis: Math.floor(rand() * 3), side: rand() < 0.5 ? -1 : 1, dir: rand() < 0.5 ? -1 : 1 }
          while (last && last.axis === move.axis && last.side === move.side)
          plan.push(move)
          last = move
        }
        plan.push({ pause: 0.8 + rand() * 0.7 })
      }
      current = plan.shift()!
      clock = 0
    }
    if ("pause" in current) {
      if (clock >= current.pause) current = null
      return [-1, 0, 0]
    }
    if (clock < TURN) return [current.axis, current.side, current.dir * (Math.PI / 2) * ease(clock / TURN)]
    if (clock >= TURN + GAP) current = null
    return [-1, 0, 0]
  }
}

// the page's theme: the shadcn .dark class, else the colour of its background, else the system setting
function pageIsDark(probe: HTMLElement) {
  if (document.documentElement.classList.contains("dark")) return true
  const color = getComputedStyle(probe).backgroundColor
  const paint = document.createElement("canvas").getContext("2d")
  if (paint && color && color !== "rgba(0, 0, 0, 0)" && color !== "transparent") {
    paint.fillStyle = color
    paint.fillRect(0, 0, 1, 1)
    const [r, g, b] = paint.getImageData(0, 0, 1, 1).data
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Component                                                                                                          */
/* ------------------------------------------------------------------------------------------------------------------ */

const HERO = { distance: 9.2, look: 1.1 }
const WHOLE = 17.15
const FAR = 25

export function GlassCube({
  palette = "fire",
  lightColors,
  glassColor,
  cycle,
  cycleEvery = 5000,
  waveDuration = 2800,
  clarity = 0.52,
  glow = 1.9,
  shadow = 1,
  shadowTint = 0.8,
  autoplay = true,
  fly = true,
  interactive = true,
  wheelZoom = true,
  zoom = true,
  distance,
  caption,
  captionWeight = 450,
  theme = "light",
  className,
  style,
  "aria-label": ariaLabel = "Glass cube lit from inside, above a round pedestal",
  ...rest
}: GlassCubeProps) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const orbitRef = React.useRef<HTMLButtonElement>(null)
  const probeRef = React.useRef<HTMLSpanElement>(null)
  const rendererRef = React.useRef<ReturnType<typeof createRenderer>>(null)
  const kickRef = React.useRef<() => void>(() => {})
  const waveRef = React.useRef<(from: Look) => void>(() => {})
  const [failed, setFailed] = React.useState(false)
  const hintId = React.useId()

  const base = GLASS_CUBE_PALETTES[palette] ?? GLASS_CUBE_PALETTES.fire
  const look: Look = {
    light: lightColors ?? base.light,
    glass: glassColor ?? base.glass,
    glow,
    clarity,
    shadow,
    shadowTint,
  }
  const lookKey = JSON.stringify(look)
  const lookRef = React.useRef(look)
  lookRef.current = look
  const options = React.useRef({ autoplay, interactive, wheelZoom, waveDuration, zoom, distance, fly })
  options.current = { autoplay, interactive, wheelZoom, waveDuration, zoom, distance, fly }

  // with `cycle`, the colours come from the set the cycle has reached, the rest of the look from the props
  const cycleKey = cycle?.join() ?? ""
  const cycleRef = React.useRef(cycle)
  cycleRef.current = cycle
  const cycleAt = React.useRef(0)
  const lookNow = React.useCallback((): Look => {
    const list = cycleRef.current
    if (!list?.length) return lookRef.current
    const set = GLASS_CUBE_PALETTES[list[cycleAt.current % list.length]] ?? GLASS_CUBE_PALETTES.fire
    return { ...lookRef.current, light: set.light, glass: set.glass }
  }, [])

  // the renderer and the motion live as long as the component; props reach them through refs
  React.useEffect(() => {
    const root = rootRef.current
    const orbit = orbitRef.current
    if (!root) return
    // a fresh canvas each time (a context once lost cannot be had again from the same canvas)
    const canvas = document.createElement("canvas")
    canvas.setAttribute("aria-hidden", "true")
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"
    root.prepend(canvas)
    const renderer = createRenderer(canvas)
    if (!renderer) {
      canvas.remove()
      setFailed(true)
      return
    }
    rendererRef.current = renderer

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
    const still = () => reduced.matches || !options.current.autoplay
    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
    const clampPitch = (v: number) => clamp(v, -0.6, 0.025)
    const clampDistance = (v: number) => clamp(v, HERO.distance, FAR)
    // a camera held at one distance, and whether the reader may zoom it
    const held = () => (options.current.distance === undefined ? null : clampDistance(options.current.distance))
    const canZoom = () => options.current.zoom && held() === null
    const front = { yaw: 0, pitch: -0.3, distance: held() ?? HERO.distance }
    const pose = { ...front }
    const target = { ...front }
    const orient = new Float32Array(9)
    const nextTurn = turns()
    let move: Vec3 = [-1, 0, 0]
    let elapsed = 0
    // the first frame holds a moment (a card's cover is taken from the first seconds), then the camera flies
    const AUTO_AFTER = 3
    let idle = AUTO_AFTER - 1.6
    let flight = 0
    let flightClock = 0
    let frame = 0
    let previous: number | null = null
    let onScreen = true
    // the colour wave under way: when it set off and which way it runs through the cube
    let wave: { start: number; dir: Vec3 } | null = null
    const framed = (() => {
      try {
        return window.self !== window.top
      } catch {
        return true
      }
    })()

    const render = () => {
      const close = clamp((WHOLE - pose.distance) / (WHOLE - HERO.distance), 0, 1)
      const moving = !still()
      renderer.draw({
        yaw: pose.yaw,
        pitch: pose.pitch,
        distance: pose.distance,
        look: HERO.look * close * (2 - close),
        centre: [0, 1.39 + (moving ? 0.05 * Math.sin(elapsed * 0.6) : 0), 0],
        orient: orientation(-0.72 + (moving ? 0.09 * elapsed : 0), orient),
        move,
      })
    }

    // A new colour set: it comes in at a side of the cube facing somewhere around the camera's left or right, and
    // flows across to the far side. The direction is picked in the room and carried into the cube's own frame, so the
    // front reads as a sweep across the cube from wherever it is watched.
    const startWave = (from: Look) => {
      renderer.setLook(lookNow(), from)
      if (reduced.matches) {
        wave = null
        renderer.setWave(...WAVE_DONE)
        renderer.setLook(lookNow())
        request()
        return
      }
      const side = Math.random() < 0.5 ? -1 : 1
      const spread = (Math.random() - 0.5) * 1.2
      const heading = pose.yaw + side * Math.PI * 0.5 + spread
      const rise = (Math.random() - 0.5) * 0.9
      const world: Vec3 = [Math.sin(heading), rise, Math.cos(heading)]
      const length = Math.hypot(...world)
      const dir: Vec3 = [0, 0, 0]
      for (let c = 0; c < 3; c++) {
        let v = 0
        for (let r = 0; r < 3; r++) v += orient[c * 3 + r] * (world[r] / length)
        dir[c] = v
      }
      wave = { start: performance.now(), dir }
      renderer.setWave(dir, -WAVE_REACH)
      request()
    }
    waveRef.current = startWave

    // Keeping the pace. When frames come slow for about a second, try fewer pixels; if frames do not get faster with
    // them (the page around is what is slow, as in some preview windows), go straight back and leave it for a while,
    // twice as long each time, so the picture never turns soft for nothing. Fast again for a few seconds: more pixels.
    // Never below 0.7.
    let quality = 1
    const recent: number[] = []
    let slowFor = 0
    let fastFor = 0
    let trial: { from: number; before: number; left: number; after: number[] } | null = null
    let calmUntil = 0
    let calmFor = 60
    let holdUntil = 0
    const median = (values: number[]) => {
      const sorted = [...values].sort((a, b) => a - b)
      return sorted[Math.floor(sorted.length / 2)] ?? 0
    }
    const keepPace = (seconds: number, now: number) => {
      if (seconds > 0.25) return
      recent.push(seconds)
      if (recent.length > 30) recent.shift()
      if (trial) {
        trial.after.push(seconds)
        trial.left -= seconds
        if (trial.left > 0) return
        if (median(trial.after) > trial.before * 0.85) {
          quality = trial.from
          renderer.setQuality(quality)
          calmUntil = now + calmFor
          calmFor = Math.min(600, calmFor * 2)
        } else holdUntil = now + 30
        trial = null
        slowFor = 0
        fastFor = 0
        return
      }
      if (seconds > 1 / 45) {
        slowFor += seconds
        fastFor = 0
      } else {
        fastFor += seconds
        slowFor = Math.max(0, slowFor - seconds * 0.5)
      }
      if (slowFor > 1 && quality > 0.7 && now > calmUntil && recent.length >= 20) {
        trial = { from: quality, before: median(recent), left: 1.5, after: [] }
        quality = Math.max(0.7, quality * 0.8)
        renderer.setQuality(quality)
        slowFor = 0
      } else if (fastFor > 4 && quality < 1 && now > holdUntil) {
        quality = Math.min(1, quality * 1.1)
        renderer.setQuality(quality)
        fastFor = 0
      }
    }

    const pointers = new Map<number, { x: number; y: number }>()
    let drag: { id: number; x: number; y: number; width: number } | null = null
    let pinch: { span: number; distance: number } | null = null

    const tick = (now: number) => {
      frame = 0
      if (document.hidden || !onScreen) return
      // Inside a frame (a preview window such as 21st's, often under blurred bars) the page around has to put
      // together every picture drawn, and at 120 Hz that stutters: there, two pictures are never drawn less than
      // 10 ms apart (60 a second at 120 Hz, 72 at 144 Hz, every one at 60 or 90 Hz).
      if (framed && previous !== null && now - previous < 10) {
        frame = requestAnimationFrame(tick)
        return
      }
      const raw = previous === null ? null : (now - previous) / 1000
      const delta = raw === null ? 1 / 60 : Math.min(0.1, raw)
      previous = now
      if (raw !== null) keepPace(raw, now / 1000)
      const quiet = still()
      if (!drag && !pinch) idle += delta
      flight = !quiet && options.current.fly && idle >= AUTO_AFTER ? Math.min(1, flight + delta / 1.5) : 0
      if (flight > 0) {
        flightClock += delta
        const w = flight * flight * (3 - 2 * flight)
        const k = 1 - Math.exp(-delta * 1.8 * w)
        target.yaw += 0.35 * w * delta
        target.pitch += (-0.27 + 0.14 * Math.sin(flightClock * 0.62 - 0.216) - target.pitch) * k
        if (held() === null) target.distance += (15 + 5 * Math.sin(flightClock * 0.48 - Math.PI / 2) - target.distance) * k
      }
      const ease = quiet || drag ? 1 : 1 - Math.exp(-delta * 22)
      pose.yaw += (target.yaw - pose.yaw) * ease
      pose.pitch += (target.pitch - pose.pitch) * ease
      const hold = held()
      if (hold !== null) target.distance = hold
      pose.distance += (target.distance - pose.distance) * (quiet || pinch ? 1 : 1 - Math.exp(-delta * 14))
      if (!quiet) {
        elapsed += delta
        move = nextTurn(delta)
      } else {
        move = [-1, 0, 0]
      }
      // the colour wave: its front glides across, slow to leave, slow to arrive
      if (wave) {
        const t = clamp((now - wave.start) / Math.max(1, options.current.waveDuration), 0, 1)
        const eased = t * t * t * (t * (t * 6 - 15) + 10)
        renderer.setWave(wave.dir, -WAVE_REACH + 2 * WAVE_REACH * eased)
        if (t >= 1) {
          wave = null
          renderer.setLook(lookNow())
          renderer.setWave(...WAVE_DONE)
        }
      }
      render()
      const settling = Math.abs(target.yaw - pose.yaw) + Math.abs(target.pitch - pose.pitch) > 0.0005 || Math.abs(target.distance - pose.distance) > 0.002
      if (!quiet || settling || wave) request()
      else previous = null
    }
    const request = () => {
      if (!frame && !document.hidden && onScreen) frame = requestAnimationFrame(tick)
    }
    kickRef.current = request
    const touched = () => {
      idle = 0
      flight = 0
    }

    // theme: follows the page unless set
    const applyRoom = () => {
      const mode = root.dataset.theme
      const dark = mode === "dark" || (mode !== "light" && probeRef.current !== null && pageIsDark(probeRef.current))
      renderer.setRoom(dark ? ROOMS.dark : ROOMS.light)
      request()
    }
    const themeWatch = new MutationObserver(applyRoom)
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] })
    const scheme = window.matchMedia("(prefers-color-scheme: dark)")
    scheme.addEventListener("change", applyRoom)
    root.addEventListener("glasscube:theme", applyRoom)

    const sizeWatch = new ResizeObserver(() => {
      renderer.resize()
      render()
    })
    sizeWatch.observe(root)
    const sight = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      previous = null
      if (onScreen) request()
      else if (frame) {
        cancelAnimationFrame(frame)
        frame = 0
      }
    })
    sight.observe(root)
    const onVisibility = () => {
      previous = null
      if (!document.hidden) request()
    }
    document.addEventListener("visibilitychange", onVisibility)
    reduced.addEventListener("change", request)

    // camera by hand: one pointer turns it, two pinch to zoom; wheel, keys
    const span = () => {
      const [a, b] = [...pointers.values()]
      return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
    }
    const startDrag = (id: number, x: number, y: number) => {
      drag = { id, x, y, width: clamp(root.clientWidth * 0.76, 320, 760) }
      root.dataset.dragging = ""
    }
    const finish = (event?: PointerEvent) => {
      if (event && !pointers.has(event.pointerId)) return
      for (const id of event ? [event.pointerId] : [...pointers.keys()]) {
        pointers.delete(id)
        if (orbit?.hasPointerCapture(id)) orbit.releasePointerCapture(id)
      }
      pose.yaw = target.yaw
      pose.pitch = target.pitch
      drag = null
      pinch = null
      if (pointers.size === 1) {
        const [[id, point]] = pointers
        startDrag(id, point.x, point.y)
      } else delete root.dataset.dragging
      request()
    }
    const onDown = (event: PointerEvent) => {
      if (!options.current.interactive || event.button !== 0 || pointers.size >= (canZoom() ? 2 : 1) || !orbit) return
      touched()
      orbit.setPointerCapture(event.pointerId)
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (pointers.size === 1) {
        target.yaw = pose.yaw
        target.pitch = pose.pitch
        startDrag(event.pointerId, event.clientX, event.clientY)
      } else {
        drag = null
        pinch = { span: span(), distance: target.distance }
      }
      request()
    }
    const onMove = (event: PointerEvent) => {
      const point = pointers.get(event.pointerId)
      if (!point) return
      point.x = event.clientX
      point.y = event.clientY
      idle = 0
      if (pinch) {
        target.distance = clampDistance((pinch.distance * pinch.span) / span())
        request()
        return
      }
      if (!drag || event.pointerId !== drag.id) return
      target.yaw += ((event.clientX - drag.x) * 2 * Math.PI) / drag.width
      target.pitch = clampPitch(target.pitch + (event.clientY - drag.y) * 0.008)
      drag.x = event.clientX
      drag.y = event.clientY
      request()
    }
    const onKey = (event: KeyboardEvent) => {
      if (!options.current.interactive || drag || event.altKey || event.ctrlKey || event.metaKey) return
      const arrows: Record<string, [number, number]> = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, -0.17], ArrowDown: [0, 0.17] }
      if (event.key === "Home") {
        pose.yaw = Math.atan2(Math.sin(pose.yaw), Math.cos(pose.yaw))
        Object.assign(target, front)
      } else if (canZoom() && ["+", "=", "-", "_"].includes(event.key)) {
        const closer = event.key === "+" || event.key === "="
        target.distance = clampDistance(target.distance * (closer ? 1 / 1.15 : 1.15))
      } else if (arrows[event.key]) {
        target.yaw += arrows[event.key][0]
        target.pitch = clampPitch(target.pitch + arrows[event.key][1])
      } else return
      event.preventDefault()
      touched()
      request()
    }
    const onWheel = (event: WheelEvent) => {
      if (!options.current.interactive || !canZoom() || (!options.current.wheelZoom && !event.ctrlKey)) return
      const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? root.clientHeight : 1
      const next = clampDistance(target.distance * Math.exp(event.deltaY * unit * (event.ctrlKey ? 0.012 : 0.0016)))
      // at the closest or farthest the wheel goes back to scrolling the page
      if (Math.abs(next - target.distance) < 1e-4 && !event.ctrlKey) return
      event.preventDefault()
      touched()
      target.distance = next
      request()
    }
    const onBlur = () => finish()
    orbit?.addEventListener("pointerdown", onDown)
    orbit?.addEventListener("pointermove", onMove)
    orbit?.addEventListener("pointerup", finish)
    orbit?.addEventListener("pointercancel", finish)
    orbit?.addEventListener("lostpointercapture", finish)
    orbit?.addEventListener("keydown", onKey)
    root.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("blur", onBlur)

    renderer.setLook(lookNow())
    applyRoom()
    renderer.resize()
    render()
    request()

    return () => {
      cancelAnimationFrame(frame)
      themeWatch.disconnect()
      sizeWatch.disconnect()
      sight.disconnect()
      scheme.removeEventListener("change", applyRoom)
      reduced.removeEventListener("change", request)
      root.removeEventListener("glasscube:theme", applyRoom)
      document.removeEventListener("visibilitychange", onVisibility)
      orbit?.removeEventListener("pointerdown", onDown)
      orbit?.removeEventListener("pointermove", onMove)
      orbit?.removeEventListener("pointerup", finish)
      orbit?.removeEventListener("pointercancel", finish)
      orbit?.removeEventListener("lostpointercapture", finish)
      orbit?.removeEventListener("keydown", onKey)
      root.removeEventListener("wheel", onWheel)
      window.removeEventListener("blur", onBlur)
      renderer.dispose()
      rendererRef.current = null
      kickRef.current = () => {}
      waveRef.current = () => {}
      canvas.remove()
    }
  }, [lookNow])

  // the caption: set once the page's font has loaded, then laid out by the renderer
  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let cancelled = false
    const place = async () => {
      const renderer = rendererRef.current
      if (!renderer) return
      if (!caption) {
        renderer.setCaption(null, 0)
        kickRef.current()
        return
      }
      const font = getComputedStyle(root).fontFamily || "sans-serif"
      try {
        await document.fonts.load(`${captionWeight} 128px ${font}`, caption)
      } catch {}
      if (cancelled || rendererRef.current !== renderer) return
      const field = captionField(caption, font, captionWeight)
      renderer.setCaption(field, distance ?? HERO.distance)
      kickRef.current()
    }
    place()
    return () => {
      cancelled = true
    }
  }, [caption, captionWeight, distance])

  // colours and glass follow the props
  React.useEffect(() => {
    rendererRef.current?.setLook(lookNow())
    kickRef.current()
  }, [lookKey, lookNow])

  // the cycle: every `cycleEvery` the next set flows in, round and round
  React.useEffect(() => {
    if (!cycleKey) return
    const list = cycleKey.split(",")
    if (list.length < 2) return
    cycleAt.current = 0
    rendererRef.current?.setLook(lookNow())
    kickRef.current()
    const timer = window.setInterval(() => {
      const from = lookNow()
      cycleAt.current = (cycleAt.current + 1) % list.length
      waveRef.current(from)
    }, Math.max(500, cycleEvery))
    return () => window.clearInterval(timer)
  }, [cycleKey, cycleEvery, lookNow])

  // a theme set by prop, or a change of autoplay, takes effect at once
  React.useEffect(() => {
    rootRef.current?.dispatchEvent(new Event("glasscube:theme"))
  }, [theme])
  React.useEffect(() => {
    kickRef.current()
  }, [autoplay])

  return (
    <div
      ref={rootRef}
      data-theme={theme === "auto" ? undefined : theme}
      role="group"
      aria-label={ariaLabel}
      className={["group relative isolate h-full min-h-80 w-full overflow-hidden select-none", className].filter(Boolean).join(" ")}
      style={{ background: "#c9c9cc", ...style }}
      {...rest}
    >
      <span ref={probeRef} aria-hidden="true" className="bg-background pointer-events-none absolute size-0 opacity-0" />
      {interactive && !failed ? (
        <button
          ref={orbitRef}
          type="button"
          aria-label="Move the camera around the cube"
          aria-describedby={hintId}
          className="absolute inset-0 z-10 cursor-grab touch-none bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset group-data-[dragging]:cursor-grabbing"
        />
      ) : null}
      <p id={hintId} className="sr-only">
        {zoom && distance === undefined
          ? "Drag to turn the camera, or use the arrow keys. Scroll, pinch, or press plus and minus to zoom. Home brings the camera back."
          : "Drag to turn the camera, or use the arrow keys. Home brings the camera back."}
      </p>
      {failed ? (
        <p className="absolute inset-x-6 bottom-8 z-10 text-center text-sm text-neutral-700">This browser cannot draw the 3D cube (WebGL 2 is off).</p>
      ) : null}
    </div>
  )
}

export default GlassCube
