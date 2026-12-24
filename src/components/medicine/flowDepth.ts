import type { Material } from "three";

/**
 * O que corre dentro de um tubo aparece através da parede dele, e só dela: na conta do que está na frente, cada marca vale como
 * se estivesse na parede (`wall`, em metros, uma por marca). Os outros órgãos continuam tapando.
 * `lift`: quanto de corpo dá para atravessar além disso, igual para todas as marcas.
 */
export function throughWall(material: Material, key: string, lift = { value: 0 }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lift = lift;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float wall;\nuniform float lift;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 atWall = projectionMatrix * vec4(mvPosition.xyz * max(0.03, 1.0 - max(wall, lift) / length(mvPosition.xyz)), 1.0);
        gl_Position.z = atWall.z / atWall.w * gl_Position.w;`);
  };
  material.customProgramCacheKey = () => "flora-" + key;
  return lift;
}
