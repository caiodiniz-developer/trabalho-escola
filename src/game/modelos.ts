import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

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
 * Transforma um modelo em InstancedMesh: uma por par geometria+material, com a
 * transformação local de cada peça já embutida. O número de draw calls passa a
 * depender só de quantas peças o modelo tem, não de quantas cópias há na cena.
 */
export function instanciar(raiz: THREE.Object3D, matrizes: THREE.Matrix4[]): THREE.Group {
  const grupo = new THREE.Group();
  if (!matrizes.length) return grupo;

  raiz.updateWorldMatrix(true, true);
  const inversa = new THREE.Matrix4().copy(raiz.matrixWorld).invert();
  const local = new THREE.Matrix4();
  const final = new THREE.Matrix4();

  raiz.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const materiais = Array.isArray(m.material) ? m.material : [m.material];

    // leva a peça para o espaço da raiz do modelo
    local.copy(inversa).multiply(m.matrixWorld);
    const geo = m.geometry.clone();
    geo.applyMatrix4(local);

    geo.userData.compartilhado = false; // a geometria aqui é clone, pode ser descartada
    const inst = new THREE.InstancedMesh(geo, materiais[0], matrizes.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    for (let i = 0; i < matrizes.length; i++) {
      final.copy(matrizes[i]);
      inst.setMatrixAt(i, final);
    }
    inst.instanceMatrix.needsUpdate = true;
    grupo.add(inst);
  });

  return grupo;
}
