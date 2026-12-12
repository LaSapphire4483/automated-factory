import * as T from "three";

// Cache both colour and depth. Cargo and moving parts can still pass behind
// trees and machines without redrawing the entire landscape each frame.
export function backdrop(renderer, scene, camera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: 4,
    colorSpace: T.SRGBColorSpace,
  });
  const shaded = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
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
  // Opposite depth samples cancel the slope of flat surfaces. Cache this
  // small-radius occlusion pass together with the static landscape.
  const contact = new T.Scene();
  const occlusion = new T.Mesh(
    triangle,
    new T.ShaderMaterial({
      uniforms: {
        surface: { value: target.texture },
        depthMap: { value: target.depthTexture },
        extent: { value: new T.Vector2() },
        range: { value: camera.far - camera.near },
      },
      vertexShader: quad.material.vertexShader,
      fragmentShader: `varying vec2 tex;
    uniform sampler2D surface, depthMap;
    uniform vec2 extent;
    uniform float range;
    float horizon(vec2 uv,float z,float radius){
      float h=(z-texture2D(depthMap,uv).r)*range;
      return h*inversesqrt(h*h+radius*radius)*(1.-smoothstep(.22,.76,abs(h)));
    }
    void main(){
      float z=texture2D(depthMap,tex).r;
      vec4 base=texture2D(surface,tex);
      float shade=0.;
      if (z<1.){
        vec2 axis=vec2(1.,0.);
        for(int i=0;i<8;i++){
          float radius=.026+.019*float(i);
          vec2 offset=radius*axis/extent;
          shade+=max(0.,horizon(tex-offset,z,radius)+horizon(tex+offset,z,radius)-.21);
          axis=mat2(.362,.932,-.932,.362)*axis;
        }
      }
      gl_FragColor=vec4(base.rgb*max(.46,1.-shade*.079),base.a);
      #include <colorspace_fragment>
    }`,
    }),
  );
  occlusion.frustumCulled = false;
  contact.add(occlusion);
  let dirty = true;
  const size = new T.Vector2();
  renderer.autoClear = false;
  return {
    get dirty() {
      return dirty;
    },
    invalidate() {
      dirty = true;
    },
    draw(quality) {
      if (dirty) {
        renderer.getDrawingBufferSize(size);
        target.setSize(size.x, size.y);
        renderer.setRenderTarget(target);
        renderer.clear();
        camera.layers.set(0);
        renderer.render(scene, camera);
        const ao = quality > 0;
        if (ao) {
          shaded.setSize(size.x, size.y);
          occlusion.material.uniforms.extent.value.set(
            camera.right - camera.left,
            camera.top - camera.bottom,
          );
          renderer.setRenderTarget(shaded);
          renderer.render(contact, camera);
        }
        quad.material.uniforms.surface.value = ao
          ? shaded.texture
          : target.texture;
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
