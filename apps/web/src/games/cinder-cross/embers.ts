import * as T from 'three';
import { firePools, flaming } from './engine';

const noise = `
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 u=fract(p),i=floor(p);
 u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
            mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float billow(vec2 p){
 return .54*noise(p)+.28*noise(p*2.07)+.13*noise(p*4.13)+.05*noise(p*8.31);
}
`;

export function embers(scene: T.Scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(85, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
 varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
      fragmentShader: `
 varying vec3 v;
 ${noise}
 void main(){
   vec3 ray=normalize(v);
   vec2 p=ray.xz/(max(0.,ray.y)+.16);
   float cloud=billow(p*2.+billow(p*5.));
   vec3 col=mix(vec3(.17,.216,.32),vec3(.055,.07,.127),smoothstep(.16,.98,ray.y));
   col=mix(col,vec3(.71,.285,.131),.83*pow(1.-max(0.,ray.y),3.));
   col*=.57+cloud*.94;
   col+=vec3(.58,.22,.085)*smoothstep(.4,.88,cloud)*pow(max(0.,-ray.z),3.);
   gl_FragColor=vec4(col,1.);
 }`,
    }),
  );
  scene.add(sky);
  const time = { value: 0 },
    burn = { value: 1 };
  const flames = [
    ...firePools.map(({ x, z }) => [x, 0.025, z, 2.45, 1.32, 1]),
    [1.4, 1.84, 1.25, 3.9, 3.7, 0],
    [2.5, 2.2, -2.5, 3, 3.7, 0],
    [1, 2.2, -4.6, 2.1, 2.4, 0],
    [12, 1.3, 6.15, 1.7, 1.62, 0],
    [-14, 4.2, -16.5, 3, 4, 0],
    [13, 4.1, -16.75, 4.5, 5, 0],
    [17.5, 3.7, 12, 4, 4, 0],
    [-17.5, 3.5, 1, 2.5, 4, 0],
    [-7, 3.99, 16.6, 4.4, 4.8, 0],
  ];
  const plane = new T.PlaneGeometry(1, 1);
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', plane.attributes.position);
  geo.setAttribute('uv', plane.attributes.uv);
  geo.setIndex(plane.index);
  geo.instanceCount = flames.length;
  geo.setAttribute(
    'pos',
    new T.InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => f.slice(0, 3))), 3),
  );
  geo.setAttribute(
    'size',
    new T.InstancedBufferAttribute(new Float32Array(flames.flatMap((f) => f.slice(3))), 3),
  );
  const fire = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time, burn },
      vertexShader: `
 attribute vec3 pos,size;
 varying vec2 v; varying float seed;
 uniform float burn;
 void main(){
  v=uv;seed=pos.x;
  vec3 axis=normalize(vec3(cameraPosition.z-pos.z,0.,pos.x-cameraPosition.x));
  vec3 p=pos+axis*position.x*size.x;
  p.y+=v.y*size.y*2.5*mix(1.,burn,size.z);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
      fragmentShader: `
 varying vec2 v;varying float seed;
 uniform float time;
 ${noise}
 void main(){
  vec2 p=vec2(v.x-.5,v.y*2.5);
  float n=billow(p*vec2(7.,4.)+vec2(seed,-time*2.8));
  float width=abs(p.x+.11*(n-.5)+.045*sin(p.y*6.-time*3.+seed));
  float heat=1.-width*1.95-p.y*.98+(n-.52)*1.42;
  float taper=smoothstep(0.,.17,.5-abs(p.x));
  float opacity=smoothstep(.02,.38,heat);
  float smoke=smoothstep(.30,.64,n)*smoothstep(0.,.55,p.y)*(1.-smoothstep(.77,2.47,p.y))*taper;
  vec3 flame=mix(vec3(1.,.185,.028),vec3(1.,.72,.17),smoothstep(.16,.7,heat));
  flame+=vec3(.16,.27,.56)*smoothstep(.57,.99,heat);
  gl_FragColor=vec4(mix(vec3(.105,.078,.091)*(.75+n),flame,opacity),max(smoke*.91,opacity*taper));
 }`,
    }),
  );
  fire.frustumCulled = false;
  scene.add(fire);
  const sparks = new T.BufferGeometry();
  const coords = [];
  for (let i = 0; i < 1200; i++) {
    const f = flames[i % flames.length];
    coords.push(
      i % 3 ? f[0] + Math.sin(i * 77) * 1.8 : Math.sin(i * 68) * 17,
      (i * 0.73) % 8,
      i % 3 ? f[2] + Math.cos(i * 63) * 1.7 : Math.sin(i * 58) * 17,
    );
  }
  sparks.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  const points = new T.Points(
    sparks,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time },
      vertexShader: `
  uniform float time;varying float a;
  void main(){
   vec3 p=position;
   p.y=mod(position.y+time*(.3+.7*fract(p.x*16.)),8.);
   p.x+=.31*sin(time+p.y*3.)+p.y*.25;
   vec4 eye=modelViewMatrix*vec4(p,1.);
   a=smoothstep(.0,.7,p.y)*(1.-smoothstep(3.,8.,p.y))*(.58+.41*sin(time*6.+position.x));
   gl_Position=projectionMatrix*eye;
   gl_PointSize=clamp(23./-eye.z,1.,5.);
  }`,
      fragmentShader: `varying float a;void main(){gl_FragColor=vec4(1.,.52,.18,a);}`,
    }),
  );
  scene.add(points);
  const glow = (
    x: number,
    y: number,
    z: number,
    color: number,
    intensity: number,
    distance: number,
  ) => {
    const light = new T.PointLight(color, intensity, distance, 1.6);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  };
  const bus = glow(1.3, 3.35, 2.6, 0xff6022, 52, 13);
  const fuel = glow(-1.5, 1.35, -2, 0xff5820, 19, 6.5);
  glow(-10, 2.6, -2.5, 0xffad60, 20, 10);
  glow(-3.35, 2.45, 3.8, 0xff762f, 14, 9);
  glow(12, 2.5, 6.6, 0xff6022, 23, 10);
  const muzzle = glow(0, 0, 0, 0xffdb9b, 0, 6);
  return (t: number, still: boolean, flash: number, cam: T.Camera) => {
    time.value = still ? 0 : t;
    burn.value = flaming(t) ? 1 : 0.055;
    const f = still ? 1 : 1 + 0.07 * Math.sin(t * 8.9) + 0.11 * Math.cos(t * 21.2);
    bus.intensity = 52 * f;
    fuel.intensity = 19 * f * burn.value;
    muzzle.intensity = still ? 0 : flash * 12;
    cam.getWorldDirection(muzzle.position).multiplyScalar(0.75).add(cam.position);
  };
}
