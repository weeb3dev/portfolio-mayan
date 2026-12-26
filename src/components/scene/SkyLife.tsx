import { useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type IUniform } from "three";
import { randomStream } from "./sanctuary";

const starVertex = `
  uniform float time, night, portrait, pixelRatio;
  varying float brightness;
  void main() {
    float seed = position.z;
    float pulse = sin(seed * 4567. + time * (1.3 + 3. * seed));
    brightness = smoothstep(.08, .84, night) * (.69 + .3 * pulse)
      * smoothstep(.12,.28,position.y - .24 * portrait);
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
    float seed = position.z;
    float t = time * .29 + seed * 18.;
    float x = fract(.36 + time * .023 + seed * .19) - .5;
    float y = .26 + seed*.24 + sin(t)*.042 + portrait*.24 + travel*.13;
    vec2 wing = position.xy;
    wing.y *= .57 + .54 * sin(time*4. + seed*17.);
    wing.y += wing.x * sin(t) * .3;
    gl_Position = vec4(vec2(x*2., y) + wing*vec2(1./aspect,1.)*(.013+.013*seed),.9998,1.);
    opacity = (1. - night) * smoothstep(0.,.04,.5-abs(x));
  }
`;

export function SkyLife({ low, uniforms }: { low: boolean; uniforms: Record<string, IUniform> }) {
  const [stars, birds] = useMemo(() => {
    const random = randomStream(303);
    const sky: number[] = [],
      flock: number[] = [];
    for (let i = 0; i < (low ? 460 : 1800); i++) sky.push(random() * 2 - 1, random(), random());
    for (let i = 0; i < 9; i++) {
      const seed = random();
      for (const s of [-1, 1]) {
        flock.push(
          0,
          -0.25,
          seed,
          s * 0.5,
          0.43,
          seed,
          s,
          0.58,
          seed,
          0,
          -0.25,
          seed,
          s * 0.5,
          0.43,
          seed,
          s * 0.44,
          0.08,
          seed,
        );
      }
    }
    return [sky, flock].map((data) =>
      new BufferGeometry().setAttribute("position", new Float32BufferAttribute(data, 3)),
    );
  }, [low]);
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
