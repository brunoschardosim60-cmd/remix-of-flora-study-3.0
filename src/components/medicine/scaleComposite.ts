import * as T from "three";

type View = { scene: T.Scene; camera: T.PerspectiveCamera };

// Cada escala mantém sua própria profundidade. A cor é linear com alfa
// pré-multiplicado até a passagem final para a tela transparente do atlas.
export function scaleComposite(renderer: T.WebGLRenderer, software: boolean) {
  const targets = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, {
    samples: software ? 0 : Math.min(2, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  }));
  const dimensions = new T.Vector2();
  const clips = [new T.Vector2(), new T.Vector2()];
  const material = new T.ShaderMaterial({
    uniforms: {
      outer: { value: targets[0].texture }, inner: { value: targets[1].texture },
      depthA: { value: targets[0].depthTexture }, depthB: { value: targets[1].depthTexture },
      clipA: { value: clips[0] }, clipB: { value: clips[1] },
      progress: { value: 0 }, aspect: { value: 1 }, contact: { value: true },
    },
    vertexShader: `varying vec2 texCoord;
      void main(){ texCoord = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `varying vec2 texCoord;
      uniform sampler2D outer, inner, depthA, depthB;
      uniform float progress, aspect;
      uniform bool contact;
      uniform vec2 clipA, clipB;
      float distanceAt(sampler2D depthMap, vec2 uv, vec2 clip) {
        float d = texture2D(depthMap, uv).x;
        return clip.x * clip.y / mix(clip.y, clip.x, d);
      }
      float shade(float dz) {
        return smoothstep(.0008, .009, dz) * (1. - smoothstep(.06, .18, dz));
      }
      // Amostras opostas cancelam a inclinação de uma superfície lisa.
      // A sombra aparece em cavidades e entre estruturas que se tocam.
      float ambientContact(sampler2D depthMap, vec2 clip){
        float z = distanceAt(depthMap, texCoord, clip);
        vec2 v = vec2(.87,.5);
        float sum = 0.;
        for (int i = 0; i < 8; i++) {
          vec2 offset = v * (.005 + float(i) * .0038) * vec2(1./aspect,1.);
          float a = 1. - distanceAt(depthMap, texCoord + offset, clip) / z;
          float b = 1. - distanceAt(depthMap, texCoord - offset, clip) / z;
          sum += max(0., shade(a)+shade(b)-shade(-a)-shade(-b));
          v = mat2(-.737,.676,-.676,-.737) * v;
        }
        return 1. - min(.58, sum * .053);
      }
      void main(){
        vec4 color = texture2D(outer, texCoord);
        if (contact && color.a > .01) color.rgb *= ambientContact(depthA, clipA);
        if (progress > 0.) {
          vec2 p = (texCoord - .5) * vec2(aspect, 1.);
          float radius = 2. * length(p) / length(vec2(aspect, 1.));
          float edge = .21 + .5 * radius;
          float reveal = smoothstep(edge-.21, edge+.29, progress);
          vec4 b = texture2D(inner, texCoord);
          if (contact && b.a > .01) b.rgb *= ambientContact(depthB, clipB);
          float cover = mix(smoothstep(.40, 1., progress), reveal, b.a);
          color = color * (1.-cover) + b * reveal;
        }
        color.a = min(1., color.a);
        gl_FragColor = vec4(color.rgb / max(.0001,color.a), color.a);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a;
      }`,
    depthWrite: false, depthTest: false,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  plane.frustumCulled = false;
  function layer(i: number, view: View, factor: number) {
    const target = targets[i];
    target.setSize(Math.max(1, Math.round(dimensions.x * factor)), Math.max(1, Math.round(dimensions.y * factor)));
    clips[i].set(view.camera.near, view.camera.far);
    renderer.setRenderTarget(target);
    try { renderer.render(view.scene, view.camera); }
    finally { renderer.setRenderTarget(null); }
  }
  return {
    render(outer: View, inner: View | undefined, blend: number, moving: boolean) {
      renderer.getDrawingBufferSize(dimensions);
      const factor = Math.min(1, (software ? (moving ? 560 : 1280) : 1920) / Math.max(dimensions.x, dimensions.y));
      layer(0, outer, factor);
      if (inner) layer(1, inner, factor);
      material.uniforms.progress.value = inner ? blend : 0;
      material.uniforms.aspect.value = outer.camera.aspect;
      material.uniforms.contact.value = !software || !moving;
      renderer.render(plane, camera);
    },
    dispose() {
      plane.geometry.dispose(); material.dispose();
      for (const rt of targets) rt.dispose();
    },
  };
}
