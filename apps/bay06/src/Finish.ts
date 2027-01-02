import * as T from 'three';
import type { WindowLayout } from './WindowFit';
import { formulaSeats } from './FormulaSeats';
import { pickup } from './TruckSpecs';
import {
  carById,
  hasAtlasPanels,
  hasEngineeringPanels,
  hasStudyCabin,
  type Car,
  type Panel,
} from './model';

export function paintMat(
  c: Car,
  color: string,
  panel: Panel | 'Sills',
  map?: T.CanvasTexture,
  art?: T.Texture,
  rails?: WindowLayout['rails'],
) {
  const [metalness, roughness, coat] = {
    Gloss: [0.21, 0.24, 1],
    Metallic: [0.59, 0.27, 1],
    Satin: [0.48, 0.45, 0.18],
    Matte: [0.12, 0.76, 0],
    Pearl: [0.46, 0.29, 1],
    Chrome: [0.97, 0.095, 0.33],
    Flake: [0.74, 0.35, 1],
    Candy: [0.4, 0.19, 1],
    Prism: [0.83, 0.24, 0.91],
    Flip: [0.56, 0.255, 1],
    Brushed: [0.91, 0.39, 0.12],
    Anodised: [0.87, 0.31, 0.58],
  }[c.finish];
  // Neutral polish reproduces the original finish on existing builds.
  const polish = (50 - c.paintMix.polish) / 50;
  const m = new T.MeshPhysicalMaterial({
    color,
    metalness,
    roughness: T.MathUtils.clamp(roughness * (1 + 0.51 * polish), 0.05, 0.93),
    clearcoat: coat,
    clearcoatRoughness: (c.finish === 'Candy' ? 0.075 : 0.116) * (1 + 0.62 * polish),
    iridescence: c.finish === 'Pearl' ? 0.42 : c.finish === 'Prism' ? 1 : 0,
    iridescenceIOR: c.finish === 'Prism' ? 1.95 : 1.35,
    iridescenceThicknessMinimum: 135,
    iridescenceThicknessMaximum: c.finish === 'Prism' ? 620 : 380,
    side: T.DoubleSide,
  });
  if (art) {
    m.map = art;
    m.color.set('#ffffff');
  }
  applyFinish(m, c, panel, map, rails);
  return m;
}

// Imported shells often have a single paint mesh. Panel masks use the undeformed
// body frame so edits stay registered while steering or changing the ride height.
export function applyFinish(
  m: T.MeshPhysicalMaterial,
  c: Car,
  panel: Panel | 'Sills',
  vinyl?: T.CanvasTexture,
  rails?: WindowLayout['rails'],
) {
  const v = carById(c.model);
  m.userData.bayPaint = true;
  const carbon = c.carbon;
  const segmented =
    hasAtlasPanels(v.id) ||
    v.id === 'bmwm6e63' ||
    v.id === 'scsmart16' ||
    v.id === 'fuelprius' ||
    pickup(v.id) ||
    hasEngineeringPanels(v.id) ||
    hasStudyCabin(v.id);
  const selected = (area: Panel | 'Sills') =>
    carbon === 'Full body' ||
    carbon === area ||
    (carbon === 'Bonnet + roof' && (area === 'Bonnet' || area === 'Roof'));
  const paint = (p: Exclude<Panel, 'Body'>) => {
    const tint = new T.Color(c[p] || c.paint);
    return { value: new T.Vector4(tint.r, tint.g, tint.b, Number(selected(p))) };
  };
  m.onBeforeCompile = (shader) => {
    if (rails) {
      shader.uniforms.doorCuts = { value: rails.doors };
      shader.uniforms.hasDivider = { value: !rails.single };
      shader.uniforms.beltLine = { value: rails.belt };
      shader.uniforms.returnX = { value: rails.returnX };
    }
    Object.assign(shader.uniforms, {
      flake: { value: c.finish === 'Flake' ? 1 : c.finish === 'Metallic' ? 0.14 : 0 },
      candy: { value: c.finish === 'Candy' },
      anodised: { value: c.finish === 'Anodised' },
      dyeDepth: { value: c.paintMix.dye / 100 },
      flakeScale: { value: 100 / c.paintMix.fleck },
      flipCoat: { value: c.finish === 'Flip' },
      flipTint: { value: new T.Color(c.paintMix.edge) },
      flipCos: { value: Math.cos(T.MathUtils.degToRad(c.paintMix.crossover)) },
      brushed: { value: c.finish === 'Brushed' },
      brushDir: {
        value: new T.Vector2(1, 0).rotateAround(
          new T.Vector2(),
          T.MathUtils.degToRad(c.paintMix.angle),
        ),
      },
      vinyl: { value: vinyl ?? null },
      printLimit: {
        value: new T.Vector2(
          c.wrapFit.angle === 90 ? -1 : Math.cos(T.MathUtils.degToRad(c.wrapFit.angle)),
          c.wrapFit.depth / 100,
        ),
      },
      boundsCar: { value: new T.Vector3(v.length, v.height, v.width) },
      roofPaint: paint('Roof'),
      frontPaint: paint('Bonnet'),
      bootPaint: paint('Boot'),
      sidePaint: paint('Doors'),
      bumperPaint: paint('Bumpers'),
      weaveBase: { value: Number(selected(panel)) },
      raceTub: { value: !!formulaSeats[v.id]?.accents && panel === 'Body' },
      bondedWing: { value: v.id === 'lot72' && panel === 'Body' },
      fusedBody: { value: !segmented && !v.open && panel === 'Body' },
      projectBumper: {
        value:
          !segmented && panel === 'Body' && (!v.open || v.id === 'defender' || v.id === 'cobra'),
      },
      hasRoof: {
        value:
          (!segmented || v.id === 'patrol') &&
          v.id !== '458' &&
          v.id !== 'cobra' &&
          v.id !== 'scani8' &&
          panel === 'Body',
      },
      showRoof: { value: !!c.Roof || selected('Roof') },
      showFront: { value: !!c.Bonnet || selected('Bonnet') },
      showRear: { value: !!c.Boot || selected('Boot') },
      showSide: { value: !!c.Doors || selected('Doors') },
      showBumper: { value: !!c.Bumpers || selected('Bumpers') },
    });
    shader.vertexShader =
      'attribute vec3 localCar; attribute float bayShade; varying float cavity; varying vec3 posCar;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nposCar=localCar; cavity=bayShade;',
      );
    shader.fragmentShader =
      (rails
        ? 'uniform vec4 doorCuts, beltLine; uniform float returnX; uniform bool hasDivider;\n'
        : '') +
      `
      varying vec3 posCar;
      varying float cavity;
      uniform sampler2D vinyl;
      uniform vec2 printLimit;
      uniform vec3 boundsCar;
      uniform vec4 roofPaint, frontPaint, bootPaint, sidePaint, bumperPaint;
      uniform float weaveBase, flake;
      uniform bool candy, anodised, flipCoat, brushed;
      uniform float dyeDepth, flakeScale, flipCos;
      uniform vec3 flipTint;
      uniform vec2 brushDir;
      uniform bool raceTub,bondedWing;
      uniform bool fusedBody, hasRoof, projectBumper, showRoof, showFront, showRear, showSide, showBumper;
    ` +
      shader.fragmentShader
        .replace(
          '#include <aomap_fragment>',
          `
      #include <aomap_fragment>
      // Attenuate skylight and broad reflections in the recess, leaving
      // the direct light and the paint or vinyl pigment unchanged.
      float visibility = 1. - 0.74 * clamp(cavity,0.,1.);
      reflectedLight.indirectDiffuse *= visibility;
      reflectedLight.indirectSpecular *= mix(visibility, 1., .23);
      #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= mix(visibility, 1., .39);
      #endif
    `,
        )
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 qCar=posCar/boundsCar;
      float sideDist=abs(qCar.z);
      float endDist=abs(qCar.x);
      bool cap=sideDist<0.409 && qCar.y>0.41;
      vec4 panelTint=vec4(diffuseColor.rgb,weaveBase);
      float paintExposure=1.;
      if (raceTub) {
        // The Lotus 72 has an integral wing. The two outer planes start
        // past 340 mm on either side. Other rigs have separate wing nodes.
        if(bondedWing && showBumper && posCar.x< -1.57 && abs(posCar.z)>.34)
          panelTint=bumperPaint;
        else if(showFront && qCar.x< -.225) panelTint=frontPaint;
        else if(showSide && abs(qCar.x)<.216 && sideDist>.145+.098*qCar.y && qCar.y>.128)
          panelTint=sidePaint;
      }
      else if(hasRoof && showRoof && qCar.y>.876 && sideDist<.395 && endDist<.32)
        panelTint=roofPaint;
      else if(projectBumper && showBumper && endDist>.392+.044*(qCar.y-.23) && qCar.y<.438)
        panelTint=bumperPaint;
      else if(fusedBody){
        if(showFront && qCar.x<-.151 && cap && sideDist<.351-.18*max(0.,endDist-.32))
          panelTint=frontPaint;
        else if(showRear && qCar.x>.271 && cap && qCar.y<.88)
          panelTint=bootPaint;
        else if(showSide && sideDist>.374 && endDist<.188 && qCar.y>.151 && qCar.y<.776)
          panelTint=sidePaint;
      }
      diffuseColor.rgb=panelTint.rgb;
      // Colour travel is measured from the eye to each panel normal,
      // independent of the light rig. Apply dye under vinyl and trim.
      float brushGrain=0.;
      if(panelTint.a<.5) {
        float facing=clamp(abs(dot(normalize(vViewPosition),normalize(vNormal))),0.,1.);
        if(flipCoat) {
          float travel=1.-smoothstep(max(0.,flipCos-.34),min(1.,flipCos+.29),facing);
          vec3 halfTone=mix(diffuseColor.rgb,flipTint,travel);
          diffuseColor.rgb=halfTone*(1.+.68*travel*(1.-travel));
        }
        if(candy || anodised) {
          float density=candy ? (.8-.74*facing) : (.19+.21*facing);
          vec3 dye=pow(max(diffuseColor.rgb,vec3(0.)),vec3(1.+2.*dyeDepth*density));
          diffuseColor.rgb=anodised ? dye*(1.06-.21*dyeDepth) : dye;
        }
        if(brushed) {
          // Two scales of parallel, irregular machining marks. Integrate
          // unresolved strokes to their mean as the camera pulls away.
          vec2 plane=vec2(posCar.x+.13*posCar.z,posCar.y+.69*posCar.z);
          float crosscut=dot(plane,brushDir.yx*vec2(-1.,1.));
          float along=dot(plane,brushDir);
          vec2 lines=crosscut*vec2(550.,1800.)+.24*sin(along*vec2(8.,33.));
          vec2 soft=1.-smoothstep(vec2(.28),vec2(1.48),fwidth(lines));
          vec2 id=floor(lines);
          vec2 a=fract(id*.1031);
          vec2 b=fract((id+1.)*.1031);
          a*=a+33.33;
          b*=b+33.33;
          vec2 stroke=mix(fract(a*(a+a)),fract(b*(b+b)),smoothstep(.1,.9,fract(lines)))-.5;
          brushGrain=dot(stroke*soft,vec2(.49,.73));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64),.21)*(1.+brushGrain*.43);
        }
      }
      if(panelTint.a>0.5){
        vec2 plane=vec2(posCar.x+posCar.y*.38,posCar.z+posCar.y*.62);
        vec2 yarn=vec2(plane.x-plane.y,plane.x+plane.y)*82.;
        float over=step(1.5,mod(floor(yarn.x)-floor(yarn.y),4.));
        float shine=sin(3.14159*fract(mix(yarn.x,yarn.y,over)));
        float pattern=.009+.032*shine*(.37+.63*over);
        float fuzz=smoothstep(.22,1.35,max(fwidth(yarn.x),fwidth(yarn.y)));
        diffuseColor.rgb=vec3(.90,.96,1.)*mix(pattern,.022,fuzz);
      }
    ` +
            (v.id === 'checamarozl1' && panel === 'Body'
              ? `
      // Trace the door return and bonnet gap on the closed paint surface.
      // Analytic antialiasing keeps the 4 mm shadow legible at a distance.
      vec3 car=vec3(posCar.xy,abs(posCar.z));
      float groove=10.;
      if(car.z>.792 && car.y>.245 && car.y<.961){
        float t=clamp((car.y-.245)/.715,0.,1.);
        float leading=-.787+.126*t+.073*pow(1.-t,4.);
        float trailing=.677+.053*sin(t*3.14159)-.066*pow(1.-t,5.);
        if(car.x>=leading-.02 && car.x<=trailing+.02)
          groove=min(abs(car.x-leading),min(abs(car.x-trailing),car.y-.245));
      }
      if(car.x<-.749 && car.x>-2.167 && car.y>.74 && car.z<.85){
        float t=clamp((-car.x-.749)/1.418,0.,1.);
        groove=min(groove,abs(car.z-(.711-.171*t*t)));
      }
      float pixels=clamp(length(fwidth(car)),.001,.024);
      float valley=1.-smoothstep(.001,.002+pixels*.55,groove);
      diffuseColor.rgb*=1.-.88*valley;
    `
              : v.id === 'niss240sxclassic' && panel === 'Body'
                ? `
      vec3 car=vec3(posCar.xy,abs(posCar.z));
      float groove=10.;
      if(car.z>.756 && car.y>.216 && car.y<.862){
        float t=clamp((car.y-.216)/.646,0.,1.);
        float leading=-.78+.074*t+.082*pow(1.-t,5.);
        float trailing=.573+.031*sin(t*3.14159)-.11*pow(1.-t,5.);
        if(car.x>=leading-.015 && car.x<=trailing+.015)
          groove=min(abs(car.x-leading),min(abs(car.x-trailing),car.y-.216));
        if(car.x>-.88 && car.x<.765)groove=min(groove,abs(car.y-.468)-.003);
      }
      if(car.y>.594 && car.x<-.747){
        if(car.x> -1.686)groove=min(groove,abs(car.z-(.725-.024*(car.x+1.686))));
        if(car.z<.45)groove=min(groove,abs(car.x+2.028-.073*car.z));
      }
      float pixels=clamp(length(fwidth(car)),.001,.024);
      diffuseColor.rgb*=1.-.72*(1.-smoothstep(.0014,.002+pixels*.47,groove));
    `
                : '') +
            (vinyl
              ? `
      // Measure in the closed car frame, independent of camera and door motion.
      vec3 face = abs(cross(dFdx(posCar),dFdy(posCar)));
      face /= max(length(face),1e-12);
      float row=posCar.z>0.0?0.:1.;
      float h=clamp(.5+(qCar.y-.43)*.65,.003,.997);
      vec2 tuv=cap?vec2(.5+qCar.x,(1.5-qCar.z*.90)/4.):
        vec2(.5+(row<.5?qCar.x:-qCar.x),(3.-row+h)/4.);
      vec4 art=texture2D(vinyl,vec2(clamp(tuv.x,.002,.998),tuv.y));
      float reach=cap ? 1.-qCar.y : .5-sideDist;
      if((cap ? face.y : face.z)<printLimit.x || reach>printLimit.y) art.a=0.;
      if(endDist>.416 && !cap && sideDist<.47 && face.x>=printLimit.x && .5-endDist<=printLimit.y){
        vec2 endUv=vec2(qCar.x<0.?.25+.5*qCar.z:.75-.5*qCar.z,
          clamp(.5+(qCar.y-.32)*.9,.002,.998)/4.);
        vec4 stamp=texture2D(vinyl,endUv);
        art=vec4(mix(art.rgb,stamp.rgb,stamp.a),stamp.a+art.a*(1.-stamp.a));
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,art.rgb,art.a);
      paintExposure=1.-art.a;
    `
              : ''),
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      if(panelTint.a>0.5) roughnessFactor=0.29;
      roughnessFactor=clamp(roughnessFactor+.17*brushGrain*paintExposure,.04,1.);
      if(flake>0.) {
        // Rotate the sampling lattice away from the doors and roof. A flake
        // is a small rounded spot within a cell, fixed to the original panel.
        vec3 grain=mat3(.36,.48,-.8, -.8,.6,0., .48,.64,.6)*posCar*mix(560.,350.,flake)*flakeScale;
        float footprint=max(length(dFdx(grain)),length(dFdy(grain)));
        float coverage=1.-smoothstep(.33,1.5,footprint);
        if(coverage>0. && panelTint.a<.5 && paintExposure>0.) {
          vec3 seed=fract(floor(grain)*vec3(.1031,.103,.0973));
          seed+=dot(seed,seed.yxz+33.33);
          vec3 jitter=fract((seed.xxy+seed.yzz)*seed.zyx);
          vec3 delta=fract(grain)-.5-.43*(jitter-.5);
          float glint=fract(dot(jitter,vec3(7.11,13.3,5.37)));
          float radius=mix(.12,.23,glint);
          float width=clamp(.38*footprint,.025,.18);
          float spot=1.-smoothstep(radius-width,radius+width,length(delta));
          float sparkle=paintExposure*flake*coverage*spot*(.28+.72*glint);
          diffuseColor.rgb+=sparkle*(vec3(.18)+.66*diffuseColor.rgb);
          roughnessFactor-=sparkle*.14;
        }
      }
    `,
        );
    if (rails)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      // Measure shut lines in metres after the wrap and reflection passes.
      // The rear return curves in ahead of the tyre as it meets the sill.
      float pxDoor=clamp(length(fwidth(posCar.xy)),.0008,.024);
      float uDoor=clamp((posCar.x-doorCuts.x)/(beltLine.z-doorCuts.x),0.,1.);
      float rail=mix(beltLine.x,beltLine.y,uDoor);
      float hDoor=clamp((posCar.y-doorCuts.w)/(rail-doorCuts.w),0.,1.);
      float lead=doorCuts.x-.022*sin(hDoor*3.14159)+.046*pow(1.-hDoor,6.);
      float tail=mix(returnX,doorCuts.z,smoothstep(.01,.66,hDoor));
      float divider=hasDivider?abs(posCar.x-doorCuts.y-.016*(1.-hDoor)):10.;
      float base=posCar.y-doorCuts.w;
      float line=10.;
      if(abs(posCar.z)>beltLine.w && posCar.x>lead-.012 && posCar.x<beltLine.z+.028){
        line=max(abs(posCar.y-rail)-.006,.0);
        if(posCar.x<tail+.012 && base>-.004 && posCar.y<rail)
          line=min(line,min(abs(base),min(divider,min(abs(posCar.x-lead),abs(posCar.x-tail)))));
      }
      float shade=1.-smoothstep(.0009,.003+pxDoor*.52,line);
      float bevel=1.-smoothstep(.0005,.002+pxDoor*.3,abs(line-.005));
      outgoingLight=outgoingLight*(1.-.85*shade)+.028*bevel*(1.-shade);
      #include <opaque_fragment>
    `,
      );
  };
  m.customProgramCacheKey = () =>
    (vinyl ? 'wrap-v7' : 'paint-v6') +
    (rails ? '-doors' : '') +
    (panel === 'Body' && ['checamarozl1', 'niss240sxclassic'].includes(v.id) ? '-' + v.id : '');
}
