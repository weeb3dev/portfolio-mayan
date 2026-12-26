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
  uniform sampler2D canopy, inscription;
  uniform float eclipse, sunScale;
  uniform vec2 sun;
  varying vec2 vUv;

  float line(float d, float width) {
    float aa = max(fwidth(d), .0008);
    return 1. - smoothstep(width - aa*.5, width + aa*.5, abs(d));
  }

  // The 20 day marks and 13 diamonds turn in opposite directions. The reader
  // stays at the zenith so the date is always today's, even when scrubbing.
  vec3 calendar(vec3 sky, vec2 p, float r) {
    float angle = atan(p.x,p.y);
    float turn = angle / 6.2831853;
    float wind = motion * (exp(-time*1.24)*.19 + travel*.36 + time*.009);
    float a = abs(fract(20.*(turn+wind)+.5)-.5);
    float b = abs(fract(13.*(turn-wind*.77)+.5)-.5);
    float small = abs(fract(5.*a+.5)-.5);
    float rings = line(r-.158,.00085) + line(r-.2,.00085) + line(r-.205,.00045);
    float ticks = line(a,.024)*line(r-.18,.015) + line(small,.081)*line(r-.19,.005);
    float diamond = abs(r-.218) + b*.094;
    float gems = line(diamond-.008,.001) + line(diamond,.003) + line(b,.012)*line(r-.233,.006);
    float span = mix(.77,1.,portrait);
    float reader = 1.-smoothstep(span,span+.09,abs(angle));
    float band = line(r-.179,.021);
    vec3 metal = mix(vec3(1.,.94,.69), vec3(.52,.87,1.),night);
    sky = mix(sky,vec3(.031,.128,.16),band * (.11+.8*reader));
    float marks = rings + ticks*(1.-reader) + gems;
    sky = mix(sky,metal,min(marks,1.)*.84);
    vec2 uv = vec2(.5+.5*angle/span,.5-(r-.179)/.041);
    float ink = texture2D(inscription,uv).r * band * reader;
    return mix(sky,vec3(1.,.94,.75),min(1.,ink*1.3));
  }

  void main() {
    vec2 p = (vUv - .5) * vec2(aspect, 1.);
    float y = vUv.y - .12 * portrait;
    vec3 top = palette(vec3(.045,.38,.52), vec3(.17,.14,.35), vec3(.018,.016,.093));
    vec3 horizon = palette(vec3(1.,.84,.55), vec3(1.,.44,.16), vec3(.035,.27,.39));
    vec3 sky = mix(horizon, top, smoothstep(.39, .97, y + .07 * portrait));

    vec2 delta = (p - sun) * sunScale;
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
    vec3 moon = vec3(.87,1.,1.);
    if (r < .144 && night > 0.) {
      vec2 sphere = delta / (.124 + sqrt(max(0.,.02 - r*r)));
      float basalt = texture2D(patina, sphere*.63).g + .27*texture2D(patina,sphere*1.65).b;
      moon -= vec3(.27,.2,.14) * smoothstep(.51,.81,basalt);
      moon -= vec3(.18,.13,.04) * smoothstep(.03,.15,r + delta.x*.43);
    }
    sky = mix(sky, mix(vec3(1.,.975,.77),moon,night), disk);
    // Annular eclipse. Sample along the radial direction so the corona
    // lengthens into filaments, rather than drawing concentric circles.
    vec2 axis = delta / max(r,.001);
    float activity = texture2D(patina, axis*.31 + drift + delta*.34).g;
    float flare = exp(-abs(r-.142)*(52. - 41.*activity));
    sky += light * flare * (.26 + 1.2*activity*eclipse) * (1.-.79*night);
    sky += vec3(.12,.48,.71) * night * exp(-length(p-(focus-.5)*vec2(aspect,1.)-vec2(0.,.3))*5.)*(1.-disk);
    float occult = length(delta + vec2(.313,.073)*(1.-eclipse));
    vec3 ash = mix(vec3(.051,.037,.116),vec3(.37,.086,.061),pow(min(1.,occult*7.),4.));
    sky = mix(sky,ash,(1.-smoothstep(.129,.132,occult))*smoothstep(.08,.45,eclipse)*(1.-night));
    sky += vec3(1.,.67,.36)*exp(-abs(r-.14)*86.)*pow(eclipse,6.)*(1.-night);
    if (r > .15 && r < .25 && night < .93) {
      sky = mix(sky, calendar(sky,delta,r), 1.-smoothstep(.06,.93,night));
    }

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

// Ignition climbs the stairs in the same order on the stone and its light sprites.
export const ignition = `
  float lit(float y) {
    if (y > 7.25) return smoothstep(.665, .81, night);
    float stepHeight = .7 + .8*floor((y-.3)/.8);
    float start = .08 * max(stepHeight,0.);
    return smoothstep(start, start+.064, night);
  }
`;

export const templeFragment =
  shared +
  ignition +
  `
  varying vec3 vPos, vNormal;
  varying vec4 vTint;
  void main() {
    vec3 n = normalize(vNormal);
    vec2 uv = vec2(vPos.x + vPos.z, vPos.y + .3*vPos.z);
    float grain = texture2D(patina, uv * .32).b;
    float moss = texture2D(patina, uv * .14).r;
    float sun = max(0., dot(n, normalize(vec3(-.82,.78 - dusk*.6,.56))));
    #ifdef CAST_SHADOWS
      // Project the west stair rail and roof lip along the changing solar ray.
      // The stair is a ramp: its height falls linearly from the door to the plaza.
      float dx = max(0.,vPos.x-1.5);
      float rise = mix(.95,.22,dusk);
      float ramp = (8.09-vPos.z-.68*dx)*1.48 - rise*dx;
      float flank = smoothstep(1.45,1.56,vPos.x) * step(2.68,vPos.z)
        * (1.-smoothstep(7.,7.22,vPos.y)) * smoothstep(-.12,.12,ramp-vPos.y);
      float eave = smoothstep(9.1-.69*rise,9.21-.69*rise,vPos.y)
        * step(vPos.y,9.1) * step(1.,vPos.z);
      sun *= 1. - .82 * max(flank,eave) * (1.-night);
    #endif
    float sky = .5 + n.y * .5;
    vec3 fill = palette(vec3(.36,.48,.59), vec3(.4,.32,.52), vec3(.07,.16,.31));
    vec3 key = palette(vec3(1.1,.93,.64), vec3(.97,.56,.19), vec3(.16,.51,.85));
    vec3 color = vTint.rgb * (fill * (.62 + .66*sky) + key * sun);
    color += sky * vec3(.02,.05,.07);
    color *= .75 + .44*grain + .16*(moss-.4);
    // Stagger the joints in the stucco; keep the smaller carving free of them.
    vec2 course = vec2(uv.x*1.6,vPos.y*4.98);
    course.x += floor(course.y)*.53;
    vec2 joint = abs(fract(course + (grain-.5)*.032) - .5);
    float split = smoothstep(.459,.5,max(joint.x,joint.y));
    color *= 1. - .21*split*(1.-abs(n.y))*step(1.55,abs(vPos.x))*step(vPos.y,9.12);
    color = mix(color, color * vec3(.65,.8,.57), smoothstep(.69,.85,moss + .08*grain));
    color *= 1. - .54*smoothstep(9.,15.,vPos.z);
    float stairs = smoothstep(.9,1.18,abs(vPos.x)) * (1. - smoothstep(1.22,2.14,abs(vPos.x)));
    float shadow = smoothstep(.44,.56,mod(vPos.y,.8)) * (1. - smoothstep(.56,.68,mod(vPos.y,.8)));
    color *= 1. - (.4 * shadow + .31 * stairs) * (1. - smoothstep(6.9,7.3,vPos.y));

    float fire = .92 + .05*sin(time*5. + vPos.y*4.) + .03*sin(time*9.);
    float warmth = lit(vPos.y);
    float door = length((vPos - vec3(0.,7.92,1.96)) * vec3(1.,.95,1.));
    float rail = length(vec2(abs(vPos.x)-1.27, vPos.z + vPos.y*.673 - 8.05));
    color += vec3(1.,.39,.09) * warmth * fire *
      (vTint.a * 1.86 + .43*exp(-rail*2.45));
    color += vec3(1.,.39,.09) * lit(8.) * fire * 1.48*exp(-door*1.48);
    float mist = (1. - smoothstep(-1.,3.8,vPos.y)) * .17;
    color = mix(color, palette(vec3(.32,.55,.49),vec3(.49,.2,.32),vec3(.05,.16,.24)),mist);
    color *= .14 + .86*smoothstep(-1.,.8,vPos.y);
    gl_FragColor = vec4(color,1.);
  }
`;
