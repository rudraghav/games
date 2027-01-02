import * as T from 'three';
import { coating, films, regions } from './WindowFields';
import { windowMask, tileWidth, tileHeight } from './WindowMask';
import type { WindowLayout } from './WindowFit';
import type { Car } from './model';

export function filmUniforms(c: Car, layout: WindowLayout) {
  const coat = regions.map((region) => coating(c, region));
  return {
    glassMask: { value: windowMask(layout) },
    inCabin: { value: false },
    coat: {
      value: coat.map(({ tint, colour }) => {
        const rgb = new T.Color(colour);
        return new T.Vector4(rgb.r, rgb.g, rgb.b, 0.15 + 0.008 * tint);
      }),
    },
    filmKind: { value: coat.map((t) => films.indexOf(t.film)) },
    glassSize: {
      value: layout.bounds.map((b) => new T.Vector2(b.z ? 1 / b.z : 0, b.w ? 1 / b.w : 0)),
    },
    edgeFrit: { value: c.glass.frit },
    gridRear: { value: c.glass.heater },
    bandDepth: { value: c.glass.band / 100 },
    bandFade: { value: c.glass.fade },
    bandInk: { value: new T.Color(c.glass.stripe) },
  };
}
export const filmHeader = `
uniform sampler2D glassMask;
uniform vec4 coat[4];
uniform int filmKind[4];
uniform vec2 glassSize[4];
uniform bool edgeFrit, gridRear, bandFade, inCabin;
uniform float bandDepth;
uniform vec3 bandInk;
`;
export const filmColour = `
  int zone=int(floor(sheet.z+.5))-1;
  vec2 coord=sheet.xy+.5;
  float filmMetal=0.;
  if(zone>=0&&zone<4){
    vec4 tint=coat[zone];
    int finishKind=filmKind[zone];
    vec2 local=coord*glassSize[zone];
    vec2 maskUV=(vec2(2.)+coord*vec2(${tileWidth - 3}.,${tileHeight - 3}.))/vec2(${tileWidth}.,${tileHeight}.);
    vec2 mask=texture2D(glassMask,vec2(maskUV.x,(maskUV.y+float(zone))*.25)).rg;
    float mm=mask.r*63.75;
    float span=max(.025,fwidth(mm));
    #ifdef FLAT_SHADED
      vec3 face=cross(dFdx(vViewPosition),dFdy(vViewPosition));
    #else
      vec3 face=vNormal;
    #endif
    float facing=clamp(abs(dot(normalize(vViewPosition),face))/max(length(face),1.e-12),0.,1.);
    float grazing=pow(1.-facing,3.);
    tint.a+=grazing*(1.-tint.a)*.8;
    // The reflective coating faces the street. The driver sees the dye
    // through it, and can still see the shade band and printed graphics.
    if(inCabin && (finishKind==1 || finishKind==2))finishKind=0;
    if(finishKind==1){
      filmMetal=.78;
      tint.rgb=mix(tint.rgb,vec3(.32,.38,.44),.46);
      tint.a=max(tint.a,.79);
    }else if(finishKind==2){
      filmMetal=.36;
      vec3 interference=.5+.5*cos(vec3(1.5,3.,4.3)+facing*6.4);
      tint.rgb+=interference*vec3(.09,.14,.26);
      tint.a=max(tint.a,.59);
    }else if(finishKind==3){
      tint.a*=mix(.45,1.,smoothstep(.08,.93,coord.y));
    }
    diffuseColor=tint;
    float border=0.;
    if(edgeFrit){
      // Opaque ceramic strip thinning to a staggered dot matrix. Fade
      // subpixel dots into their mean coverage to avoid moire in motion.
      float feather=1.-smoothstep(10.,25.,mm);
      vec2 lattice=local*257.;
      float footprint=max(length(dFdx(lattice)),length(dFdy(lattice)));
      lattice.x+=.5*mod(floor(lattice.y),2.);
      float radius=.39*feather;
      float aa=max(.01,footprint*.5);
      float dots=1.-smoothstep(radius-aa,radius+aa,length(fract(lattice)-.5));
      dots=mix(dots,3.14159*radius*radius,smoothstep(.22,.8,footprint));
      border=max(1.-smoothstep(9.-span*.5,9.+span*.5,mm),dots*feather);
    }
    if(zone==1 && gridRear){
      float frequency=local.y*32.;
      float aa=max(.002,fwidth(frequency)*.5);
      float lines=1.-smoothstep(.022-aa,.022+aa,abs(fract(frequency)-.5));
      float heat=mix(lines,.044,smoothstep(.21,.6,aa))*smoothstep(14.,23.,mm);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.115,.038),heat*.9);
      diffuseColor.a=mix(diffuseColor.a,1.,heat);
    }
    if(zone==0 && bandDepth>0.){
      float aa=max(.002,fwidth(mask.g)*.5);
      float band=1.-smoothstep(bandFade?0.:bandDepth-aa,bandDepth+aa,mask.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,bandInk,band);
      diffuseColor.a=mix(diffuseColor.a,.975,band);
      filmMetal*=1.-band;
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.003,.004,.005),border);
    diffuseColor.a=mix(diffuseColor.a,1.,border);
    filmMetal*=1.-border;
  }
`;
