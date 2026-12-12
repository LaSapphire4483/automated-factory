import * as T from "three";

// Cache both colour and depth. Cargo and moving parts can still pass behind
// trees and machines without redrawing the entire landscape each frame.
export function backdrop(renderer, scene, camera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: 4,
    colorSpace: T.SRGBColorSpace,
  });
  const overlay = new T.Scene();
  const triangle = new T.BufferGeometry();
  triangle.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );
  const quad = new T.Mesh(
    triangle,
    new T.ShaderMaterial({
      uniforms: {
        surface: { value: target.texture },
        depthMap: { value: target.depthTexture },
      },
      vertexShader: `varying vec2 tex;
   void main(){tex=position.xy*.5+.5;gl_Position=vec4(position,1.);}`,
      fragmentShader: `varying vec2 tex;
   uniform sampler2D surface;
   uniform sampler2D depthMap;
   void main(){
    gl_FragColor=texture2D(surface,tex);
    gl_FragDepth=texture2D(depthMap,tex).r;
    #include <colorspace_fragment>
   }`,
    }),
  );
  quad.frustumCulled = false;
  overlay.add(quad);
  let dirty = true;
  const size = new T.Vector2();
  renderer.autoClear = false;
  return {
    invalidate() {
      dirty = true;
    },
    draw() {
      if (dirty) {
        renderer.getDrawingBufferSize(size);
        target.setSize(size.x, size.y);
        renderer.setRenderTarget(target);
        renderer.clear();
        camera.layers.set(0);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        dirty = false;
      }
      renderer.clear();
      renderer.render(overlay, camera);
      camera.layers.set(1);
      renderer.render(scene, camera);
      camera.layers.enableAll();
    },
  };
}
export function moving(group) {
  group.traverse((o) => o.layers.set(1));
}
