import {
  AmbientLight, Box3, DirectionalLight, DoubleSide, HemisphereLight,
  Mesh, MeshStandardMaterial, PerspectiveCamera, Plane, Raycaster, Scene,
  Vector2, Vector3, WebGLRenderer, SRGBColorSpace, PCFShadowMap,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { cutPosition, emptyStack, layers, views, type LayerId, type Part, type Region, type Stack } from "./atlasLayers";

type NativePart = Part & { mesh: Mesh; base: MeshStandardMaterial };
type Callbacks = {
  translate: (name: string, layer: Exclude<LayerId,"surface">, index: number) => string;
  catalog: (parts: Part[]) => void;
  status: (pending: number, failed: string[]) => void;
  pick: (part: Part | null) => void;
  lost: () => void;
};

function pigment(layer: LayerId, name: string) {
  switch (layer) {
    case "surface": return "#c58968";
    case "muscular": return /aponeuros|ligament|tendon|fascia|retinaculum/i.test(name) ? "#e1c4aa" : "#ac3930";
    case "skeletal": return /cartilage|disc/i.test(name) ? "#b0adaa" : "#e4d4b5";
    case "vascular": return /vein|venous|sinus|vena/i.test(name) ? "#315886" : /atrium|ventricle/i.test(name) ? "#963137" : "#c93136";
    case "nervous": return /gyrus|cortex|cereb|brain/i.test(name) ? "#d29b88" : "#f8bf54";
    case "organs":
      if (/lung/i.test(name)) return "#b57575";
      if (/gallbladder/i.test(name)) return "#677342";
      if (/liver/i.test(name)) return "#762e2a";
      if (/trachea|bronch/i.test(name)) return "#bd9681";
      if (/pancreas|omentum/i.test(name)) return "#d49a56";
      return "#c5755b";
  }
}

// Procedural surface finish only. The GLBs supply the shapes and anatomical boundaries.
function tissue(layer: LayerId, color: string) {
  const muscle = color === "#ac3930";
  const material = new MeshStandardMaterial({
    color, roughness:layer === "skeletal" ? .68 : layer === "surface" ? .61 : .46,
    metalness:0, side:DoubleSide, clipShadows:true,
  });
  material.customProgramCacheKey = () => muscle ? "muscle-grain" : "fine-grain";
  material.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec3 atlasP;\n" + shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\natlasP = position;");
    shader.fragmentShader = "varying vec3 atlasP;\n" + shader.fragmentShader.replace("#include <color_fragment>", `
      #include <color_fragment>
      vec3 cells = fract(floor(atlasP * 1500.) * vec3(.1031,.11369,.13787));
      cells += dot(cells, cells.yzx + 19.19);
      float grain = fract((cells.x + cells.y) * cells.z) - .5;
      diffuseColor.rgb *= 1. + grain * .085;
      ${muscle ? `
        float strand = atlasP.x * 2950. + 66. * sin(22. * atlasP.y + atlasP.z * 8.);
        float falloff = 1. - smoothstep(.4, 4., fwidth(strand));
        diffuseColor.rgb *= 1. + falloff * (.09 * sin(strand) + .05 * sin(strand * 2.15));
      ` : ""}
    `);
  };
  return material;
}

export function createAtlas(canvas: HTMLCanvasElement, callbacks: Callbacks) {
  const renderer = new WebGLRenderer({ canvas, alpha:true, antialias:true, powerPreference:"high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.localClippingEnabled = true;
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software = info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene();
  const camera = new PerspectiveCamera(34,1,.002,12);
  const orbit = new OrbitControls(camera,canvas);
  orbit.enableDamping = !software;
  orbit.dampingFactor = .13;
  orbit.minDistance = .025;
  orbit.maxDistance = 5;
  orbit.zoomSpeed = 1.1;
  orbit.rotateSpeed = .65;
  orbit.autoRotateSpeed = .8;
  const key = new DirectionalLight("#ffebd5",2.25);
  key.position.set(-1.8,3.5,3);
  key.target.position.y = 1;
  key.castShadow = true;
  key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{ left:-1,right:1,top:1.1,bottom:-1.1,near:.1,far:8 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.00014;
  key.shadow.normalBias = .0014;
  const rim = new DirectionalLight("#a4e6ff",2.5);
  rim.position.set(2,2,-2);
  const back = new DirectionalLight("#ffe7dc",1.3);
  back.position.set(-2,1,-2);
  scene.add(key,key.target,rim,back,new HemisphereLight("#ffece1","#92788a",1.13),new AmbientLight("#ffebda",.27));
  const records = new Map<string,NativePart>();
  const materials = new Map<string,MeshStandardMaterial>();
  const selected = new MeshStandardMaterial({ color:"#78efd3",emissive:"#0c594d",side:DoubleSide,roughness:.44,clipShadows:true });
  const draco = new DRACOLoader().setDecoderPath("/medicine/models/draco/").setWorkerLimit(3);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const pending = new Set<string>(), failed = new Set<string>(), loaded = new Set<string>();
  let disposed = false, scheduled = 0, animating = false, first = true;
  let stack = emptyStack, coverings = false, isolated = false, current = "", hidden: string[] = [];
  const target = new Vector3(), destination = new Vector3();
  let region: Region = "Tronco";
  function render() {
    scheduled = 0;
    if (disposed) return;
    if (animating) {
      const factor = software || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : .2;
      camera.position.lerp(destination,factor);
      orbit.target.lerp(target,factor);
      animating = camera.position.distanceTo(destination) + orbit.target.distanceTo(target) > .0005;
    }
    orbit.update();
    renderer.render(scene,camera);
    if (animating || orbit.autoRotate) draw();
  }
  function draw() {
    if (!scheduled && !disposed) scheduled = requestAnimationFrame(render);
  }
  orbit.addEventListener("change",draw);
  orbit.addEventListener("start",()=>{animating=false;});
  function focus(center: Vector3, distance: number, direction: Vector3) {
    target.copy(center);
    destination.copy(center).addScaledVector(direction.normalize(), distance);
    if (first) {
      camera.position.copy(destination);
      orbit.target.copy(target);
      first = false;
    }
    animating = true;
    draw();
  }
  function frame(view: Region) {
    region = view;
    const [x,y,height,width] = views[view];
    focus(new Vector3(x,y,0),Math.max(height, width/camera.aspect)/.61,new Vector3(.04,.035,1));
  }
  function fit(id: string) {
    const part = records.get(id);
    if (!part) return;
    const bounds = new Box3().setFromObject(part.mesh);
    const size = bounds.getSize(new Vector3());
    focus(bounds.getCenter(new Vector3()),Math.max(.035,size.y, size.z, size.x/camera.aspect)*2.55,
      camera.position.clone().sub(orbit.target));
  }
  function resize() {
    const {clientWidth:w,clientHeight:h} = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,software ? 1 : 1.6));
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
    if (isolated) fit(current); else frame(region);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function paint() {
    const updated = new Set<MeshStandardMaterial>();
    for (const [id,part] of records) {
      const amount = stack[part.layer];
      const cover = /\bfascia\b|aponeuros|rectus sheath|^pleura$|omentum/i.test(part.raw);
      part.mesh.visible = isolated ? current===id : amount>0 && !hidden.includes(id) && (!cover || coverings);
      const mat = !isolated && id===current ? selected : part.base;
      part.mesh.material = mat;
      if (updated.has(mat)) continue;
      updated.add(mat);
      const clipped = !isolated && amount>0 && amount<1;
      if (clipped) {
        if (!mat.clippingPlanes?.length) {
          mat.clippingPlanes = [new Plane(new Vector3(-1,0,0),0)];
          mat.needsUpdate = true;
        }
        mat.clippingPlanes[0].constant = cutPosition(amount);
      } else if (mat.clippingPlanes?.length) {
        mat.clippingPlanes = null;
        mat.needsUpdate = true;
      }
    }
    renderer.shadowMap.needsUpdate = true;
    draw();
  }
  function status() {
    callbacks.status(pending.size,[...failed]);
  }
  async function load(file: string) {
    if (loaded.has(file) || pending.has(file) || failed.has(file)) return;
    pending.add(file);
    status();
    try {
      const { scene:root } = await loader.loadAsync("/medicine/models/zanatomy-"+file+"-hd-v2.glb");
      root.traverse(object => {
        if (!(object instanceof Mesh)) return;
        const mesh = object;
        mesh.material.dispose();
        if (disposed) { mesh.geometry.dispose(); return; }
        const raw = String(mesh.userData.anatomyName || mesh.name);
        const layer: LayerId = ({bone:"skeletal",muscle:"muscular",organ:"organs"} as Record<string,LayerId>)[mesh.userData.anatomyType] ?? mesh.userData.anatomyType;
        if (!layers.some(l => l.id===layer)) { mesh.visible=false; return; }
        const id = file + ":" + mesh.name;
        const color = pigment(layer,raw);
        const key = layer+color;
        if (!materials.has(key)) materials.set(key,tissue(layer,color));
        const base = materials.get(key)!;
        const term = raw.replace(/\.[lr]$/i,"").replace(/[()]/g,"");
        const names:Record<string,string> = {
          "Pectoral fascia":"Fáscia peitoral","Deltoid fascia":"Fáscia deltoidea",
          "Sternocostal head of pectoralis major muscle":"Peitoral maior · cabeça esternocostal",
          "Clavicular head of pectoralis major muscle":"Peitoral maior · cabeça clavicular",
          "Abdominal part of pectoralis major muscle":"Peitoral maior · parte abdominal",
          "Acromial part of deltoid muscle":"Deltoide · parte acromial",
          "Clavicular part of deltoid muscle":"Deltoide · parte clavicular",
          "Rectus abdominis muscle":"Reto do abdome","Pectoralis minor muscle":"Peitoral menor",
          "External abdominal oblique muscle":"Oblíquo externo do abdome",
          "Superior lobe of left lung":"Lobo superior do pulmão esquerdo",
          "Superior lobe of right lung":"Lobo superior do pulmão direito",
          "Middle lobe of right lung":"Lobo médio do pulmão direito",
          "Inferior lobe of left lung":"Lobo inferior do pulmão esquerdo",
          "Inferior lobe of right lung":"Lobo inferior do pulmão direito",
          "Body of sternum":"Corpo do esterno","Manubrium of sternum":"Manúbrio do esterno",
        };
        const title = names[term] ? names[term]+(raw.endsWith(".r")?" · lado direito":raw.endsWith(".l")?" · lado esquerdo":"") :
          callbacks.translate(raw,layer==="surface" ? "muscular" : layer,records.size);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.atlasId = id;
        mesh.material = base;
        records.set(id,{id,mesh,base,raw,title,layer});
      });
      if (disposed) return;
      scene.add(root);
      loaded.add(file);
      callbacks.catalog([...records.values()].map(({title,id,layer,raw})=>({title,id,layer,raw})));
      paint();
    } catch (error) {
      if (!disposed) { failed.add(file); console.warn("Modelo indisponível",file,error); }
    } finally {
      pending.delete(file);
      if (disposed && !pending.size) draco.dispose();
      if (!disposed) status();
    }
  }

  let start: Vector2 | null = null;
  const ray = new Raycaster();
  function down(event: PointerEvent) {
    start = event.isPrimary && event.button===0 ? new Vector2(event.clientX,event.clientY) : null;
  }
  function up(event: PointerEvent) {
    if (!start || start.distanceTo(new Vector2(event.clientX,event.clientY))>5) return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2((event.clientX-box.left)/box.width*2-1,1-(event.clientY-box.top)/box.height*2),camera);
    const visible = [...records.values()].filter(p=>p.mesh.visible).map(p=>p.mesh);
    const hit = ray.intersectObjects(visible,false).find(item => {
      const material = (item.object as Mesh).material as MeshStandardMaterial;
      return !material.clippingPlanes?.some(p=>p.distanceToPoint(item.point)<0);
    });
    callbacks.pick(hit ? records.get(hit.object.userData.atlasId) ?? null : null);
    start = null;
  }
  canvas.addEventListener("pointerdown",down);
  canvas.addEventListener("pointerup",up);
  canvas.addEventListener("webglcontextlost",callbacks.lost);
  return {
    frame,fit,
    show(next:Stack, id:string, solo:boolean, removed:string[], membranes:boolean) {
      coverings=membranes;
      stack=next; current=id; isolated=solo; hidden=removed;
      for (const l of layers) if (next[l.id]>0) void load(l.file);
      paint();
    },
    retry() { for (const file of [...failed]) {failed.delete(file); void load(file);} },
    rotate(value:boolean) {orbit.autoRotate=value; draw();},
    zoom(factor:number) {
      animating=false;
      camera.position.sub(orbit.target).multiplyScalar(factor).add(orbit.target);
      draw();
    },
    turn(side:number) {
      const angle = side*Math.PI/2;
      focus(orbit.target,camera.position.distanceTo(orbit.target),new Vector3(Math.sin(angle),0,Math.cos(angle)));
    },
    dispose() {
      disposed=true;
      cancelAnimationFrame(scheduled);
      observer.disconnect();
      canvas.removeEventListener("pointerdown",down);
      canvas.removeEventListener("pointerup",up);
      canvas.removeEventListener("webglcontextlost",callbacks.lost);
      orbit.dispose();
      if (!pending.size) draco.dispose();
      for (const part of records.values()) part.mesh.geometry.dispose();
      for (const mat of materials.values()) mat.dispose();
      selected.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}
