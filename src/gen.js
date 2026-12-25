// AI-generated close-up materials, inlined so they also work from file://
import * as THREE from 'three';
import grass from './gen/grass.webp'; import walnut from './gen/walnut.webp'; import leather from './gen/leather.webp'; import concrete from './gen/concrete.webp'; import sky from './gen/sky.webp'; import trees from './gen/trees.webp';
export const GEN = {};
const load = async (k, src, srgb) => { const i = new Image(); i.src = src; await i.decode(); const t = new THREE.Texture(i); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; GEN[k] = t; };
export const loadGen = () => Promise.all([load('grass', grass, true), load('walnut', walnut, true), load('leather', leather, false), load('concrete', concrete, true), load('trees', trees, true).then(() => { GEN.trees.wrapS = THREE.MirroredRepeatWrapping; GEN.trees.wrapT = THREE.ClampToEdgeWrapping; }), load('sky', sky, false).then(() => { GEN.sky.wrapT = THREE.ClampToEdgeWrapping; GEN.sky.anisotropy = 1; })]);
// close-up grass over the painted pitch. Divided by its own average, so from afar it changes nothing.
export function grassDetail(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tGrass = { value: GEN.grass };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tGrass; float gH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float gN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gH(i),gH(i+vec2(1,0)),f.x),mix(gH(i+vec2(0,1)),gH(i+vec2(1,1)),f.x),f.y); }').replace('#include <map_fragment>', `#include <map_fragment>
  { vec2 gu = vMapUv * vec2(120., 206.); float green = smoothstep(.0, .06, diffuseColor.g - diffuseColor.r) * smoothstep(.0, .04, diffuseColor.g - diffuseColor.b);
    vec3 d = texture2D(tGrass, gu / 2.6).rgb / max(textureLod(tGrass, vec2(.5), 9.).rgb, vec3(.01));
    diffuseColor.rgb *= mix(vec3(1.), clamp(mix(vec3(dot(d, vec3(.333))), d, .4), .25, 2.2), green * .85);
    // running track: rubber granules up close, scuffs and sun-bleached lanes further out
    vec2 m = vMapUv * vec2(120., 206.); float dd = 1. / gl_FragCoord.w, gr = gN(m * 38.) * .6 + gN(m * 90.) * .4, wear = gN(m * vec2(.9, .22)) * .55 + gN(m * vec2(3.1, .7) + 5.) * .3 + gN(m * .13) * .5;
    diffuseColor.rgb *= mix(vec3(1.), vec3(.72 + .56 * gr), (1. - green) * (1. - smoothstep(6., 34., dd)) * .8); diffuseColor.rgb *= 1. + (wear - .68) * .34 * (1. - green); }`);
  }; return m;
}
