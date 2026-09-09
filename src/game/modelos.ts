import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * MODELOS 3D EXTERNOS
 *
 * O carro e o prédio vêm de arquivos .glb em `public/`. São pesados, então:
 *
 * - só são baixados quando alguém precisa deles (o mapa da central não usa
 *   nenhum dos dois);
 * - a cena carregada fica em cache e é clonada para cada uso;
 * - o `preparar()` roda no tempo ocioso do navegador, depois que a central já
 *   está na tela, para a missão não começar esperando download.
 */

export type NomeModelo = 'carro' | 'predio';

const CAMINHOS: Record<NomeModelo, string> = {
  carro: 'police_car.glb',
  predio: 'predio.glb',
};

const cache = new Map<NomeModelo, Promise<THREE.Group>>();
let loader: GLTFLoader | null = null;

/** Resolve o caminho contra a base do documento — funciona em subpasta. */
function url(arquivo: string) {
  return new URL(arquivo, document.baseURI).href;
}

export function carregarModelo(nome: NomeModelo): Promise<THREE.Group> {
  const guardado = cache.get(nome);
  if (guardado) return guardado;

  loader ??= new GLTFLoader();
  const p = new Promise<THREE.Group>((resolve, reject) => {
    loader!.load(
      url(CAMINHOS[nome]),
      (gltf) => {
        const raiz = gltf.scene;
        raiz.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          m.castShadow = true;
          m.receiveShadow = true;
          // o modelo fica em cache e é reaproveitado entre missões: marcar
          // geometria e material impede que o dispose de uma cena os destrua
          m.geometry.userData.compartilhado = true;
          // os modelos do Sketchfab vêm com dupla face por precaução: fechar
          // isso corta metade do trabalho do rasterizador sem mudar nada visível
          const mat = m.material as THREE.Material | THREE.Material[];
          for (const x of Array.isArray(mat) ? mat : [mat]) {
            if (!x) continue;
            x.side = THREE.FrontSide;
            x.userData.compartilhado = true;
          }
        });
        resolve(raiz);
      },
      undefined,
      reject,
    );
  });
  cache.set(nome, p);
  return p;
}

/** Deixa o modelo com a altura/comprimento pedidos, apoiado no chão e centrado. */
export function ajustar(
  raiz: THREE.Object3D,
  eixo: 'x' | 'y' | 'z',
  medida: number,
  { assentar = true, centrar = true }: { assentar?: boolean; centrar?: boolean } = {},
) {
  const caixa = new THREE.Box3().setFromObject(raiz);
  const tam = caixa.getSize(new THREE.Vector3());
  const atual = eixo === 'x' ? tam.x : eixo === 'y' ? tam.y : tam.z;
  const k = atual > 0.0001 ? medida / atual : 1;
  raiz.scale.multiplyScalar(k);

  const caixa2 = new THREE.Box3().setFromObject(raiz);
  const centro = caixa2.getCenter(new THREE.Vector3());
  if (centrar) {
    raiz.position.x -= centro.x;
    raiz.position.z -= centro.z;
  }
  if (assentar) raiz.position.y -= caixa2.min.y;
  return raiz;
}

/** Baixa os dois modelos no tempo ocioso, sem atrapalhar a central. */
export function prepararModelos() {
  const iniciar = () => {
    void carregarModelo('carro').catch(() => {});
    void carregarModelo('predio').catch(() => {});
  };
  const ric = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback;
  if (ric) ric(iniciar);
  else window.setTimeout(iniciar, 2500);
}

/**
 * Transforma um modelo em InstancedMesh pronto para muitas cópias.
 *
 * Dois cuidados que fazem a diferença quando são dezenas de cópias:
 *
 * 1. As peças do modelo são fundidas por material. O predio.glb tem 40 malhas e
 *    10 materiais; sem fundir, cada cópia custaria 40 lotes de desenho.
 * 2. As cópias são repartidas por região do mapa. Uma leva única cobriria a
 *    cidade inteira e nunca sairia do campo de visão, então tudo seria
 *    desenhado sempre; por região, o Three descarta o que está fora da tela.
 */
export function instanciar(
  raiz: THREE.Object3D,
  matrizes: THREE.Matrix4[],
  { cores, ladoRegiao = 900 }: { cores?: THREE.Color[]; ladoRegiao?: number } = {},
): THREE.Group {
  const grupo = new THREE.Group();
  if (!matrizes.length) return grupo;

  raiz.updateWorldMatrix(true, true);
  const inversa = new THREE.Matrix4().copy(raiz.matrixWorld).invert();
  const local = new THREE.Matrix4();

  // junta as geometrias por material, já no espaço da raiz do modelo
  const porMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  raiz.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    local.copy(inversa).multiply(m.matrixWorld);
    const geo = m.geometry.clone();
    geo.applyMatrix4(local);
    // a fusão exige o mesmo conjunto de atributos em todas as peças
    for (const nome of Object.keys(geo.attributes)) {
      if (nome !== 'position' && nome !== 'normal' && nome !== 'uv') geo.deleteAttribute(nome);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.morphAttributes = {};
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    const lista = porMaterial.get(mat);
    if (lista) lista.push(geo);
    else porMaterial.set(mat, [geo]);
  });

  const pecas: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
  for (const [mat, geos] of porMaterial) {
    const unida = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!unida) continue; // fusão impossível: descarta essa parte em silêncio
    unida.userData.compartilhado = false; // clone: pode ser descartado
    pecas.push({ geo: unida, mat });
  }

  // agrupa as cópias por célula do mapa
  const regioes = new Map<string, number[]>();
  const pos = new THREE.Vector3();
  for (let i = 0; i < matrizes.length; i++) {
    pos.setFromMatrixPosition(matrizes[i]);
    const chave = Math.floor(pos.x / ladoRegiao) + ':' + Math.floor(pos.z / ladoRegiao);
    const lista = regioes.get(chave);
    if (lista) lista.push(i);
    else regioes.set(chave, [i]);
  }

  for (const [, indices] of regioes) {
    for (const { geo, mat } of pecas) {
      const inst = new THREE.InstancedMesh(geo, mat, indices.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      for (let k = 0; k < indices.length; k++) {
        inst.setMatrixAt(k, matrizes[indices[k]]);
        // um tom por cópia evita a sensação de prédio repetido
        if (cores) inst.setColorAt(k, cores[indices[k]]);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      grupo.add(inst);
    }
  }

  return grupo;
}
