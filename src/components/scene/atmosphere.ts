// The palette and the painted vertex colours are authored in display space.
const shared = `
  uniform float dusk, night, time, aspect, portrait, travel, motion;
  uniform vec2 focus;
  uniform sampler2D patina;

  vec3 palette(vec3 day, vec3 sunset, vec3 midnight) {
    return mix(mix(day, sunset, dusk), midnight, night);
  }
`;

export const skyVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1., 1.);
  }
`;

export const skyFragment =
  shared +
  `
  uniform sampler2D canopy;
  varying vec2 vUv;

  float line(float d, float w) {
    float aa = max(fwidth(d), .0008);
    return 1. - smoothstep(w - aa * .5, w + aa * .5, abs(d));
  }

  // The two scales are complementary: 20 subdivisions and 13 major markers.
  float calendar(vec2 p) {
    float r = length(p);
    float angle = atan(p.x, p.y) / 6.2831853;
    float a = abs(fract(20. * (angle + .001 * time + .08 * travel) + .5) - .5);
    float b = abs(fract(13. * (angle - .0018 * time - .06 * travel) + .5) - .5);
    float small = abs(fract(5. * a + .5) - .5);
    float rings = line(r - .166, .0008) + line(r - .194, .0007) + line(r - .201, .00045);
    float ticks = line(a, .029) * line(r - .181, .012) +
      line(small, .087) * line(r - .188, .004);
    float diamond = abs(r - .215) + b * .088;
    return min(1., rings + ticks + line(diamond - .008, .001) +
      line(diamond, .003) + line(b, .009) * line(r - .231, .007));
  }

  void main() {
    vec2 p = (vUv - .5) * vec2(aspect, 1.);
    float y = vUv.y - .12 * portrait;
    vec3 top = palette(vec3(.045,.38,.52), vec3(.17,.14,.35), vec3(.018,.016,.093));
    vec3 horizon = palette(vec3(1.,.84,.55), vec3(1.,.44,.16), vec3(.035,.27,.39));
    vec3 sky = mix(horizon, top, smoothstep(.39, .97, y + .07 * portrait));

    vec2 sun = (focus - .5) * vec2(aspect, 1.);
    sun.y += mix(.257, .157 + .078*travel, portrait) - .095 * (dusk - night) * motion;
    sun.x -= .43 * dusk * (1. - night) * (1. - portrait) * motion;
    vec2 delta = (p - sun) * (.91 + (.56 - .35*travel) * portrait);
    float r = length(delta);
    vec3 light = palette(vec3(1.,.81,.47),vec3(1.,.46,.15),vec3(.12,.62,.74));
    sky += light * (.33 - night * .17) * exp(-r * r * 8.);

    vec2 drift = vec2(time * .0018 + travel * .043, 0.);
    float cloud = texture2D(patina, p * vec2(.57,1.65) + drift).r;
    float wisps = texture2D(patina, p * vec2(.73,3.96) + drift).g;
    float cover = smoothstep(.47,.72,cloud * .81 + wisps * .19);
    sky = mix(sky, vec3(1.,.92,.74) * (1. - dusk * vec3(.03,.41,.57)),
      cover * (.24 + .64 * (1. - smoothstep(.42,.89,y))) * (1. - night));
    float band = abs(p.y - .2 - p.x * .39 + .11 * (cloud - .5));
    float galaxy = exp(-band * band * 29.) * pow(texture2D(patina, p * .77).g, 2.);
    sky += night * (galaxy * mix(vec3(.03,.53,.95),vec3(.99,.43,.64),cloud)
      + vec3(.04,.06,.14) * wisps);

    float disk = 1. - smoothstep(.141,.143,r);
    vec3 sunColor = mix(vec3(1.,.975,.77),vec3(.78,.97,1.),night);
    sky = mix(sky, sunColor, disk * (1. - .17 * night * cloud));
    sky += light * calendar(delta) * (.49 - .09 * night);

    // Greyscale distance plate: tree lines and cities fade into coloured valley haze.
    vec2 uv = vec2(.5 + p.x / max(2.,aspect), y + travel * .048);
    float depth = texture2D(canopy, uv).r;
    vec3 near = palette(vec3(.02,.18,.175),vec3(.085,.08,.16),vec3(.01,.035,.08));
    vec3 mist = mix(horizon, vec3(.50,.72,.59), (1.-dusk)*.5);
    vec3 forest = mix(mist, near, smoothstep(.0,.78,depth));
    forest += light * exp(-r*r*6.) * (1. - depth) * (.3 - .18 * night);
    sky = mix(sky,forest,smoothstep(.01,.15,depth));
    // The alpha channel holds a second, close silhouette of palm leaves.
    vec2 palmUv = vUv + vec2(.085*portrait + .07*travel, .028*travel*(1. - vUv.y));
    palmUv.x += .004*sin(time*.67 + 7.*palmUv.y);
    float leaf = texture2D(canopy,palmUv).a;
    sky = mix(vec3(.01,.08,.1) * (1. - night*.76),sky,leaf);
    gl_FragColor = vec4(sky,1.);
  }
`;

export const templeVertex = `
  attribute vec4 tint;
  varying vec3 vPos, vNormal;
  varying vec4 vTint;
  void main() {
    vTint = tint;
    vPos = position;
    vNormal = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

export const templeFragment =
  shared +
  `
  varying vec3 vPos, vNormal;
  varying vec4 vTint;
  void main() {
    vec3 n = normalize(vNormal);
    vec2 uv = vec2(vPos.x + vPos.z, vPos.y + .3*vPos.z);
    float grain = texture2D(patina, uv * .32).b;
    float moss = texture2D(patina, uv * .14).r;
    float sun = max(0., dot(n, normalize(vec3(-.82,.78 - dusk*.6,.56))));
    float sky = .5 + n.y * .5;
    vec3 fill = palette(vec3(.36,.48,.59), vec3(.4,.32,.52), vec3(.07,.16,.31));
    vec3 key = palette(vec3(1.1,.93,.64), vec3(.97,.56,.19), vec3(.16,.51,.85));
    vec3 color = vTint.rgb * (fill * (.62 + .66*sky) + key * sun);
    color += sky * vec3(.02,.05,.07);
    color *= .75 + .44*grain + .16*(moss-.4);
    color = mix(color, color * vec3(.65,.8,.57), smoothstep(.69,.85,moss + .08*grain));
    color *= 1. - .54*smoothstep(9.,15.,vPos.z);
    float stairs = smoothstep(.9,1.18,abs(vPos.x)) * (1. - smoothstep(1.22,2.14,abs(vPos.x)));
    float shadow = smoothstep(.44,.56,mod(vPos.y,.8)) * (1. - smoothstep(.56,.68,mod(vPos.y,.8)));
    color *= 1. - (.4 * shadow + .31 * stairs) * (1. - smoothstep(6.9,7.3,vPos.y));

    float fire = .92 + .05*sin(time*5. + vPos.y*4.) + .03*sin(time*9.);
    float warmth = .12*dusk + .88*night;
    float door = length((vPos - vec3(0.,7.92,1.96)) * vec3(1.,.95,1.));
    float rail = length(vec2(abs(vPos.x)-1.27, vPos.z + vPos.y*.673 - 8.05));
    color += vec3(1.,.39,.09) * warmth * fire *
      (vTint.a * 1.86 + 1.48*exp(-door*1.48) + .43*exp(-rail*2.45));
    float mist = (1. - smoothstep(-1.,3.8,vPos.y)) * .17;
    color = mix(color, palette(vec3(.32,.55,.49),vec3(.49,.2,.32),vec3(.05,.16,.24)),mist);
    color *= .14 + .86*smoothstep(-1.,.8,vPos.y);
    gl_FragColor = vec4(color,1.);
  }
`;
