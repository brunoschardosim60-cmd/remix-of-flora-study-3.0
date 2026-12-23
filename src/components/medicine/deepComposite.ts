import * as T from "three";

export type View = {
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  /** Distância em foco. Sem foco (0) a imagem passa sem retoque: é o corpo do atlas. */
  focus: number;
};

/** Junta duas escalas numa imagem só, com sombra de contato, foco e a passagem de uma para a outra. */
export function deepComposite(renderer: T.WebGLRenderer, software: boolean) {
  const targets = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, {
    samples: software ? 0 : Math.min(4, renderer.capabilities.maxSamples),
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  }));
  const clips = [new T.Vector2(), new T.Vector2()], size = new T.Vector2(), none: T.Plane[] = [];
  const material = new T.ShaderMaterial({
    uniforms: {
      colorA: { value: targets[0].texture }, colorB: { value: targets[1].texture },
      depthA: { value: targets[0].depthTexture }, depthB: { value: targets[1].depthTexture },
      clipA: { value: clips[0] }, clipB: { value: clips[1] },
      focusA: { value: 0 }, focusB: { value: 0 },
      progress: { value: 0 }, aspect: { value: 1 }, fine: { value: true },
    },
    vertexShader: "varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `varying vec2 at;
      uniform sampler2D colorA, colorB, depthA, depthB;
      uniform vec2 clipA, clipB; uniform float focusA, focusB, progress, aspect; uniform bool fine;
      float far(sampler2D d, vec2 uv, vec2 c){ return c.x*c.y/mix(c.y,c.x,texture2D(d,uv).x); }
      float shade(float dz){ return smoothstep(.0012,.011,dz)*(1.-smoothstep(.07,.22,dz)); }
      float contact(sampler2D d, vec2 c){
        float z=far(d,at,c); vec2 v=vec2(.87,.5); float sum=0.;
        for(int i=0;i<8;i++){ vec2 o=v*(.004+float(i)*.0042)*vec2(1./aspect,1.);
          float a=1.-far(d,at+o,c)/z, b=1.-far(d,at-o,c)/z;
          sum+=max(0.,shade(a)+shade(b)-shade(-a)-shade(-b)); v=mat2(-.737,.676,-.676,-.737)*v; }
        return 1.-min(.62,sum*.06);
      }
      float blurOf(float z, float f){ return smoothstep(.55,2.4,abs(z-f)/min(z,f)); }
      vec4 layer(sampler2D tex, sampler2D d, vec2 c, float f){
        vec4 col=texture2D(tex,at);
        if(f<=0.) return col;
        if(fine){
          float z=far(d,at,c), own=blurOf(z,f);
          vec4 sum=col; float w=1.; vec2 v=vec2(1.,0.);
          for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.); v=mat2(-.7374,.6755,-.6755,-.7374)*v;
            vec2 uv=at+v*r*.0062*vec2(1./aspect,1.); float zi=far(d,uv,c), bi=blurOf(zi,f);
            float k=smoothstep(r-.25,r+.25,zi<z?bi:min(bi,own)*1.2); sum+=texture2D(tex,uv)*k; w+=k; }
          col=sum/w;
          col.rgb*=mix(contact(d,c),1.,own*.8);
        }
        vec3 x=max(vec3(0.),col.rgb)*1.06; float l=dot(x,vec3(.2126,.7152,.0722));
        x*=(1.+l/6.)/(1.+l*.62);
        vec2 q=(at-.5)*vec2(1.,.9); x*=1.-.62*smoothstep(.12,.62,dot(q,q)*1.7);
        return vec4(max(vec3(0.),x),col.a);
      }
      void main(){
        vec4 color=layer(colorA,depthA,clipA,focusA);
        if(progress>0.){
          vec2 p=(at-.5)*vec2(aspect,1.); float radius=2.*length(p)/length(vec2(aspect,1.));
          float edge=.24+.52*radius, reveal=smoothstep(edge-.24,edge+.24,progress);
          vec4 b=layer(colorB,depthB,clipB,focusB);
          color=mix(color,b,reveal);
        }
        color.a=min(1.,color.a);
        gl_FragColor=vec4(color.rgb/max(.0001,color.a),color.a);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=gl_FragColor.a;
      }`,
    depthWrite: false, depthTest: false,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), material), camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  plane.frustumCulled = false;
  // Placa de vídeo lenta: a imagem fica um pouco menor e perde o foco fino, mas o movimento continua liso.
  let ease = 1, slow = 0;
  function layer(i: number, view: View, factor: number) {
    const target = targets[i];
    target.setSize(Math.max(1, Math.round(size.x * factor)), Math.max(1, Math.round(size.y * factor)));
    clips[i].set(view.camera.near, view.camera.far);
    // O corte do atlas vale só para o corpo.
    const cuts = renderer.clippingPlanes;
    if (view.focus > 0) renderer.clippingPlanes = none;
    renderer.setRenderTarget(target);
    try { renderer.render(view.scene, view.camera); } finally { renderer.setRenderTarget(null); renderer.clippingPlanes = cuts; }
  }

  // Confere na profundidade da imagem quais nomes estão à vista: cada ponto vira um pixel.
  const most = 24, spots = Array.from({ length: most }, () => new T.Vector3()), row = new T.WebGLRenderTarget(most, 1, { depthBuffer: false }), bytes = new Uint8Array(most * 4);
  const test = new T.ShaderMaterial({
    uniforms: { depth: { value: null }, clip: { value: new T.Vector2() }, spots: { value: spots }, slack: { value: 0 }, aspect: { value: 1 } },
    vertexShader: "void main(){ gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `uniform sampler2D depth; uniform vec2 clip; uniform vec3 spots[${most}]; uniform float slack, aspect;
      float far(vec2 uv){ return clip.x*clip.y/mix(clip.y,clip.x,texture2D(depth,uv).x); }
      void main(){ vec3 s=spots[int(gl_FragCoord.x)]; float open=0.;
        for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*vec2(.006/aspect,.006); if(far(s.xy+o)>s.z-slack) open+=1.; }
        gl_FragColor=vec4(open/9.,0.,0.,1.); }`,
    depthTest: false, depthWrite: false,
  });
  const probe = new T.Mesh(plane.geometry, test);
  probe.frustumCulled = false;
  let asking = false;
  return {
    pace(dt: number) {
      slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 14 && ease > 0.55) { ease -= 0.15; slow = 0; }
    },
    render(outer: View, inner?: View, blend = 0) {
      renderer.getDrawingBufferSize(size);
      const factor = Math.min(1, ((software ? 720 : 2048) * ease) / Math.max(size.x, size.y), ease < 1 ? ease : 1);
      layer(0, outer, factor);
      if (inner) layer(1, inner, factor);
      const u = material.uniforms;
      u.progress.value = inner ? blend : 0;
      u.aspect.value = size.x / size.y;
      u.focusA.value = outer.focus;
      u.focusB.value = inner?.focus ?? 0;
      u.fine.value = !software && ease > 0.65;
      renderer.render(plane, camera);
    },
    /** Compila os materiais de uma cena no mesmo formato em que ela será desenhada, sem travar a tela. */
    async warm(view: View) {
      const cuts = renderer.clippingPlanes;
      renderer.clippingPlanes = none;
      renderer.setRenderTarget(targets[1]);
      let done: Promise<unknown>;
      try { done = renderer.compileAsync(view.scene, view.camera); } finally { renderer.setRenderTarget(null); renderer.clippingPlanes = cuts; }
      await done;
    },
    /** Quais pontos (tela de 0 a 1 e distância da câmera) não estão atrás de nada. Responde alguns quadros depois. */
    seen(points: [x: number, y: number, depth: number][], inner: boolean, answer: (open: number[]) => void) {
      if (asking || !points.length) return;
      asking = true;
      const i = inner ? 1 : 0, u = test.uniforms, count = Math.min(most, points.length);
      for (let k = 0; k < count; k++) spots[k].set(...points[k]);
      u.depth.value = targets[i].depthTexture;
      u.clip.value = clips[i];
      u.aspect.value = size.x / size.y;
      u.slack.value = points.reduce((m, q) => Math.min(m, q[2]), Infinity) * 0.05;
      renderer.setRenderTarget(row);
      try { renderer.render(probe, camera); } finally { renderer.setRenderTarget(null); }
      renderer.readRenderTargetPixelsAsync(row, 0, 0, count, 1, bytes).then(() => answer(Array.from({ length: count }, (_, k) => bytes[k * 4] / 255)), () => {}).finally(() => { asking = false; });
    },
    dispose() {
      test.dispose();
      row.dispose();
      plane.geometry.dispose();
      material.dispose();
      for (const t of targets) { t.depthTexture?.dispose(); t.dispose(); }
    },
  };
}
