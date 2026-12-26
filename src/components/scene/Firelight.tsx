import { useEffect, useMemo } from "react";
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, type IUniform } from "three";
import { ignition } from "./atmosphere";
import { randomStream } from "./sanctuary";

const vertex = `
  uniform float time, height, night, dusk;
  ${ignition}
  attribute float kind;
  varying float brightness, type;
  void main() {
    vec3 p = position;
    type = kind;
    float size = .93;
    float phase = 3. * p.x + 5. * p.y;
    brightness = lit(p.y) * (.64 + .09*sin(time*4. + phase));
    if (kind == 1.) {
      size = 2.1;
      brightness = lit(8.);
    } else if (kind > 2.) {
      float t = fract(time*(.21 + .1*p.x) + p.y);
      p = vec3(.5*sin(p.y*40. + t*5.)*t, 8.2 + 3.4*t, 1.9 + .3*t);
      brightness = lit(8.) * smoothstep(0.,.1,t) * pow(1. - t,1.5);
      size = .2;
    } else if (kind > 1.) {
      float t = time + phase;
      p += vec3(sin(t*.32), cos(t*.7), sin(t*.15))*.59;
      brightness = (.08*dusk + .55*night) * pow(.5+.5*sin(t*1.76),2.);
      size = .28;
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
    gl_PointSize = size * height * projectionMatrix[1][1] * .5 / gl_Position.w;
  }
`;

const fragment = `
  uniform float time;
  varying float brightness, type;
  void main() {
    vec2 p = gl_PointCoord - .5;
    float d = length(p);
    vec3 c = vec3(1.,.37,.06) * exp(-d*d*23.);
    if (abs(type - 1.) < .5) {
      float h = .71 - gl_PointCoord.y;
      p.x += h * (.12*sin(time*6. + h*9.) + .04*cos(time*15. - h*16.));
      float plume = max(0., h) * (6. + .85*sin(time*8.));
      c += vec3(1.,.84,.31)*exp(-abs(p.x)*10. - plume*plume*.32)*4.*smoothstep(-.05,.04,h);
    }
    if (type > 1.5) c += vec3(2.,1.9,.62)*exp(-d*d*195.);
    gl_FragColor = vec4(c,brightness);
  }
`;

export function Firelight({ low, uniforms }: { low: boolean; uniforms: Record<string, IUniform> }) {
  const sparks = useMemo(() => {
    const positions = [0, 8.31, 1.83];
    const kinds = [1];
    const random = randomStream(89);
    for (const s of [-1, 1]) {
      for (let i = 1; i < 18; i += 2) {
        positions.push(s * 1.27, i * 0.4 + 0.3, 8.01 - (i * 4.85) / 18);
        kinds.push(0);
      }
    }
    for (let i = 0; i < (low ? 75 : 180); i++) {
      positions.push(random() * 34 - 17, random() * 6, 8 + random() * 8);
      kinds.push(2);
    }
    // Embers climb out of the brazier once it has caught.
    for (let i = 0; i < (low ? 12 : 26); i++) {
      positions.push(random(), random(), 0);
      kinds.push(3);
    }
    return new BufferGeometry()
      .setAttribute("position", new Float32BufferAttribute(positions, 3))
      .setAttribute("kind", new Float32BufferAttribute(kinds, 1));
  }, [low]);
  useEffect(() => () => sparks.dispose(), [sparks]);
  return (
    <points geometry={sparks} frustumCulled={false}>
      <shaderMaterial
        args={[{ uniforms }]}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}
