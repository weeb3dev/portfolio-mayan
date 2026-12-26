import * as THREE from "three";
import { AIR_GLSL, U } from "./uniforms";

const LIGHT_GLSL = /* glsl */ `
uniform vec3 uKeyDir, uKeyColor, uSkyLight, uGroundLight;
vec3 leafLight(vec3 n, vec3 view, float ao) {
  float wrap = max((dot(n, uKeyDir) + 0.35) / 1.35, 0.0);
  float through = pow(max(dot(view, uKeyDir), 0.0), 3.0) * 0.55;
  vec3 amb = mix(uGroundLight, uSkyLight, n.y * 0.5 + 0.5);
  return amb * ao + uKeyColor * (wrap * ao + through * ao);
}
`;

export function createLeafTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 120; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 98;
    const g = Math.round(110 + (i / 120) * 100 + rand() * 45);
    c.save();
    c.translate(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r);
    c.rotate(a + (rand() - 0.5) * 1.8);
    c.fillStyle = `rgb(${g},${g},${g})`;
    c.beginPath();
    const l = 13 + rand() * 13;
    c.moveTo(-l, 0);
    c.quadraticCurveTo(0, -l * 0.52, l, 0);
    c.quadraticCurveTo(0, l * 0.52, -l, 0);
    c.fill();
    c.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 2;
  return tex;
}

/** One leafy clump: cards on a squashed sphere, shaded with the sphere's normals so it reads as volume. */
export function buildClump(cards: number, cardSize: number) {
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const n = new THREE.Vector3();
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  const p = new THREE.Vector3();
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < cards; i++) {
    const y = 1 - ((i + 0.5) / cards) * 1.55;
    const h = Math.sqrt(1 - y * y);
    const a = i * golden;
    n.set(Math.cos(a) * h, y, Math.sin(a) * h);
    // Tilt each card away from the shell so clumps have depth from every angle.
    const tilt = n.clone().add(new THREE.Vector3(Math.sin(i * 12.9), Math.cos(i * 7.7), Math.sin(i * 4.1)).multiplyScalar(0.55)).normalize();
    u.set(0, 1, 0).cross(tilt).normalize();
    if (u.lengthSq() < 0.1) u.set(1, 0, 0);
    u.applyAxisAngle(tilt, i * 2.4);
    v.copy(tilt).cross(u);
    const centre = n.clone().multiplyScalar(0.72 + 0.16 * Math.sin(i * 5.3));
    const base = pos.length / 3;
    const size = cardSize * (0.85 + 0.3 * Math.abs(Math.sin(i * 3.1)));
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      p.copy(centre).addScaledVector(u, su * size).addScaledVector(v, sv * size);
      pos.push(p.x, p.y * 0.78, p.z);
      const sn = p.clone().normalize().lerp(n, 0.5).normalize();
      nrm.push(sn.x, sn.y, sn.z);
      uv.push(su * 0.5 + 0.5, sv * 0.5 + 0.5);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function createFoliageMaterial(leaf: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uLeaf: { value: leaf } },
    side: THREE.DoubleSide,
    alphaToCoverage: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vWP;
      varying vec3 vTint;
      varying float vAO;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5;
        float sway = sin(uTime * 0.8 + ph) + 0.5 * sin(uTime * 1.9 + ph * 2.0 + position.x * 3.0);
        wp.x += sway * 0.035 * (position.y + 1.0);
        wp.z += sway * 0.02 * (position.y + 1.0) + sin(uTime * 2.6 + position.z * 7.0 + ph) * 0.012;
        vN = normalize(mat3(instanceMatrix) * normal);
        vWP = wp.xyz;
        vTint = instanceColor;
        vAO = mix(0.16, 1.0, smoothstep(-0.75, 0.75, position.y)) * smoothstep(0.25, 0.95, length(position) + 0.12);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLeaf;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vWP;
      varying vec3 vTint;
      varying float vAO;
      ${AIR_GLSL}
      ${LIGHT_GLSL}
      void main() {
        vec4 t = texture2D(uLeaf, vUv);
        // Mips thin the alpha out with distance; sharpen it back so far trees keep their mass.
        float a = (t.a - 0.42) / max(fwidth(t.a), 0.0001) + 0.5;
        if (a < 0.05) discard;
        vec3 view = normalize(vWP - cameraPosition);
        vec3 col = vTint * (t.r * t.r * 1.5 + 0.12) * leafLight(normalize(vN), view, vAO);
        gl_FragColor = vec4(applyAir(col, vWP), clamp(a, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Palm plant for the foreground frame: arched ribs with paired leaflets. */
export function buildPalm(fronds: number, leaflets: number, seedStart: number, spread: number) {
  const pos: number[] = [];
  const nrm: number[] = [];
  const flex: number[] = [];
  let seed = seedStart;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, f: number[], ph: number) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (n.y < 0) n.negate();
    for (const [i, p] of [a, b, c].entries()) {
      pos.push(p.x, p.y, p.z);
      nrm.push(n.x, n.y, n.z);
      flex.push(f[i], ph);
    }
  };
  for (let f = 0; f < fronds; f++) {
    const az = (f / fronds - 0.5) * spread + (rand() - 0.5) * 0.35;
    const len = 0.9 + rand() * 0.7;
    const lift = 1.7 + rand() * 0.7;
    const phase = rand() * 6;
    const dir = new THREE.Vector3(Math.sin(az), 0, (rand() - 0.5) * 0.7);
    const at = (t: number) =>
      dir.clone().multiplyScalar(len * t).add(new THREE.Vector3(0, lift * Math.cos(az * 0.6) * (t - 0.62 * t * t), 0));
    for (let k = 0; k < leaflets; k++) {
      const t = 0.12 + (k / leaflets) * 0.88;
      const p = at(t);
      const q = at(Math.min(1, t + 0.05));
      const along = q.clone().sub(p).normalize();
      // Leaflets spread in the picture plane, so fronds read as feathers and not edge-on lines.
      const sideways = new THREE.Vector3(0, 0, 1).cross(along).normalize();
      const l = 0.5 * Math.sin(Math.min(1, t * 1.15 + 0.08) * Math.PI) ** 0.7 * (0.85 + rand() * 0.3) + 0.06;
      for (const s of [-1, 1]) {
        const tip = p.clone().addScaledVector(sideways, s * l * 0.62).addScaledVector(along, l * 0.7);
        tip.y -= l * 0.22;
        tip.z += s * l * 0.25;
        const belly = p.clone().lerp(tip, 0.45);
        const width = along.clone().multiplyScalar(0.032);
        tri(p, belly.clone().add(width), tip, [t, t, t + 0.25], phase);
        tri(p, tip, belly.sub(width), [t, t + 0.25, t], phase);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("aFlex", new THREE.Float32BufferAttribute(flex, 2));
  return g;
}

export function createPalmMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aFlex;
      uniform float uTime;
      varying vec3 vN;
      varying vec3 vWP;
      varying float vT;
      void main() {
        vec3 p = position;
        float s = sin(uTime * 0.9 + aFlex.y) * 0.05 + sin(uTime * 2.3 + aFlex.y * 3.0 + aFlex.x * 5.0) * 0.012;
        p.y += s * aFlex.x * aFlex.x;
        p.x += s * 0.6 * aFlex.x;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vWP = wp.xyz;
        vT = aFlex.x;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vWP;
      varying float vT;
      ${AIR_GLSL}
      ${LIGHT_GLSL}
      void main() {
        vec3 view = normalize(vWP - cameraPosition);
        // Kept dark on purpose: this is the backing the page text sits on.
        vec3 col = mix(vec3(0.016, 0.034, 0.02), vec3(0.05, 0.085, 0.03), vT * vT) * leafLight(normalize(vN), view, 0.35 + 0.5 * vT);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function createGroundMaterial() {
  const mat = new THREE.MeshLambertMaterial({ color: "#fff", dithering: true });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace("#include <fog_vertex>", "vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWP;
        uniform sampler2D uNoise;
        uniform float uFire, uOpen, uTime;
        uniform vec3 uFirePos[3];
        ${AIR_GLSL}`,
      )
      .replace(
        "#include <color_fragment>",
        `vec2 g = vWP.xz;
        vec4 n1 = texture2D(uNoise, g * 0.035);
        vec4 n2 = texture2D(uNoise, g * 0.21);
        float edge = (n1.r - 0.5) * 7.0 + (n2.g - 0.5) * 2.2;
        float plaza = 1.0 - smoothstep(11.5, 15.5, length(g * vec2(1.0, 0.92)) + edge);
        float road = 1.0 - smoothstep(1.35, 1.9, abs(g.x) + (n2.r - 0.5) * 1.1);
        road *= step(0.0, g.y);
        vec4 n3 = texture2D(uNoise, g * vec2(1.35, 0.9));
        vec3 grass = mix(vec3(0.045, 0.075, 0.028), vec3(0.135, 0.165, 0.06), n2.r);
        grass *= 0.45 + 1.1 * n3.g;
        vec3 dust = mix(vec3(0.36, 0.31, 0.22), vec3(0.5, 0.44, 0.32), n2.g);
        dust = mix(dust, grass * 1.3, smoothstep(0.48, 0.7, n1.g) * 0.75);
        vec3 col = mix(grass, dust, plaza * 0.75);
        col = mix(col, vec3(0.62, 0.56, 0.44) * (0.75 + 0.4 * n2.r), road * 0.85);
        // Contact shade where the pyramid meets the ground.
        vec2 q = max(abs(g) - 6.95, 0.0);
        col *= mix(0.45, 1.0, smoothstep(0.0, 1.1, length(q)));
        // The clearing ends in canopy shade, broken by a few patches of sun.
        float canopy = smoothstep(11.0, 17.0, length(g) + (n1.b - 0.5) * 6.0);
        col *= 1.0 - canopy * (0.72 - 0.5 * smoothstep(0.55, 0.72, n2.b));
        diffuseColor.rgb = col;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `for (int i = 0; i < 2; i++) {
          vec3 l = uFirePos[i] - vWP;
          float d2 = dot(l, l);
          float fl = 0.85 + 0.15 * sin(uTime * (9.0 + float(i) * 2.3) + float(i) * 4.0);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.36, 0.09) * uFire * fl * (l.y / sqrt(d2) + 0.15) * 9.0 / (1.0 + d2 * 0.9);
        }
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.13) * uOpen * 0.5 * exp(-length(max(abs(vWP.xz) - 7.2, 0.0)) * 0.55);`,
      )
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = applyAir(gl_FragColor.rgb, vWP);");
  };
  return mat;
}
