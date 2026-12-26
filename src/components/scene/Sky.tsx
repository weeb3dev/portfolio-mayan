import { useMemo } from "react";
import * as THREE from "three";
import { U } from "./materials/uniforms";

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}
`;

const FRAG = /* glsl */ `
varying vec3 vDir;
uniform sampler2D uNoise;
uniform vec3 uZenith, uMid, uHorizon, uSunDir, uMoonDir, uSunTint, uFogSun, uFogColor;
uniform float uNight, uDusk, uTime;
uniform vec3 uBand, uBandAxis;

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);

  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.26, up));
  col = mix(col, uZenith, smoothstep(0.14, 0.72, up));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uFogSun * (pow(sd, 6.0) * 0.32 + pow(sd, 48.0) * 0.5) * (1.0 - uNight);
  col += uSunTint * smoothstep(0.99925, 0.99955, dot(d, uSunDir)) * 6.0 * (1.0 - uNight);

  // Thin high cloud, projected on a flat layer so it recedes to the horizon.
  vec2 cuv = d.xz / (d.y + 0.16);
  float c1 = texture2D(uNoise, cuv * vec2(0.055, 0.12) + vec2(uTime * 0.0012, 0.2)).r;
  float c2 = texture2D(uNoise, cuv * vec2(0.17, 0.31) - vec2(uTime * 0.0021, 0.0)).g;
  float cloud = smoothstep(0.52, 0.95, c1 * 0.7 + c2 * 0.4) * smoothstep(0.02, 0.2, d.y);
  vec3 cloudCol = mix(uHorizon, vec3(1.0, 0.95, 0.88) * dot(uHorizon, vec3(0.4)), 0.35) * 1.25 + uFogSun * pow(sd, 3.0) * 0.4;
  col = mix(col, cloudCol, cloud * mix(0.5, 0.08, uNight) * (1.0 - smoothstep(0.22, 0.48, up)));

  // Milky Way: the Classic Maya saw it standing upright as the World Tree.
  float lat = dot(d, uBand);
  vec3 across = cross(uBand, uBandAxis);
  float lon = atan(dot(d, across), dot(d, uBandAxis));
  vec2 muv = vec2(lon * 0.32, lat * 0.55);
  float n1 = texture2D(uNoise, muv + 0.3).r;
  float n2 = texture2D(uNoise, muv * 3.1 + 0.7).g;
  float n3 = texture2D(uNoise, muv * 8.0).r;
  float wide = exp(-pow(lat * 3.4, 2.0));
  float core = exp(-pow((lat + (n1 - 0.5) * 0.14) * 8.5, 2.0));
  float dust = smoothstep(0.42, 0.72, n1 * 0.55 + n2 * 0.5) * exp(-pow((lat - 0.015) * 9.0, 2.0));
  float glow = wide * 0.26 * (0.5 + n2) + core * (0.4 + 0.8 * n2 * n3 * 2.0);
  vec3 milk = mix(vec3(0.16, 0.25, 0.5), vec3(0.82, 0.66, 0.6), core * (0.3 + 0.5 * n1));
  float night2 = uNight * uNight;
  col += milk * glow * (1.0 - dust * 0.85) * night2 * 0.4 * smoothstep(-0.02, 0.3, d.y);

  // Full moon, opposite the setting sun.
  float md = dot(d, uMoonDir);
  float disc = smoothstep(0.99972, 0.99978, md);
  vec3 mx = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
  vec2 mp = vec2(dot(d, mx), dot(d, cross(mx, uMoonDir))) * 40.0;
  float maria = texture2D(uNoise, mp * 0.22 + 0.4).r;
  vec3 moon = vec3(1.0, 0.93, 0.8) * mix(0.55, 1.35, smoothstep(0.3, 0.62, maria));
  float moonUp = smoothstep(0.35, 0.8, uNight);
  col = mix(col, moon * 1.5, disc * moonUp);
  col += vec3(0.5, 0.56, 0.72) * (pow(max(md, 0.0), 900.0) * 0.42 + pow(max(md, 0.0), 60.0) * 0.09) * moonUp;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Breaks up banding in the dark gradients.
  gl_FragColor.rgb += (texture2D(uNoise, gl_FragCoord.xy / 256.0).b - 0.5) / 128.0;
}
`;

/** View azimuth of the night shots; the Milky Way stands along it, leaning slightly. */
const AZ = 0.55;

export function Sky() {
  const material = useMemo(() => {
    const view = new THREE.Vector3(-Math.sin(AZ), 0.35, -Math.cos(AZ)).normalize();
    const side = new THREE.Vector3(Math.cos(AZ), 0, -Math.sin(AZ));
    const band = side.multiplyScalar(0.96).add(new THREE.Vector3(0, 0.3, 0));
    band.addScaledVector(view, -band.dot(view)).normalize();
    return new THREE.ShaderMaterial({
      uniforms: { ...U, uBand: { value: band }, uBandAxis: { value: view } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.BackSide,
      depthWrite: false,
    });
  }, []);

  return (
    <mesh material={material} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[1, 24, 16]} />
    </mesh>
  );
}
