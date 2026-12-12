import * as T from "three";
export const steel = 0xa8b7c2,
  alloy = 0x627282,
  rubber = 0x172436,
  glass = 0x258392,
  signal = 0x56ffdc,
  hot = 0xff9234;

// Analytic sky and horizon reflections keep the offline game self-contained.
// The specular lobe from the directional lights is evaluated by Three's PBR shader.
export function finish(color) {
  const polished = [steel, 0xd5e7f6, 0x88c7d4, 0xececf5, 0xff9966].includes(
    color,
  );
  const dark = [alloy, 0x344860, 0x203049].includes(color);
  const beacon = [signal, hot].includes(color);
  const material = new T.MeshStandardMaterial({
    color,
    metalness: polished ? 0.75 : dark ? 0.55 : color === rubber ? 0.02 : 0.16,
    roughness:
      color === glass
        ? 0.12
        : color === rubber
          ? 0.8
          : polished
            ? 0.25
            : dark
              ? 0.36
              : 0.32,
    emissive: beacon ? color : 0,
    emissiveIntensity: beacon ? 0.75 : 0,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
    vec3 bounce=transformDirectionByInverseViewMatrix(reflect(-eye,normal),viewMatrix);
    float sky=smoothstep(-.12,.27,bounce.y);
    vec3 env=mix(vec3(.20,.205,.17),vec3(.48,.70,.97),sky);
    env+=vec3(1.0,.92,.78)*exp(-abs(bounce.y-.19)*12.);
    env+=vec3(1.8)*pow(max(0.,dot(bounce,normalize(vec3(-.3,.64,.7)))),12.);
    float edge=pow(1.-max(0.,dot(eye,normal)),4.);
    outgoingLight+=env*mix(vec3(.035),diffuseColor.rgb,metalnessFactor)*(1.-roughnessFactor*.65);
    outgoingLight+=env*edge*.26;
    #include <opaque_fragment>
  `,
    );
  };
  return material;
}

const footprint = new T.PlaneGeometry(1.56, 1.56).rotateX(-Math.PI / 2);
const contact = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: `varying vec2 at;
 void main(){
   at=(uv-.5)*2.;
   vec4 p=vec4(position,1.);
   #ifdef USE_INSTANCING
   p=instanceMatrix*p;
   #endif
   gl_Position=projectionMatrix*modelViewMatrix*p;
 }`,
  fragmentShader: `varying vec2 at;
 void main(){
   vec2 p=abs(at);
   float d=length(max(p-.34,vec2(0.)));
   float density=.67*pow(1.-smoothstep(.04,.66,d),2.);
   gl_FragColor=vec4(.024,.021,.035,density);
   #include <colorspace_fragment>
 }`,
});
export function footprintShadow(k) {
  const o = new T.Mesh(footprint, contact);
  o.position.y = 0.009;
  if (k === 1 || k === 6) o.scale.set(0.97, 1, 0.82);
  o.raycast = () => {};
  return o;
}
