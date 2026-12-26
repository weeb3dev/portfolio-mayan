// The palette and the painted vertex colours are authored in display space.
export const shared = `
  uniform float dusk, night, time, aspect, portrait, travel, motion;
  uniform vec2 focus;
  uniform sampler2D patina;

  vec3 palette(vec3 day, vec3 sunset, vec3 midnight) {
    return mix(mix(day, sunset, dusk), midnight, night);
  }
`;

// Ignition climbs the stairs in the same order on the stone and its light sprites.
export const ignition = `
  float lit(float y) {
    if (y > 7.25) return smoothstep(.665, .81, night);
    float stepHeight = .7 + .8*floor((y-.3)/.8);
    float start = .08 * max(stepHeight,0.);
    return smoothstep(start, start+.064, night);
  }
`;

// Stone and leaves share one sun, one shadow map and the light of the stair lamps.
export const light =
  ignition +
  `
  uniform highp sampler2DShadow shadowMap;
  uniform mat4 shadowMatrix;
  uniform float shadowTexel;

  vec3 sunRay() {
    return normalize(vec3(-.82,.78 - dusk*.6,.56));
  }
  float sunlit(vec3 p) {
    vec3 q = (shadowMatrix * vec4(p,1.)).xyz;
    if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.;
    float sum = 0.;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(i & 1, i >> 1) * 2. - 1.;
      sum += texture(shadowMap, vec3(q.xy + o * shadowTexel * .75, q.z));
    }
    return sum * .25;
  }
  vec3 illuminate(vec3 albedo, vec3 n, float sun) {
    float sky = .5 + n.y * .5;
    vec3 fill = palette(vec3(.36,.48,.59), vec3(.4,.32,.52), vec3(.07,.16,.31));
    vec3 key = palette(vec3(1.1,.93,.64), vec3(.97,.56,.19), vec3(.16,.51,.85));
    return albedo * (fill * (.62 + .66*sky) + key * sun) + sky * vec3(.02,.05,.07);
  }
  float flicker(float y) {
    return .92 + .05*sin(time*5. + y*4.) + .03*sin(time*9.);
  }
  // The masks (mask = 1) warm up evenly; stone and leaves follow the climbing flame.
  vec3 torchlight(vec3 p, float mask) {
    float rail = length(vec2(abs(p.x)-1.27, p.z + p.y*.673 - 8.05));
    float door = length((p - vec3(0.,7.92,1.96)) * vec3(1.,.95,1.));
    float ember = .12 * dusk;
    return vec3(1.,.39,.09) * flicker(p.y) * (.43*exp(-rail*2.45)*(ember + .88*mix(lit(p.y),night,mask))
      + 1.48*exp(-door*1.48)*(ember + .88*mix(lit(8.),night,mask)));
  }
  vec3 valley(vec3 color, float y) {
    float mist = (1. - smoothstep(-1.,3.8,y)) * .17;
    color = mix(color, palette(vec3(.32,.55,.49),vec3(.49,.2,.32),vec3(.05,.16,.24)),mist);
    return color * (.14 + .86*smoothstep(-1.,.8,y));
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
  uniform float diskScale;
  uniform vec2 sun, moon;
  varying vec2 vUv;

  float line(float d, float width) {
    float aa = max(fwidth(d), .0008);
    return 1. - smoothstep(width - aa*.5, width + aa*.5, abs(d));
  }

  // The two scales are complementary: 20 subdivisions and 13 major markers. They settle
  // into place on load, then turn against each other with the scroll.
  float calendar(vec2 p, float r) {
    float angle = atan(p.x, p.y + .00001) / 6.2831853;
    float turn = motion * (exp(-time*1.24)*.19 + .001*time + .24*travel);
    float a = abs(fract(20. * (angle + turn) + .5) - .5);
    float b = abs(fract(13. * (angle - turn*.8) + .5) - .5);
    float small = abs(fract(5. * a + .5) - .5);
    float rings = line(r - .166, .0008) + line(r - .194, .0007) + line(r - .201, .00045);
    float ticks = line(a, .029) * line(r - .181, .012) +
      line(small, .087) * line(r - .188, .004);
    float diamond = abs(r - .215) + b * .088;
    return min(1., rings + ticks + line(diamond - .008, .001) +
      line(diamond, .003) + line(b, .009) * line(r - .231, .007));
  }

  // One meteor every eleven seconds, on a new path each time.
  float meteor(vec2 p) {
    float turn = floor(time / 11.);
    float t = (time - turn * 11. - 5.) * 1.35;
    if (t < 0. || t > 1.) return 0.;
    vec2 seed = fract(sin(turn * vec2(12.99,78.23)) * 4375.85);
    vec2 way = normalize(vec2(seed.x < .5 ? -1. : 1., -.42 - .3*seed.y));
    vec2 from = vec2((seed.y - .5) * aspect * .7, .4 + .08*seed.x) - way*.1;
    vec2 q = p - from - way * t * .5;
    float tail = dot(q, -way);
    // Ahead of the head the exponentials below would overflow.
    if (tail < -.002) return 0.;
    float trail = max(tail, 0.);
    float off = abs(dot(q, vec2(-way.y, way.x)));
    return exp(-off*(900. + trail*2400.) - trail*17.) * smoothstep(-.002,.002,tail)
      * sin(3.1416*t);
  }

  void main() {
    vec2 p = (vUv - .5) * vec2(aspect, 1.);
    float y = vUv.y - .12 * portrait;
    vec3 top = palette(vec3(.045,.38,.52), vec3(.17,.14,.35), vec3(.018,.016,.093));
    vec3 horizon = palette(vec3(1.,.84,.55), vec3(1.,.44,.16), vec3(.035,.27,.39));
    vec3 sky = mix(horizon, top, smoothstep(.39, .97, y + .07 * portrait));

    // The sun leaves behind the ridge before the moon climbs out from behind the shrine.
    vec2 toSun = (p - sun) * diskScale, toMoon = (p - moon) * diskScale;
    float r = length(toSun), m = length(toMoon);
    vec3 warm = mix(vec3(1.,.81,.47), vec3(1.,.46,.15), dusk) * (1. - night);
    vec3 cool = vec3(.12,.62,.74) * night;
    sky += warm * .33 * exp(-r*r*8.) + cool * .16 * exp(-m*m*8.);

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

    sky += night * night * vec3(.75,.9,1.) * meteor(p) * .9;

    float set = 1. - smoothstep(.1,.4,night), rise = smoothstep(.5,.8,night);
    sky = mix(sky, vec3(1.,.975,.77), (1. - smoothstep(.141,.143,r)) * set);
    float maria = smoothstep(.4,.8,texture2D(patina, toMoon*.8 + .31).r);
    sky = mix(sky, vec3(.78,.97,1.) * (1. - .17*cloud - .05*maria),
      (1. - smoothstep(.141,.143,m)) * rise);
    bool moonrise = night > .45;
    float ring = calendar(moonrise ? toMoon : toSun, moonrise ? m : r);
    ring *= moonrise ? smoothstep(.45,.95,night) : 1. - smoothstep(.1,.42,night);
    sky += palette(vec3(1.,.81,.47),vec3(1.,.46,.15),vec3(.12,.62,.74)) * ring * (.49 - .09*night);

    // Greyscale distance plate: tree lines and cities fade into coloured valley haze.
    vec2 uv = vec2(.5 + p.x / max(2.,aspect), y + travel * .048);
    float depth = texture2D(canopy, uv).r;
    vec3 near = palette(vec3(.02,.18,.175),vec3(.085,.08,.16),vec3(.01,.035,.08));
    vec3 mist = mix(horizon, vec3(.50,.72,.59), (1.-dusk)*.5);
    vec3 forest = mix(mist, near, smoothstep(.0,.78,depth));
    forest += (warm * .3 * exp(-r*r*6.) + cool * .12 * exp(-m*m*6.)) * (1. - depth);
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
  light +
  `
  varying vec3 vPos, vNormal;
  varying vec4 vTint;
  void main() {
    vec3 n = normalize(vNormal);
    vec2 uv = vec2(vPos.x + vPos.z, vPos.y + .3*vPos.z);
    float grain = texture2D(patina, uv * .32).b;
    float moss = texture2D(patina, uv * .14).r;
    float mask = step(1.5, vTint.a);
    float facing = max(0., dot(n, sunRay()));
    float open = 1.;
    if (facing > 0. && night < 1. && mask < .5) open = sunlit(vPos + n*.045);
    // The far flank is already unlit; keep a little sun on its edges so the panels read.
    float flank = smoothstep(.2,.5,vPos.x - vPos.z);
    vec3 color = illuminate(vTint.rgb, n, facing * mix(1., open, (.88 - .7*flank) * (1. - night)));
    color *= .75 + .44*grain + .16*(moss-.4);
    // Stagger the joints in the stucco of the terraces.
    vec2 course = vec2(uv.x*1.6,vPos.y*4.98);
    course.x += floor(course.y)*.53;
    vec2 joint = abs(fract(course + (grain-.5)*.032) - .5);
    float split = smoothstep(.459,.5,max(joint.x,joint.y));
    color *= 1. - .21*split*(1.-abs(n.y))*step(1.55,abs(vPos.x))*step(vPos.y,7.2)*(1.-mask);
    color = mix(color, color * vec3(.65,.8,.57), smoothstep(.69,.85,moss + .08*grain));
    color *= 1. - .54*smoothstep(9.,15.,vPos.z) * (1. - .6*portrait*(1. - mask));
    float stairs = smoothstep(.9,1.18,abs(vPos.x)) * (1. - smoothstep(1.22,2.14,abs(vPos.x)));
    float shadow = smoothstep(.44,.56,mod(vPos.y,.8)) * (1. - smoothstep(.56,.68,mod(vPos.y,.8)));
    color *= 1. - (.4 * shadow + .31 * stairs) * (1. - smoothstep(6.9,7.3,vPos.y))
      * max(mask,smoothstep(.05,.3,vPos.y));

    float glow = vTint.a - 2.*mask;
    color += vec3(1.,.39,.09) * flicker(vPos.y) * glow * 1.86 * (.12*dusk + .88*mix(lit(vPos.y),night,mask));
    color += torchlight(vPos, mask);
    gl_FragColor = vec4(valley(color, vPos.y),1.);
  }
`;
