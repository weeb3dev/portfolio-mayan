import * as THREE from "three";
import { LIFT, PART_COUNT, TERRACE_H } from "../geometry/pyramid";
import { AIR_GLSL, U } from "./uniforms";

const VERT_PARS = /* glsl */ `
attribute vec4 aData;
attribute vec4 aGlyph;
varying vec4 vData;
varying vec4 vGlyph;
varying vec3 vP;
varying vec3 vN0;
varying vec3 vWP;
varying vec3 vWN;
#ifdef MOVING_PARTS
uniform vec2 uParts[${PART_COUNT}];
#endif
vec3 turnPart(vec3 p) {
  #ifdef MOVING_PARTS
  float a = uParts[int(aData.x + 0.5)].y;
  float c = cos(a), s = sin(a);
  return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  #else
  return p;
  #endif
}
float liftPart() {
  #ifdef MOVING_PARTS
  return uParts[int(aData.x + 0.5)].x;
  #else
  return 0.0;
  #endif
}
`;

const FRAG_PARS = /* glsl */ `
varying vec4 vData;
varying vec4 vGlyph;
varying vec3 vP;
varying vec3 vN0;
varying vec3 vWP;
varying vec3 vWN;
uniform sampler2D uNoise;
uniform sampler2D uAtlas;
uniform float uTime, uNight, uOpen, uGlyph, uFire;
uniform float uActive;
uniform vec3 uFirePos[3];
${AIR_GLSL}
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

struct Stone { vec3 color; float height; float rough; float glyph; float halo; };

Stone stoneAt() {
  Stone st;
  vec3 an = abs(vN0);
  vec2 uv = an.y > 0.75 ? vP.xz : (an.x > an.z ? vP.zy : vP.xy);
  float carved = step(0.5, vData.z) * step(vData.z, 1.5);
  float isFloor = step(1.5, vData.z) * step(vData.z, 2.5);

  vec4 big = texture2D(uNoise, uv * 0.045 + 0.13);
  vec4 fine = texture2D(uNoise, uv * 0.42);

  // Coursed limestone blocks; joints fade out before they can shimmer.
  float rowH = 0.111;
  float v = uv.y + (texture2D(uNoise, uv * 0.06).g - 0.5) * 0.05;
  float row = floor(v / rowH);
  float w = 0.15 + 0.17 * h21(vec2(row, 3.7));
  float x = uv.x / w + h21(vec2(row, 9.1)) * 7.0;
  vec2 f = vec2(fract(x), fract(v / rowH));
  float id = h21(vec2(floor(x), row));
  vec2 d = min(f, 1.0 - f) * vec2(w, rowH);
  float px = max(fwidth(uv.x), fwidth(uv.y));
  float seen = (1.0 - smoothstep(0.012, 0.04, px)) * (1.0 - carved);
  float joint = smoothstep(0.0, 0.012 + px, min(d.x, d.y));

  vec3 pale = vec3(0.71, 0.61, 0.45);
  vec3 grey = vec3(0.42, 0.385, 0.33);
  vec3 col = mix(pale, grey, smoothstep(0.35, 0.8, big.r) * 0.75);
  col *= 0.86 + 0.28 * fine.r;
  col *= mix(1.0, 0.8 + 0.4 * id, (1.0 - carved) * 0.8);
  col *= mix(1.0, mix(0.7, 1.0, joint), seen);

  // Rain streaks down the walls, lichen where water sits.
  float wall = 1.0 - smoothstep(0.4, 0.8, an.y);
  float streak = texture2D(uNoise, vec2(uv.x * 0.55, uv.y * 0.035 + 0.4)).g;
  col *= 1.0 - wall * 0.5 * smoothstep(0.52, 0.8, streak);
  float lichen = smoothstep(0.55, 0.85, texture2D(uNoise, uv * 0.12 + 0.5).g + (1.0 - vData.y) * 0.22);
  col = mix(col, vec3(0.19, 0.225, 0.13), lichen * mix(0.4, 0.62, isFloor));

  // Hematite red, surviving in sheltered corners as it does on the real buildings.
  float paint = smoothstep(0.62, 0.82, big.g + (1.0 - vData.y) * 0.18) * (1.0 - lichen);
  col = mix(col, vec3(0.42, 0.105, 0.06), paint * mix(0.24, 0.5, carved));

  col *= 1.0 + 0.22 * carved;

  st.height = seen * joint * 0.012 + seen * id * 0.006 + fine.r * 0.012 * (1.0 - smoothstep(0.01, 0.05, px));
  st.rough = 0.93;
  st.glyph = 0.0;
  st.halo = 0.0;

  if (vGlyph.z > -0.5) {
    vec2 g = vGlyph.xy;
    float inside = step(0.0, g.x) * step(g.x, 1.0) * step(0.0, g.y) * step(g.y, 1.0);
    float cell = floor(vGlyph.z + 0.5);
    vec2 cr = vec2(mod(cell, 8.0), floor(cell / 8.0));
    vec2 gu = (cr + vec2(clamp(g.x, 0.01, 0.99), 1.0 - clamp(g.y, 0.01, 0.99))) / vec2(8.0, 5.0);
    vec2 s = texture2D(uAtlas, gu).rg * inside;
    st.glyph = s.r;
    st.halo = s.g;
    st.height += s.r * 0.05;
    // Pigment and grime settle in the recesses; the relief catches the light.
    col = mix(col * vec3(0.5, 0.4, 0.36), col * 1.18, smoothstep(0.1, 0.8, s.r));
  }
  st.color = col;
  return st;
}
`;

const NORMAL = /* glsl */ `
{
  vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
  vec3 r1 = cross(-dy, normal), r2 = cross(normal, -dx);
  float det = dot(-dx, r1);
  vec3 grad = (dFdx(st.height) * r1 + dFdy(st.height) * r2) / (abs(det) + 1e-9) * sign(det);
  normal = normalize(normal - clamp(grad, -1.1, 1.1));
}
`;

const EMISSIVE = /* glsl */ `
{
  vec3 wn = normalize(vWN);
  vec3 emberCol = vec3(1.0, 0.36, 0.09);
  vec3 jade = vec3(0.10, 0.78, 0.56);
  vec3 gold = vec3(1.0, 0.62, 0.2);

  for (int i = 0; i < 3; i++) {
    vec3 l = uFirePos[i] - vWP;
    float d2 = dot(l, l);
    float fl = 0.85 + 0.15 * sin(uTime * (9.0 + float(i) * 2.3) + float(i) * 4.0) * sin(uTime * 5.7 + float(i));
    totalEmissiveRadiance += diffuseColor.rgb * emberCol * uFire * fl * max(dot(wn, l / sqrt(d2)) * 0.75 + 0.25, 0.0) * 5.0 / (1.0 + d2 * 1.1);
  }

  float seam = vData.w;
  if (vData.z > 2.5) {
    float flick = 0.82 + 0.18 * texture2D(uNoise, vec2(vP.x * 0.2 + vP.z * 0.2, uTime * 0.12 + vP.y * 0.1)).r;
    bool tier = vData.x < 8.5;
    // Temple rooms are lit by the braziers; the tiers only by their own opening.
    vec3 heat = mix(emberCol, gold, 0.45) * seam * seam * flick * (tier ? uOpen : max(uFire, uOpen));
    if (tier) {
      // Stepped-fret screen in front of the light, the same motif as the page dividers.
      float along = abs(vN0.x) > abs(vN0.z) ? vP.z : vP.x;
      float v = fract(vP.y / ${TERRACE_H.toFixed(4)}) * ${(TERRACE_H / LIFT).toFixed(4)};
      float soft = fwidth(along) * 3.0;
      float tri = abs(fract(along / 0.46) - 0.5) * 2.0;
      float level = floor(tri * 4.0 + 0.001) / 3.0;
      float hole = smoothstep(-0.06 - soft, 0.06 + soft, v - (0.12 + level * 0.62));
      hole *= 1.0 - smoothstep(0.86, 0.92, v);
      heat *= mix(0.1, 1.25, hole) * (0.7 + 0.5 * v);
    }
    totalEmissiveRadiance += heat * 1.7;
  } else if (seam > 0.0) {
    totalEmissiveRadiance += (diffuseColor.rgb * 1.6 + 0.12) * mix(emberCol, gold, seam * 0.5) * pow(seam, 2.2) * uOpen * 1.15;
    #ifdef READER
    totalEmissiveRadiance += gold * uGlyph * 0.5;
    #endif
  }

  if (vGlyph.z > -0.5) {
    float wave = 0.5 + 0.5 * sin(vGlyph.w * 12.566 - uTime * 0.55);
    float lit = 0.35 + 0.65 * wave * wave;
    float chosen = step(-0.5, uActive) * (1.0 - smoothstep(0.012, 0.03, abs(fract(vGlyph.w - uActive + 0.5) - 0.5)));
    vec3 ink = mix(jade, gold, chosen);
    totalEmissiveRadiance += ink * (st.glyph * 1.25 + st.halo * st.halo * 0.28) * (lit + chosen * 1.2) * uGlyph;
  }
}
`;

const AO = /* glsl */ `
reflectedLight.indirectDiffuse *= vData.y;
reflectedLight.directDiffuse *= mix(1.0, vData.y, 0.45);
reflectedLight.indirectSpecular *= vData.y;
`;

export type StoneOptions = { movingParts?: boolean; reader?: boolean; active?: { value: number } };

function vertexTransform(src: string) {
  return src
    .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\nobjectNormal = turnPart(objectNormal);`)
    .replace("#include <begin_vertex>", `vec3 transformed = turnPart(position);\ntransformed.y += liftPart();`);
}

export function createStoneMaterial({ movingParts = false, reader = false, active }: StoneOptions = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0, dithering: true });
  const uActive = active ?? { value: -10 };
  mat.defines = { ...mat.defines, ...(movingParts && { MOVING_PARTS: "" }), ...(reader && { READER: "" }) };
  mat.shadowSide = THREE.DoubleSide;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, { uActive });
    shader.vertexShader = vertexTransform(shader.vertexShader)
      .replace("#include <common>", `#include <common>\n${VERT_PARS}`)
      .replace(
        "#include <fog_vertex>",
        `vData = aData; vGlyph = aGlyph; vP = position; vN0 = normal;
        vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWN = mat3(modelMatrix) * objectNormal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_PARS}`)
      .replace("#include <color_fragment>", "Stone st = stoneAt();\ndiffuseColor.rgb = st.color;")
      .replace("#include <normal_fragment_maps>", NORMAL)
      .replace("#include <emissivemap_fragment>", EMISSIVE)
      .replace("#include <aomap_fragment>", AO)
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = applyAir(gl_FragColor.rgb, vWP);");
  };
  mat.customProgramCacheKey = () => `stone-${movingParts}-${reader}`;
  return mat;
}

/** Shadow pass twin, so the terraces cast from where they have actually moved to. */
export function createStoneDepthMaterial() {
  const mat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  mat.defines = { MOVING_PARTS: "" };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uParts = U.uParts;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_PARS}`)
      .replace("#include <begin_vertex>", `vec3 transformed = turnPart(position);\ntransformed.y += liftPart();`);
  };
  mat.customProgramCacheKey = () => "stone-depth";
  return mat;
}
