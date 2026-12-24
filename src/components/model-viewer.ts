import {
  AdditiveBlending,
  type AnimationClip,
  AnimationMixer,
  Box3,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PerspectiveCamera,
  Scene,
  Timer,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FIELD_OF_VIEW = 30;
const DIRECTION = new Vector3(-0.55, 0.2, 1).normalize();
const MARGIN = 1.08;
const MAX_PIXEL_RATIO = 2;
const CLOSEST = 0.25;
const FARTHEST = 2.5;
/** The positions in the animation, from 0 to 1, that must fit in the view. */
const MEASURED_POSITIONS = [0, 0.25, 0.5, 0.75];

interface Loaded {
  root: Object3D;
  mixer: AnimationMixer;
  /** The places of the vertices during the animation. */
  points: Vector3[];
}

const meshesOf = (root: Object3D) => {
  const meshes: Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node);
  });
  return meshes;
};

const materialsOf = ({ material }: Mesh): Material[] => [material].flat();

/** The bones move the vertices out of the bounds of the mesh, so three.js cannot hide it. */
const prepare = (mesh: Mesh) => {
  mesh.frustumCulled = false;
  for (const material of materialsOf(mesh))
    if (material.name === 'additive') {
      material.blending = AdditiveBlending;
      material.depthWrite = false;
    }
};

const start = (root: Object3D, clip: AnimationClip): Loaded => {
  const mixer = new AnimationMixer(root);
  mixer.clipAction(clip).play();
  const meshes = meshesOf(root);
  const points: Vector3[] = [];
  for (const position of MEASURED_POSITIONS) {
    mixer.setTime(clip.duration * position);
    root.updateMatrixWorld(true);
    for (const mesh of meshes)
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++)
        points.push(
          mesh
            .getVertexPosition(i, new Vector3())
            .applyMatrix4(mesh.matrixWorld),
        );
  }
  mixer.setTime(0);
  return { root, mixer, points };
};

const release = ({ root, mixer }: Loaded) => {
  mixer.stopAllAction();
  for (const mesh of meshesOf(root)) {
    mesh.geometry.dispose();
    for (const material of materialsOf(mesh)) {
      if (material instanceof MeshBasicMaterial) material.map?.dispose();
      material.dispose();
    }
  }
};

/** Draws one model on a canvas that fills its parent. It throws an error without WebGL. */
export function createModelViewer(
  canvas: HTMLCanvasElement,
  isInteractive: boolean,
) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
  const scene = new Scene();
  const camera = new PerspectiveCamera(FIELD_OF_VIEW);
  const controls = new OrbitControls(camera, isInteractive ? canvas : null);
  controls.enablePan = false;
  controls.enableDamping = true;
  const loader = new GLTFLoader();
  const timer = new Timer();
  timer.connect(document);

  let loaded: Loaded | null = null;
  let request = 0;
  let isPlaying = true;
  let mustDraw = true;
  controls.addEventListener('change', () => {
    mustDraw = true;
  });

  /** Puts the camera at the shortest distance from which all the model is visible. */
  const frame = () => {
    if (!loaded) return;
    const { points } = loaded;
    const center = new Box3().setFromPoints(points).getCenter(controls.target);
    camera.position.copy(center).add(DIRECTION);
    camera.lookAt(center);
    camera.position.copy(center);
    camera.updateMatrixWorld();
    const height = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) / MARGIN;
    const width = height * camera.aspect;
    const seen = new Vector3();
    let distance = 0;
    for (const point of points) {
      const { x, y, z } = seen
        .copy(point)
        .applyMatrix4(camera.matrixWorldInverse);
      const needed = Math.max(Math.abs(x) / width, Math.abs(y) / height);
      distance = Math.max(distance, z + needed);
    }
    camera.position.copy(center).addScaledVector(DIRECTION, distance);
    camera.near = distance / 100;
    camera.far = distance * FARTHEST * 2;
    camera.updateProjectionMatrix();
    controls.minDistance = distance * CLOSEST;
    controls.maxDistance = distance * FARTHEST;
    controls.saveState();
    controls.reset();
    mustDraw = true;
  };

  const clear = () => {
    request++;
    if (!loaded) return;
    scene.remove(loaded.root);
    release(loaded);
    loaded = null;
    mustDraw = true;
  };

  const resizeObserver = new ResizeObserver(([{ contentRect }]) => {
    const { width, height } = contentRect;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    frame();
    mustDraw = true;
  });
  resizeObserver.observe(canvas.parentElement ?? canvas);

  renderer.setAnimationLoop((time) => {
    timer.update(time);
    controls.update();
    if (isPlaying && loaded) loaded.mixer.update(timer.getDelta());
    else if (!mustDraw) return;
    renderer.render(scene, camera);
    mustDraw = false;
  });

  return {
    clear,
    async show(url: string) {
      clear();
      const current = request;
      const { scene: root, animations } = await loader.loadAsync(url);
      const next = start(root, animations[0]);
      if (current !== request) {
        release(next);
        return;
      }
      loaded = next;
      meshesOf(root).forEach(prepare);
      scene.add(root);
      frame();
    },
    setPlaying(value: boolean) {
      isPlaying = value;
    },
    rotate: (left: number, up: number) => {
      controls.rotateLeft(left);
      controls.rotateUp(up);
    },
    /** A scale below 1 moves the camera nearer. */
    zoom: (scale: number) => controls.dollyIn(scale),
    reset: () => controls.reset(),
    dispose() {
      clear();
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      if (isInteractive) controls.dispose();
      timer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type ModelViewer = ReturnType<typeof createModelViewer>;
