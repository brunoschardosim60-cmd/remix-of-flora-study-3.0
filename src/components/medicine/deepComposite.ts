import * as T from "three";

export type View = {
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  /** Distância em foco, na unidade da cena. */
  focus: number;
  /** Altura real, em metros, do que cabe na tela à distância do foco. */
  height: number;
  /** Cor do fundo e começo e fim da névoa. Sem eles é o corpo do atlas, que passa sem retoque. */
  back?: T.Color; fog?: T.Vector2;
};
/** A janela por onde a cena de dentro aparece na de fora: presa ao alvo e do tamanho dele. Ver `Nest`. */
export type Porthole = {
  /** Onde o alvo está na tela, de 0 a 1 (y para cima). */
  at: T.Vector2;
  radius: number; birth: number; back: number; full: number; match: number; soften: number;
  /** Altura da tela agora sobre a altura em que a de fora é desenhada: abaixo de 1, a imagem pronta ainda cresce. */
  stretch: number;
  /** Por quantos quadros a imagem de cada uma pode ser reaproveitada. */
  keep: [outer: number, inner: number];
};
/** Que peça aparece em cada quadradinho de uma parte da tela (linhas de baixo para cima): número dela na lista, mais 1; e qual exemplar, ou a que profundidade. */
export type Look = { cells: Uint8Array; cols: number; rows: number; eye: T.PerspectiveCamera };
/** Peça em destaque, vista pela câmera da cena dela (`inner`: a de dentro). */
export type Glow = { camera: T.PerspectiveCamera; geometry: T.BufferGeometry; matrix: T.Matrix4; power: number; inner?: boolean; /** Só em volta deste ponto da tela (0 a 1): peça que ocupa a tela toda acende apenas onde se aponta. */ spot?: T.Vector2 };
type Shot = { scene?: T.Scene; height: number; at: T.Vector2; age: number };

/** Junta duas escalas numa imagem só, com sombra de contato, foco e a passagem de uma para a outra. */
export function deepComposite(renderer: T.WebGLRenderer, software: boolean) {
  const targets = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, {
    samples: software ? 0 : Math.min(4, renderer.capabilities.maxSamples),
    type: T.HalfFloatType,
    // As cópias menores servem para borrar a cena de fora e para medir a cor média em volta do alvo.
    generateMipmaps: !software, minFilter: software ? T.LinearFilter : T.LinearMipmapLinearFilter,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  }));
  const clips = [new T.Vector2(), new T.Vector2()], size = new T.Vector2(), none: T.Plane[] = [];
  const shots: Shot[] = [0, 1].map(() => ({ height: 1, at: new T.Vector2(0.5, 0.5), age: 0 }));
  const material = new T.ShaderMaterial({
    uniforms: {
      colorA: { value: targets[0].texture }, colorB: { value: targets[1].texture },
      depthA: { value: targets[0].depthTexture }, depthB: { value: targets[1].depthTexture },
      clipA: { value: clips[0] }, clipB: { value: clips[1] }, fogB: { value: new T.Vector2(1, 2) },
      backA: { value: new T.Color() }, backB: { value: new T.Color() },
      // Reaproveitar a imagem de um quadro atrás: onde o alvo estava nela e quanto ela cresceu desde então.
      placeA: { value: new T.Vector3(0.5, 0.5, 1) }, placeB: { value: new T.Vector3(0.5, 0.5, 1) }, centre: { value: new T.Vector2(0.5, 0.5) },
      focusA: { value: 0 }, focusB: { value: 0 }, bare: { value: false },
      radius: { value: 0 }, birth: { value: 0 }, backing: { value: 0 }, full: { value: 0 }, match: { value: 0 }, tint: { value: false }, soften: { value: 0 }, lens: { value: 1.866 },
      aspect: { value: 1 }, tall: { value: 800 }, fine: { value: true }, frame: { value: 1 }, aura: { value: null as T.Texture | null }, shine: { value: 0 }, spot: { value: new T.Vector3() },
    },
    vertexShader: `varying vec2 at; varying vec3 gain;
      uniform sampler2D colorA, colorB; uniform vec3 backA, placeA, placeB; uniform vec2 centre; uniform bool bare;
      uniform float radius, birth, aspect, tall; uniform bool tint;
      // Cor média da cena de fora em volta do alvo e da de dentro: na emenda, uma começa com a cor da outra.
      vec3 mean(sampler2D tex, vec3 place, float a, float b, vec3 back, float fill){
        float lod=log2(max(1.,radius*tall*.4)); vec4 sum=vec4(0.);
        for(int i=0;i<20;i++){ float t=float(i)*2.39996, r=radius*mix(a,b,fract(float(i)*.618));
          vec2 uv=centre+vec2(cos(t)/aspect,sin(t))*r; uv=place.xy+(clamp(uv,.02,.98)-centre)*place.z;
          vec4 c=textureLod(tex,uv,lod); c+=vec4(back,1.)*(1.-c.a)*fill; sum+=c; }
        return sum.a>.5?sum.rgb/sum.a:vec3(-1.);
      }
      void main(){ at=uv; gain=vec3(1.);
        if(tint&&birth>0.){ vec3 a=mean(colorA,placeA,.9,1.5,backA,bare?0.:1.), b=mean(colorB,placeB,.1,.8,vec3(0.),0.);
          if(a.x>=0.&&b.x>=0.) gain=clamp((a+.006)/(b+.006),.35,2.8); }
        gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 at; varying vec3 gain;
      uniform sampler2D colorA, colorB, depthA, depthB, aura; uniform float shine; uniform vec3 spot;
      uniform vec2 clipA, clipB, fogB, centre; uniform vec3 backA, backB, placeA, placeB;
      uniform float focusA, focusB, aspect, tall, radius, birth, backing, full, match, soften, lens, frame; uniform bool fine, bare;
      float far(sampler2D d, vec2 uv, vec2 c){ return c.x*c.y/mix(c.y,c.x,texture2D(d,uv).x); }
      float shade(float dz){ return smoothstep(.0012,.011,dz)*(1.-smoothstep(.07,.22,dz)); }
      float contact(sampler2D d, vec2 uv, vec2 c){
        float z=far(d,uv,c); vec2 v=vec2(.87,.5); float sum=0.;
        for(int i=0;i<8;i++){ vec2 o=v*(.004+float(i)*.0042)*vec2(1./aspect,1.);
          float a=1.-far(d,uv+o,c)/z, b=1.-far(d,uv-o,c)/z;
          sum+=max(0.,shade(a)+shade(b)-shade(-a)-shade(-b)); v=mat2(-.737,.676,-.676,-.737)*v; }
        return 1.-min(.62,sum*.06);
      }
      float blurOf(float z, float f){ return smoothstep(.55,2.4,abs(z-f)/min(z,f)); }
      // Uma cena com foco e sombra de contato. \`extra\` borra tudo por igual, em alturas de tela.
      vec4 layer(sampler2D tex, sampler2D d, vec2 uv, vec2 c, float f, bool plain, float extra){
        if(!fine||plain&&extra<=0.) return texture2D(tex,uv);
        float lod=log2(max(1.,extra*tall*.45)), z=far(d,uv,c), own=plain?0.:blurOf(z,f), all=min(1.,extra/.004), wide=.0062+extra;
        vec4 sum=textureLod(tex,uv,lod); float w=1.; vec2 v=vec2(1.,0.);
        for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.); v=mat2(-.7374,.6755,-.6755,-.7374)*v;
          vec2 to=uv+v*r*wide*vec2(1./aspect,1.); float zi=far(d,to,c), bi=plain?0.:blurOf(zi,f);
          float k=max(all,smoothstep(r-.25,r+.25,zi<z?bi:min(bi,own)*1.2)); sum+=textureLod(tex,to,lod)*k; w+=k; }
        vec4 col=sum/w;
        if(!plain&&all<1.) col.rgb*=mix(contact(d,uv,c),1.,max(own*.8,all));
        return col;
      }
      float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float soft(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y); }
      void main(){
        float inside=0., rim=0.; vec2 uvb=placeB.xy+(at-centre)*placeB.z; float zb=0.; bool solid=false;
        if(birth>0.){
          // A janela é uma bola em volta do alvo, presa a ele: cresce com o zoom e tem a beirada irregular, como o tecido.
          zb=far(depthB,uvb,clipB); solid=zb<clipB.y*.97;
          vec2 v=(at-centre)*vec2(aspect,1.); float dz=solid?(zb/focusB-1.)*lens*.55:0.;
          float rough=(soft(v/radius*3.1+7.)-.5)*.3+(soft(v/radius*8.3)-.5)*.14, q=length(vec3(v,dz))/radius+rough;
          inside=birth*max(1.-smoothstep(.62,1.34,q),full);
          // Na beirada a cor é a de fora; no meio, a cor própria aparece antes.
          rim=mix(match,1.,smoothstep(.2,.95,q)*(1.-full));
        }
        vec4 color=vec4(0.);
        if(inside<.999||!solid){
          color=layer(colorA,depthA,placeA.xy+(at-centre)*placeA.z,clipA,focusA,bare,soften);
          if(!bare) color+=vec4(backA,1.)*(1.-color.a);
        }
        color=mix(color,vec4(backB,1.),backing);
        float graded=bare?backing:1.;
        if(inside>0.){
          vec4 b=layer(colorB,depthB,uvb,clipB,focusB,false,0.);
          b.rgb*=mix(vec3(1.),gain,rim);
          // A névoa da cena de dentro termina no que está atrás dela, e não num fundo preto.
          if(solid) b.rgb+=smoothstep(fogB.x,fogB.y,zb)*(color.rgb-backB)*b.a;
          color=color*(1.-b.a*inside)+b*inside;
          graded=max(graded,b.a*inside);
        }
        vec3 x=max(vec3(0.),color.rgb)*1.06; float l=dot(x,vec3(.2126,.7152,.0722));
        x*=(1.+l/6.)/(1.+l*.62);
        vec2 q=(at-.5)*vec2(1.,.9); x*=1.-.62*frame*smoothstep(.12,.62,dot(q,q)*1.7);
        color.rgb=mix(color.rgb,x,graded);
        if(shine>0.){
          // Contorno claro e um brilho em volta da estrutura apontada, tirados das cópias menores da silhueta.
          float edge=textureLod(aura,at,1.).r, halo=0.; vec2 px=vec2(1./aspect,1.)/tall*6.;
          for(int i=0;i<4;i++) halo+=textureLod(aura,at+vec2(i<2?-1.:1.,i%2==0?-1.:1.)*px,3.).r*.25;
          float lit=shine*min(.95,smoothstep(.06,.4,edge)*smoothstep(.94,.6,edge)*.95+halo*(1.-edge)*.4+edge*.07);
          if(spot.z>0.) lit*=1.-smoothstep(.1,.26,length((at-spot.xy)*vec2(aspect,1.)));
          color=mix(color,vec4(.27,.87,.66,1.),lit);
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
  function shoot(target: T.WebGLRenderTarget, view: View) {
    // O corte do atlas vale só para o corpo.
    const cuts = renderer.clippingPlanes;
    if (view.back) renderer.clippingPlanes = none;
    renderer.setRenderTarget(target);
    try { renderer.render(view.scene, view.camera); } finally { renderer.setRenderTarget(null); renderer.clippingPlanes = cuts; }
  }
  /** Desenha uma das cenas. `span`: só o quadrado em volta do alvo, com esse meio lado (em alturas de tela). `keep`: aproveita a imagem anterior por até tantos quadros. */
  function layer(i: number, view: View, factor: number, at: T.Vector2, span = Infinity, keep = 0) {
    const target = targets[i], shot = shots[i], w = Math.max(1, Math.round(size.x * factor)), h = Math.max(1, Math.round(size.y * factor));
    const place = (i ? material.uniforms.placeB : material.uniforms.placeA).value as T.Vector3, grown = view.height / shot.height;
    if (shot.scene === view.scene && shot.age < keep && target.width === w && target.height === h && grown > 0.8 && grown < 1.04) shot.age++;
    else {
      target.setSize(w, h);
      target.scissorTest = span < 1.2;
      if (target.scissorTest) {
        const r = Math.ceil(span * h), x = Math.max(0, Math.floor(at.x * w - r)), y = Math.max(0, Math.floor(at.y * h - r));
        target.scissor.set(x, y, Math.max(1, Math.min(w, Math.ceil(at.x * w + r)) - x), Math.max(1, Math.min(h, Math.ceil(at.y * h + r)) - y));
      }
      clips[i].set(view.camera.near, view.camera.far);
      shoot(target, view);
      shot.scene = view.scene; shot.height = view.height; shot.at.copy(at); shot.age = 0;
    }
    place.set(shot.at.x, shot.at.y, view.height / shot.height);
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
  // Peça em destaque: só a silhueta do que se vê dela, na metade da resolução.
  let halo: T.WebGLRenderTarget | undefined;
  const white = new T.ShaderMaterial({
    uniforms: { depth: { value: null as T.Texture | null }, clip: { value: clips[0] }, size: { value: new T.Vector2() } },
    vertexShader: "void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform sampler2D depth; uniform vec2 clip, size; float far(float z){ return clip.x*clip.y/mix(clip.y,clip.x,z); }
      void main(){ if(far(gl_FragCoord.z)>far(texture2D(depth,gl_FragCoord.xy/size).x)*1.007) discard; gl_FragColor=vec4(1.); }`,
    side: T.DoubleSide, depthTest: false, depthWrite: false,
  });
  const form = new T.Mesh<T.BufferGeometry>(plane.geometry, white);
  form.matrixAutoUpdate = form.matrixWorldAutoUpdate = form.frustumCulled = false;
  function light({ camera: eye, geometry, matrix, power, inner, spot }: Glow) {
    halo ??= new T.WebGLRenderTarget(1, 1, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    halo.setSize(Math.max(1, targets[0].width >> 1), Math.max(1, targets[0].height >> 1));
    form.geometry = geometry;
    form.matrixWorld.copy(matrix);
    white.uniforms.depth.value = targets[inner ? 1 : 0].depthTexture;
    white.uniforms.clip.value = clips[inner ? 1 : 0];
    white.uniforms.size.value.set(halo.width, halo.height);
    const cuts = renderer.clippingPlanes;
    renderer.clippingPlanes = none;
    renderer.setRenderTarget(halo);
    try { renderer.render(form, eye); } finally { renderer.setRenderTarget(null); renderer.clippingPlanes = cuts; }
    material.uniforms.aura.value = halo.texture;
    material.uniforms.shine.value = power;
    material.uniforms.spot.value.set(spot?.x ?? 0, spot?.y ?? 0, spot ? 1 : 0);
  }
  // Quem está em cada ponto: cada peça é pintada com o número dela, numa imagem bem pequena.
  const tags: T.ShaderMaterial[] = [];
  const tagOf = (i: number, side: T.Side) => {
    const m = tags[i] ??= new T.ShaderMaterial({
      uniforms: { id: { value: (i + 1) / 255 } },
      vertexShader: `flat varying int copy; void main(){ copy=-1; vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p; copy=gl_InstanceID;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*p; }`,
      fragmentShader: `uniform float id; flat varying int copy; void main(){
        if(copy>=0) gl_FragColor=vec4(id,float(copy&255)/255.,float((copy>>8)&255)/255.,1.);
        else { float z=gl_FragCoord.z*255.; vec2 r=vec2(fract(z),fract(z*255.)); gl_FragColor=vec4(id,floor(z)/255.,r.x-r.y/255.,r.y); } }`,
      blending: T.NoBlending,
    });
    m.side = side;
    return m;
  };
  const probe = new T.Mesh(plane.geometry, test), centre = new T.Vector2(0.5, 0.5);
  probe.frustumCulled = false;
  let asking = false;
  return {
    pace(dt: number) {
      slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 14 && ease > 0.55) { ease -= 0.15; slow = 0; }
    },
    render(outer: View, inner?: View, hole?: Porthole, glow?: Glow) {
      renderer.getDrawingBufferSize(size);
      const factor = Math.min(1, ((software ? 720 : 2048) * ease) / Math.max(size.x, size.y), ease < 1 ? ease : 1), u = material.uniforms, two = !!inner && !!hole, at = hole?.at ?? centre;
      // Pequena ou borrada, uma cena não precisa ser refeita a cada quadro: a imagem anterior cresce no lugar.
      layer(0, outer, factor, at, Infinity, two ? hole.keep[0] : 0);
      if (two) {
        const span = hole.full > 0 ? Infinity : hole.radius * 1.6 + 0.02;
        layer(1, inner, factor, at, span, hole.keep[1]);
        u.placeA.value.z *= hole.stretch;
        u.backB.value.copy(inner.back!); u.fogB.value.copy(inner.fog!); u.focusB.value = inner.focus;
        u.lens.value = 0.5 / Math.tan(T.MathUtils.degToRad(inner.camera.fov / 2));
        u.radius.value = Math.max(1e-4, hole.radius); u.backing.value = hole.back; u.full.value = hole.full; u.soften.value = hole.soften;
        u.match.value = software ? 0 : hole.match;
        u.tint.value = !software && hole.full < 1;
      } else { u.backing.value = u.soften.value = u.match.value = u.full.value = 0; u.tint.value = false; }
      u.birth.value = two ? hole.birth : 0;
      u.centre.value.copy(at);
      u.aspect.value = size.x / size.y;
      u.tall.value = targets[0].height;
      u.focusA.value = outer.focus;
      u.bare.value = !outer.back;
      if (outer.back) u.backA.value.copy(outer.back);
      u.fine.value = !software && ease > 0.65;
      u.shine.value = 0;
      if (glow && glow.power > 0.02 && !software) light(glow);
      renderer.render(plane, camera);
    },
    /**
     * Quem aparece em cada quadradinho de uma parte da tela. `part` vai de 0 a 1, com y para baixo; `w` e `h` são o tamanho da tela.
     * O resultado chega alguns quadros depois, sem parar o desenho.
     */
    async look(view: View, list: T.Mesh[], part: { x: number; y: number; w: number; h: number }, w: number, h: number, cols: number, rows: number): Promise<Look | undefined> {
      const eye = view.camera.clone(), v = view.camera.view, sheet = new T.WebGLRenderTarget(cols, rows), cells = new Uint8Array(cols * rows * 4), swap: [T.Mesh, T.Material][] = [], aside: [T.Object3D, number][] = [];
      eye.setViewOffset(w, h, (v?.enabled ? v.offsetX : 0) + part.x * w, (v?.enabled ? v.offsetY : 0) + part.y * h, part.w * w, part.h * h);
      eye.updateProjectionMatrix();
      const rank = new Map(list.map((m, i) => [m as T.Object3D, i])), cuts = renderer.clippingPlanes;
      view.scene.traverse((o) => {
        const i = rank.get(o);
        if (i !== undefined) { const mesh = o as T.Mesh, was = mesh.material as T.Material; swap.push([mesh, was]); mesh.material = tagOf(i, was.side); }
        else if ((o as T.Mesh).isMesh || (o as T.Points).isPoints || (o as T.Line).isLine || (o as T.Sprite).isSprite) { aside.push([o, o.layers.mask]); o.layers.mask = 0; }
      });
      renderer.clippingPlanes = none;
      renderer.setRenderTarget(sheet);
      try { renderer.render(view.scene, eye); } finally {
        renderer.setRenderTarget(null);
        renderer.clippingPlanes = cuts;
        for (const [mesh, was] of swap) mesh.material = was;
        for (const [o, mask] of aside) o.layers.mask = mask;
      }
      try { await renderer.readRenderTargetPixelsAsync(sheet, 0, 0, cols, rows, cells); } catch { return undefined; } finally { sheet.dispose(); }
      return { cells, cols, rows, eye };
    },
    /** Quanto as bordas escurecem: no corpo não escurecem. */
    frame(dark: number) { material.uniforms.frame.value = dark; },
    /** Esquece as imagens guardadas: algo mudou na cena sem o zoom andar. */
    refresh() { for (const s of shots) s.scene = undefined; },
    /** Compila os materiais de uma cena no mesmo formato em que ela será desenhada, sem travar a tela. */
    async warm(view: View) {
      const cuts = renderer.clippingPlanes;
      renderer.clippingPlanes = none;
      renderer.setRenderTarget(targets[1]);
      let done: Promise<unknown>;
      try { done = renderer.compileAsync(view.scene, view.camera); } finally { renderer.setRenderTarget(null); renderer.clippingPlanes = cuts; }
      await done;
    },
    /**
     * Desenha a cena uma vez, pequenina e fora da tela. A placa de vídeo já recebe tudo (senão a primeira aparição daria um tranco)
     * e se mede até onde a cena preenche a tela em volta do alvo (`reach`, em alturas de tela) e quanto a face da frente está antes dele (`front`, em distâncias da câmera).
     */
    async measure(view: View): Promise<{ reach: number; front: number }> {
      const n = 48, small = new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, depthTexture: new T.DepthTexture(n, n, T.UnsignedIntType) }), out = new T.WebGLRenderTarget(n, n, { depthBuffer: false }), data = new Uint8Array(n * n * 4);
      const look = new T.ShaderMaterial({
        uniforms: { color: { value: small.texture }, depth: { value: small.depthTexture }, clip: { value: new T.Vector2(view.camera.near, view.camera.far) }, focus: { value: view.focus } },
        vertexShader: "varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }",
        fragmentShader: `varying vec2 at; uniform sampler2D color, depth; uniform vec2 clip; uniform float focus;
          void main(){ float z=clip.x*clip.y/mix(clip.y,clip.x,texture2D(depth,at).x), k=clamp(z/focus-.5,0.,1.)*255.; gl_FragColor=vec4(texture2D(color,at).a,floor(k)/255.,fract(k),1.); }`,
        depthTest: false, depthWrite: false,
      });
      const sheet = new T.Mesh(plane.geometry, look);
      sheet.frustumCulled = false;
      try {
        shoot(small, view);
        renderer.setRenderTarget(out);
        try { renderer.render(sheet, camera); } finally { renderer.setRenderTarget(null); }
        await renderer.readRenderTargetPixelsAsync(out, 0, 0, n, n, data);
      } catch { return { reach: 0, front: 0 }; } finally { look.dispose(); small.depthTexture?.dispose(); small.dispose(); out.dispose(); }
      const pixel = (x: number, y: number) => (Math.floor(y) * n + Math.floor(x)) * 4;
      let reach = 0;
      for (let r = 1; r < n / 2 - 1; r++) {
        let hit = 0;
        for (let i = 0; i < 48; i++) hit += data[pixel(n / 2 + r * Math.cos(i * 0.1309), n / 2 + r * Math.sin(i * 0.1309))] / 255;
        if (hit < 48 * 0.72) break;
        reach = (r + 0.5) / n;
      }
      const middle = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].map(([x, y]) => pixel(n / 2 + x, n / 2 + y)).filter((i) => data[i] > 200).map((i) => (data[i + 1] + data[i + 2] / 255) / 255 + 0.5).sort((a, b) => a - b);
      return { reach, front: middle.length ? 1 - middle[middle.length >> 1] : 0 };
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
      halo?.dispose();
      white.dispose();
      for (const m of tags) m.dispose();
      plane.geometry.dispose();
      material.dispose();
      for (const t of targets) { t.depthTexture?.dispose(); t.dispose(); }
    },
  };
}
