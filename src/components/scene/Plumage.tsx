import { useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type IUniform } from "three";

// Three staggered fans pivot behind the mask. Each quill has two curved vanes.
function crown(low: boolean) {
  const positions: number[] = [],
    indices: number[] = [];
  const segments = low ? 7 : 12;
  for (let layer = 0; layer < 3; layer++) {
    const count = 14 - 3 * layer;
    for (let i = -count; i <= count; i++) {
      for (let j = 0; j <= segments; j++) {
        const n = positions.length / 3;
        for (const edge of [-1, 0, 1]) positions.push(edge, j / segments, i + layer * 32);
        if (!j) continue;
        for (let k = n; k <= n + 1; k++) indices.push(k - 3, k - 2, k, k - 2, k + 1, k);
      }
    }
  }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(positions, 3))
    .setIndex(indices);
}

const vertex = `
  uniform float time, night, motion, portrait;
  varying vec2 vane;
  varying float level, flare, tune;
  void main() {
    level = floor(position.z / 32. + .5);
    float i = position.z - level * 32.;
    float span = i / (14. - level*3.);
    float side = abs(span);
    float t = position.y;
    vane = position.xy;
    tune = mod(abs(i), 2.);
    float begin = .72 + .065 * (1.-side) + .02 * level;
    flare = smoothstep(begin, begin+.17, night) * motion;
    float angle = span * mix(1.35, 1.66, flare);
    float wind = sin(1.56*time + side*5. + level*.28);
    angle += span * t * (.12 + .032*wind) * flare;
    float folded = 2.14 - side*.38;
    float full = 2.64 + 1.94*smoothstep(.27,.91,side);
    full *= (1.-portrait*.21 * side) * (1.-.15*level);
    float radius = mix(folded - .16*level, full, flare) * (1.-.09*tune);
    float r = mix(.86, radius, t);
    float width = mix(.13, .17+.13*side, flare) * pow(max(0.,sin(t*3.14159)),.58);
    vec2 dir = vec2(sin(angle),cos(angle));
    vec2 p = dir * r + vec2(dir.y,-dir.x)*position.x*width;
    float z = -.51 + level*.71 - .15*t - abs(position.x)*width*.33;
    z += flare*t*t*(.37*wind - .47);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x,10.9+p.y,z,1.);
  }
`;

const fragment = `
  uniform float time, night, dusk;
  varying vec2 vane;
  varying float level, flare, tune;
  void main() {
    float s = abs(vane.x), t = vane.y;
    float band = t - s*.086;
    float notch = fract(band*7. + tune*.35);
    if (notch < .11 * smoothstep(.42,.94,s)) discard;
    float gilt = max(step(.86,band),1. - smoothstep(.008,.028,abs(band-.72)));
    gilt = max(gilt,1.-smoothstep(.025,.085,s));
    vec3 jade = mix(vec3(.016,.19,.26),vec3(.11,.84,.74),t*t + level*.06);
    vec3 amber = mix(vec3(.52,.18,.03),vec3(1.,.84,.37),t);
    vec3 color = mix(jade, amber, abs(level - 1.) < .5 ? .89 : gilt);
    color *= (.85 + .15 * sign(vane.x) - .23*s + .08*tune);
    color *= .89 + .11 * sin(band*88.);
    color *= 1. - dusk*.26 - night*.13;
    color += vec3(1.,.84,.43) * gilt * flare * (.29+.18*sin(6.*t-2.*time));
    color += vec3(.3,.82,.73) * flare * pow(max(0.,sin(5.*t - 2.*time + level)),8.)*.17;
    gl_FragColor = vec4(color,1.);
  }
`;

export function Plumage({ low, uniforms }: { low: boolean; uniforms: Record<string, IUniform> }) {
  const geometry = useMemo(() => crown(low), [low]);
  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        args={[{ uniforms }]}
        vertexShader={vertex}
        fragmentShader={fragment}
        side={DoubleSide}
      />
    </mesh>
  );
}
