import { useEffect, useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type IUniform } from "three";
import { randomStream } from "./sanctuary";

const starVertex = `
  uniform float time, night, portrait, pixelRatio, aspect, diskScale;
  uniform vec2 moon;
  varying float brightness;
  void main() {
    float seed = position.z;
    float pulse = sin(seed * 4567. + time * (1.3 + 3. * seed));
    brightness = smoothstep(.08, .84, night) * (.69 + .3 * pulse)
      * smoothstep(.12,.28,position.y - .24 * portrait);
    brightness *= smoothstep(.15,.23,length(position.xy*vec2(aspect,1.)*.5 - moon)*diskScale);
    gl_Position = vec4(position.xy, .9999, 1.);
    gl_PointSize = pixelRatio * (1.45 + pow(seed, 18.) * (9. + 2. * pulse));
  }
`;

const starFragment = `
  varying float brightness;
  void main() {
    vec2 p = abs(2. * gl_PointCoord - 1.);
    float rays = exp(-min(p.x,p.y)*17.) * max(0.,1. - length(p));
    gl_FragColor = vec4(.86,.96,1.,brightness * (rays + exp(-dot(p,p)*5.)));
  }
`;

const flockVertex = `
  uniform float time, night, aspect, portrait, travel;
  varying float opacity;
  void main() {
    float seed = fract(position.z);
    float group = floor(position.z);
    float t = time * .37 + seed * 18.;
    float x = fract(.3 + time * .031 + seed * .18 + group*.34) - .5;
    float y = .27 + seed*.19 + sin(t)*.081 + portrait*.24 + travel*.11 + .12*group;
    vec2 wing = position.xy;
    wing.y += abs(wing.x)*.51*sin(time*5. + seed*17.) + wing.x * sin(t) * .26;
    float scale = (.025+.019*seed) * (1.-.18*group) * (1.-.37*portrait);
    gl_Position = vec4(vec2(x*2., y) + wing*vec2(1./aspect,1.)*scale,.9998,1.);
    opacity = (1. - night) * smoothstep(0.,.04,.5-abs(x));
  }
`;

export function SkyLife({ low, uniforms }: { low: boolean; uniforms: Record<string, IUniform> }) {
  const [stars, birds] = useMemo(() => {
    const random = randomStream(303);
    const sky: number[] = [],
      flock: number[] = [];
    for (let i = 0; i < (low ? 460 : 1800); i++) sky.push(random() * 2 - 1, random(), random());
    for (let i = 0; i < 21; i++) {
      const seed = Math.floor(i / 7) + ((i % 7) + random() * 0.57) / 7;
      for (const s of [-1, 1]) {
        const shoulder = [s * 0.51, 0.31, seed],
          tip = [s, 0.29, seed],
          elbow = [s * 0.5, 0.17, seed];
        flock.push(
          0,
          0.06,
          seed,
          ...shoulder,
          ...elbow,
          ...elbow,
          ...shoulder,
          ...tip,
          0,
          0.06,
          seed,
          ...elbow,
          0,
          -0.16,
          seed,
          0,
          0.14,
          seed,
          s * 0.12,
          0,
          seed,
          0,
          -0.23,
          seed,
        );
      }
    }
    return [sky, flock].map((data) =>
      new BufferGeometry().setAttribute("position", new Float32BufferAttribute(data, 3)),
    );
  }, [low]);
  useEffect(
    () => () => {
      stars.dispose();
      birds.dispose();
    },
    [stars, birds],
  );
  return (
    <>
      <points geometry={stars} frustumCulled={false}>
        <shaderMaterial
          args={[{ uniforms }]}
          vertexShader={starVertex}
          fragmentShader={starFragment}
          transparent
          depthWrite={false}
        />
      </points>
      <mesh geometry={birds} frustumCulled={false}>
        <shaderMaterial
          args={[{ uniforms }]}
          vertexShader={flockVertex}
          fragmentShader="varying float opacity; void main(){gl_FragColor=vec4(.06,.14,.16,opacity);}"
          transparent
          depthWrite={false}
          side={DoubleSide}
          forceSinglePass
        />
      </mesh>
    </>
  );
}
