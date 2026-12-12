import * as T from "three";
import { key } from "./terrain.js";
import { moving } from "./backdrop.js";

// Seamless, mipmapped noise. Channels have different frequencies so that
// large patches of ground cover survive zooming out while fine grain fades.
let noise;
export function grain() {
  if (noise) return noise;
  const size = 256,
    data = new Uint8Array(size * size * 4);
  let seed = 8731;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) {
    const n = [8, 32, 96, 256][c];
    const table = Float32Array.from({ length: n * n }, rand);
    const at = (x, y) => table[(x % n) + n * (y % n)];
    for (let i = 0; i < size * size; i++) {
      const u = ((i % size) * n) / size,
        v = (Math.floor(i / size) * n) / size;
      const x = Math.floor(u),
        y = Math.floor(v);
      const a = u - x,
        b = v - y;
      data[i * 4 + c] =
        255 *
        ((at(x, y) * (1 - a) + at(x + 1, y) * a) * (1 - b) +
          (at(x, y + 1) * (1 - a) + at(x + 1, y + 1) * a) * b);
    }
  }
  noise = new T.DataTexture(data, size, size);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.magFilter = T.LinearFilter;
  noise.minFilter = T.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  return noise;
}

export function landscape(scene, land, cover) {
  // The grid still determines placement. Smooth the distance field outside
  // that footprint, never lowering a buildable tile beneath its foundation.
  const width = 48,
    height = 66,
    samples = 5;
  const cols = width * samples + 1,
    rows = height * samples + 1;
  const mesh = new T.PlaneGeometry(width, height, cols - 1, rows - 1).rotateX(
    -Math.PI / 2,
  );
  const position = mesh.attributes.position;
  const field = new Uint8Array(cols * rows * 4);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    const cx = Math.round(x),
      cz = Math.round(z);
    let dist = 6,
      shade = 0,
      mine = 0;
    for (let a = cx - 3; a <= cx + 3; a++)
      for (let b = cz - 3; b <= cz + 3; b++) {
        const r = land(a, b);
        if (r === -2) continue;
        const d2 = (x - a) ** 2 + (z - b) ** 2;
        const d = Math.sqrt(d2);
        const h = Math.max(0, 0.65 - Math.abs(dist - d));
        dist = Math.min(dist, d) - (h * h) / (4 * 0.65);
        if (d2 > 2.5) continue;
        if (r >= 0) mine = Math.max(mine, 1 - d2 * 0.87);
        shade += Math.max(0, 1 - d2 * 0.62) ** 2 * (cover.get(key(a, b)) || 0);
      }
    const rough =
      0.08 * Math.sin(3 * x + Math.sin(z * 5)) + 0.05 * Math.sin(4 * z - 2 * x);
    const offset = Math.max(0, dist - 0.66);
    const coast = offset * (1 + rough);
    position.setY(i, -0.71 * coast);
    field[4 * i] = Math.min(255, coast * 80);
    field[4 * i + 1] = Math.min(255, shade * 196);
    field[4 * i + 2] = Math.max(0, mine * 255);
    field[4 * i + 3] = 255;
  }
  mesh.computeVertexNormals();
  // Keep every coastal triangle. Flat inland squares and empty deep sea
  // don't need 50 triangles each. The grass shader samples world positions.
  const indices = [];
  for (let y = 0; y < rows - 1; y += samples)
    for (let x = 0; x < cols - 1; x += samples) {
      const start = y * cols + x;
      let flat = true,
        deep = true;
      for (let v = 0; v <= samples; v++)
        for (let u = 0; u <= samples; u++) {
          const at = start + v * cols + u;
          if (mesh.attributes.normal.getY(at) !== 1 || position.getY(at) !== 0)
            flat = false;
          if (position.getY(at) > -0.65) deep = false;
        }
      if (deep) continue;
      const step = flat ? samples : 1;
      for (let j = 0; j < samples; j += step)
        for (let i = 0; i < samples; i += step) {
          const a = start + j * cols + i,
            b = a + step * cols;
          indices.push(a, b, a + step, b, b + step, a + step);
        }
    }
  mesh.setIndex(indices);
  const mask = new T.DataTexture(field, cols, rows);
  mask.minFilter = mask.magFilter = T.LinearFilter;
  mask.needsUpdate = true;
  const textures = {
    mask: { value: mask },
    noiseMap: { value: grain() },
    uvScale: { value: new T.Vector2(samples / cols, samples / rows) },
  };
  const turf = new T.MeshLambertMaterial();
  turf.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, textures);
    shader.vertexShader =
      "varying vec2 site;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsite=position.xz;",
      );
    shader.fragmentShader =
      "varying vec2 site;uniform sampler2D noiseMap,mask;uniform vec2 uvScale;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    vec4 field=texture2D(mask,site*uvScale+.5);
    vec4 macro=texture2D(noiseMap,site*.043);
    vec4 speck=texture2D(noiseMap,site*.182);
    vec4 blade=texture2D(noiseMap,site*vec2(.41,.72));
    float growth=macro.r*.4+macro.g*.23+macro.b*.12+speck.r*.14+speck.g*.11;
    float grain=(speck.b-.5)*.45+(speck.a-.5)*.34+(blade.a-.5)*.38+(blade.b-.5)*.27;
    float bank=field.r*3.1875+(speck.r-.5)*.27+(speck.g-.5)*.16+grain*.28;
    vec3 grass=mix(vec3(.075,.224,.069),vec3(.39,.53,.105),smoothstep(.23,.77,growth));
    grass=mix(grass,vec3(.44,.354,.123),smoothstep(.59,.78,growth+grain*.22)*.63);
    grass*=1.+grain+(blade.r-.5)*.18;
    grass=mix(grass,vec3(.22,.153,.087)*(1.+grain),smoothstep(.03,.68,field.b+grain*.1));
    vec3 beach=mix(vec3(.88,.683,.413),vec3(.52,.39,.243),smoothstep(.50,.82,bank))*(1.+grain*.47);
    diffuseColor.rgb=mix(grass,beach,smoothstep(.04,.35,bank))*(1.-field.g*.78);
   `,
      );
  };
  const ground = new T.Mesh(mesh, turf);
  ground.receiveShadow = true;
  scene.add(ground);
  const water = new T.ShaderMaterial({
    uniforms: { ...textures, seconds: { value: 0 } },
    vertexShader: `varying vec2 site;void main(){site=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 site;
 uniform sampler2D noiseMap,mask;
 uniform vec2 uvScale;
 uniform float seconds;
 void main(){
  vec2 q=site*.092;
  float t=seconds*.05;
  vec4 n=texture2D(noiseMap,q+vec2(t*.15,-t*.25));
  vec4 swell=texture2D(noiseMap,q*vec2(1.2,2.7)+vec2(t*.33,t*.5)+n.r*.022);
  float depth=texture2D(mask,site*uvScale+.5).r*3.1875-.75;
  float d=depth+(n.g-.5)*.11+(swell.r-.5)*.14;
  float edge=1.-smoothstep(.0,.95,d);
  vec4 ripple=texture2D(noiseMap,q*vec2(1.8,4.)+vec2(.34*t,-.9*t)+swell.r*.027);
  float shine=smoothstep(.705,.91,swell.g*.34+ripple.g*.37+ripple.b*.12+swell.r*.17);
  vec3 sea=mix(vec3(.013,.236,.365),vec3(.047,.57,.579),n.r*.45+n.g*.12+.38*(1.-smoothstep(.5,2.35,d)));
  sea=mix(sea,vec3(.37,.80,.691),edge*.88);
  sea+=vec3(.046,.08,.074)*(swell.r+swell.g+ripple.g-1.5);
  float foam=1.-smoothstep(.014,.13,abs(d-.12-.09*sin(seconds*1.65+n.r*8.)));
  foam+=.38*(1.-smoothstep(.014,.095,abs(d-.48+.11*sin(seconds*1.3+n.g*2.))));
  sea=mix(sea,vec3(.91,1.,.98),clamp(foam*(.3+.45*ripple.g+.25*swell.g)+shine*.87,0.,1.));
  gl_FragColor=vec4(sea,1.);
  #include <colorspace_fragment>
 }`,
  });
  const ocean = new T.Mesh(
    new T.PlaneGeometry(1100, 1100).rotateX(-Math.PI / 2),
    water,
  );
  ocean.position.y = -0.535;
  scene.add(ocean);
  moving(ocean);
  return {
    update(t) {
      water.uniforms.seconds.value = t;
    },
    dispose() {
      mesh.dispose();
      turf.dispose();
      water.dispose();
      mask.dispose();
      ocean.geometry.dispose();
    },
  };
}
