import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  DataTexture,
  DoubleSide,
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PlaneGeometry,
  RedFormat,
  Scene,
  ShaderMaterial,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { assetUrl } from '@/logic/asset-url';
import type { Position } from '@/logic/draw-points';
import type { Lens, View } from '@/logic/view';
import { MAP_SIZE } from '@/logic/world-map';
import { REGION_TINTS } from '@/logic/world-map.build';
import { REGIONS, ZONES } from '@/logic/zones';

const FOLDER = '/terrain';
const MAX_PIXEL_RATIO = 2;
const CHUNK = 256;
const CHUNK_COLUMNS = MAP_SIZE[0] / CHUNK;
const CHUNK_ROWS = MAP_SIZE[1] / CHUNK;
/** The disc uses 128 units for each pixel of the map. */
const UNITS = 128;
/** The atlas and the materials are in "readAtlas" of tools/datamine/world-map.mts. */
const ATLAS_WIDTH = 256;
const ATLAS_HEIGHT = 1344;
const BEACH_MATERIAL = 256;
const ROAD_MATERIAL = 272;
const PALETTES = 285;
const COAST_MATERIAL = 300;
/** The flat image of the map. */
const FLAT_MATERIAL = 301;
const COLORS = 16;
const CELL = 64;
const COLUMNS = MAP_SIZE[0] / CELL;
const ROWS = MAP_SIZE[1] / CELL;
const HEIGHT_STEP = 8;
const HEIGHT_UNITS = 12;

/** Colors and lines, as in the flat map (world-map.module.css). */
export interface TerrainDrawing {
  hasZones: boolean;
  hasRegions: boolean;
  /** The number of an area, or 0. */
  pointedZone: number;
  selectedZone: number;
  shownRegion: number;
}

/** The same projection as in view.ts. The depth only has to keep the order. */
const VERTEX = `
uniform vec3 view;
uniform vec3 lens;
uniform vec2 frame;
uniform vec2 origin;
uniform float unit;
in vec2 detail;
in float material;
out vec3 place;
centroid out vec2 texel;
flat out int kind;
void main() {
  place = vec3(origin, 0.0) + position * unit;
  texel = detail;
  kind = int(material);
  vec2 ground = place.xy - view.xy;
  float forward = ground.y * lens.x + place.z * lens.y;
  float size = 1.0 - forward * lens.z;
  vec2 pixel = vec2(ground.x, ground.y * lens.y - place.z * lens.x) * view.z;
  // The model hides the flat image, which is at the same height as the sea.
  float behind = kind == ${FLAT_MATERIAL} ? 4.0 : 0.0;
  gl_Position = vec4(pixel * vec2(2.0, -2.0) / frame, (behind - forward) / 4000.0, size);
}`;

const FRAGMENT = `
uniform sampler2D image;
uniform sampler2D indexes;
uniform sampler2D palettes;
uniform sampler2D areas;
uniform sampler2D loaded;
uniform vec3 lens;
uniform vec3 tints[6];
uniform vec2 layers;
uniform vec3 chosen;
uniform float ratio;
in vec3 place;
centroid in vec2 texel;
flat in int kind;
out vec4 color;

const vec3 BLUE = vec3(0.612, 0.863, 0.996);
const vec3 SEA = vec3(18.0, 36.0, 52.0) / 255.0;
const vec3 COAST = vec3(28.0, 56.0, 78.0) / 255.0;

vec4 texelColor(vec2 at) {
  vec2 point = at + vec2(0.0, kind >= ${ROAD_MATERIAL} ? 1280.0 : 1024.0);
  if (kind < ${BEACH_MATERIAL}) {
    // A picture of 128 x 128 has 16 squares, and a triangle does not go out of its square.
    vec2 square = vec2(kind & 3, (kind >> 2) & 3) * 32.0;
    vec2 picture = vec2((kind >> 4) & 1, kind >> 5) * 128.0;
    point = picture + clamp(at * 0.5, square, square + 31.0);
  }
  int index = int(texelFetch(indexes, ivec2(floor(point)), 0).r * 255.0 + 0.5);
  vec4 found = texelFetch(palettes, ivec2(index, kind), 0);
  return vec4(min(vec3(1.0), found.rgb * 1.45) * found.a, found.a);
}

ivec3 areaOf(ivec2 cell) {
  if (cell.x < 0 || cell.y < 0 || cell.x >= ${COLUMNS} || cell.y >= ${ROWS}) return ivec3(0);
  return ivec3(texelFetch(areas, cell, 0).rgb * 255.0 + 0.5);
}

/** Each side of a border draws one half of the line. */
float line(float distance, float width) {
  return 1.0 - smoothstep(width * ratio * 0.5 - 0.5, width * ratio * 0.5 + 0.5, distance);
}

void main() {
  vec3 ground = texture(image, place.xy / vec2(${MAP_SIZE.join('.0, ')}.0)).rgb;
  if (kind == ${FLAT_MATERIAL} && texelFetch(loaded, ivec2(place.xy / ${CHUNK}.0), 0).r > 0.5) ground = SEA;
  if (kind == ${COAST_MATERIAL}) ground = COAST;
  else if (kind < ${COAST_MATERIAL}) {
    vec2 dx = dFdx(texel);
    vec2 dy = dFdy(texel);
    vec4 near = (texelColor(texel + 0.125 * dx + 0.375 * dy) + texelColor(texel - 0.125 * dx - 0.375 * dy)
      + texelColor(texel + 0.375 * dx - 0.125 * dy) + texelColor(texel - 0.375 * dx + 0.125 * dy)) / 4.0;
    // Far from the camera, the image has better colors than the small part of a texture.
    float texels = max(length(dx), length(dy)) * (kind < ${BEACH_MATERIAL} ? 0.5 : 1.0);
    ground = mix(near.rgb + ground * (1.0 - near.a), ground, smoothstep(1.2, 3.0, texels));
  }
  if (kind < ${COAST_MATERIAL}) {
    vec3 normal = normalize(cross(dFdx(place), dFdy(place)));
    normal *= sign(normal.z);
    float light = 0.45 + 0.75 * max(0.0, dot(normal, normalize(vec3(-0.6, -0.35, 0.9))));
    ground *= mix(1.0, light, smoothstep(0.0, 0.5, lens.x));
  }

  ivec2 cell = ivec2(floor(place.xy / ${CELL}.0));
  ivec3 own = areaOf(cell);
  vec2 inside = place.xy - vec2(cell) * ${CELL}.0;
  vec2 pixel = max(fwidth(place.xy), vec2(1e-5));
  vec4 distances = vec4(inside, ${CELL}.0 - inside) / pixel.xyxy;
  ivec3 others[4] = ivec3[4](
    areaOf(cell + ivec2(-1, 0)), areaOf(cell + ivec2(0, -1)),
    areaOf(cell + ivec2(1, 0)), areaOf(cell + ivec2(0, 1)));

  ivec3 marked = ivec3(chosen + 0.5);
  if (layers.y > 0.5 && own.y > 0) ground = mix(ground, tints[own.z], 0.22);
  if (marked.y > 0 && own.x == marked.y) ground = mix(ground, BLUE, 0.24);
  for (int i = 0; i < 4; i++) {
    ivec3 other = others[i];
    float distance = distances[i];
    if (layers.x > 0.5 && own.x != other.x) ground = mix(ground, vec3(1.0), 0.28 * line(distance, 1.0));
    if (layers.y > 0.5 && own.y != other.y && own.y > 0)
      ground = mix(ground, tints[own.z], 0.8 * line(distance, 3.0));
    bool isPointed = own.x != other.x && marked.x > 0 && (own.x == marked.x || other.x == marked.x);
    bool isShown = own.y != other.y && marked.z > 0 && (own.y == marked.z || other.y == marked.z);
    if (isPointed || isShown) ground = mix(ground, BLUE, line(distance, 3.0));
    if (own.x != other.x && marked.y > 0 && (own.x == marked.y || other.x == marked.y))
      ground = mix(ground, BLUE, line(distance, 2.5));
  }
  color = vec4(ground, 1.0);
}`;

const TINTS = ['ff9d4d', '5ad1ff', 'c98bff', '7be08a', 'ffe25a', 'ff7fa8'];
const colorOf = (hex: string) =>
  new Vector3(
    ...[0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255),
  );

/** The zone, the region and the tint of each square of the map. */
const areaTexture = () => {
  const data = new Uint8Array(COLUMNS * ROWS * 4);
  for (const { id, cells = [] } of ZONES)
    for (const cell of cells) data[4 * cell] = id;
  // The number of a region can be 0.
  for (const { id, cells } of REGIONS)
    for (const cell of cells) {
      data[4 * cell + 1] = id + 1;
      data[4 * cell + 2] = REGION_TINTS[id] ?? 0;
    }
  return ready(new DataTexture(data, COLUMNS, ROWS));
};

const ready = <T extends DataTexture>(texture: T) => {
  texture.needsUpdate = true;
  return texture;
};

const load = async (name: string | number) => {
  const response = await fetch(assetUrl(`${FOLDER}/${name}.bin`));
  if (!response.ok || !response.body) throw new Error(`No terrain ${name}`);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
};

/** The format is in "terrain" of tools/datamine/world-map.mts. */
const geometryOf = (data: ArrayBuffer) => {
  const [count] = new Int32Array(data, 0, 1);
  const start = 4;
  const details = start + 8 * count;
  const xs = new Uint16Array(data, start, count);
  const ys = new Uint16Array(data, start + 2 * count, count);
  const heights = new Int16Array(data, start + 4 * count, count);
  const bytes = new Uint8Array(data, details);
  const positions = new Float32Array(3 * count);
  const texels = new Float32Array(2 * count);
  for (let i = 0; i < count; i++) {
    positions.set([xs[i], ys[i], heights[i]], 3 * i);
    texels.set([bytes[i], bytes[count + i]], 2 * i);
  }
  const kinds = Float32Array.from(
    new Uint16Array(data, start + 6 * count, count),
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('detail', new BufferAttribute(texels, 2));
  geometry.setAttribute('material', new BufferAttribute(kinds, 1));
  return geometry;
};

const flatGeometry = () => {
  const geometry = new PlaneGeometry(...MAP_SIZE);
  geometry.translate(MAP_SIZE[0] / 2, MAP_SIZE[1] / 2, 0);
  const { count } = geometry.attributes.position;
  const kinds = new Float32Array(count).fill(FLAT_MATERIAL);
  geometry.setAttribute(
    'detail',
    new BufferAttribute(new Float32Array(2 * count), 2),
  );
  geometry.setAttribute('material', new BufferAttribute(kinds, 1));
  return geometry;
};

/** Draws the 3D model of the world on a canvas. It throws an error without WebGL. */
export async function createTerrainViewer(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setClearColor('#122434');
  const release = () => {
    renderer.dispose();
    renderer.forceContextLoss();
  };
  const files = await Promise.all([
    new TextureLoader().loadAsync(assetUrl('/pictures/world-map.webp')),
    ...['indexes', 'palettes', 'heights'].map(load),
  ]).catch((error) => {
    release();
    throw error;
  });
  const [image, indexes, palettes, heights] = files as [
    Awaited<ReturnType<TextureLoader['loadAsync']>>,
    ArrayBuffer,
    ArrayBuffer,
    ArrayBuffer,
  ];
  image.flipY = false;
  image.minFilter = LinearMipmapLinearFilter;
  image.magFilter = LinearFilter;
  image.anisotropy = 4;
  const levels = new Uint8Array(heights);
  const textures = [
    image,
    ready(
      new DataTexture(
        new Uint8Array(indexes),
        ATLAS_WIDTH,
        ATLAS_HEIGHT,
        RedFormat,
      ),
    ),
    ready(new DataTexture(new Uint8Array(palettes), COLORS, PALETTES)),
    areaTexture(),
  ];
  const loaded = ready(
    new DataTexture(
      new Uint8Array(CHUNK_COLUMNS * CHUNK_ROWS),
      CHUNK_COLUMNS,
      CHUNK_ROWS,
      RedFormat,
    ),
  );
  textures.push(loaded);
  const shared = {
    view: { value: new Vector3() },
    lens: { value: new Vector3() },
    frame: { value: new Vector2(1, 1) },
    layers: { value: new Vector2() },
    chosen: { value: new Vector3() },
    ratio: { value: 1 },
    tints: { value: TINTS.map(colorOf) },
    image: { value: textures[0] },
    indexes: { value: textures[1] },
    palettes: { value: textures[2] },
    areas: { value: textures[3] },
    loaded: { value: loaded },
  };
  const scene = new Scene();
  const camera = new Camera();
  const add = (geometry: BufferGeometry, origin: Vector2, unit: number) => {
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: DoubleSide,
      uniforms: {
        ...shared,
        origin: { value: origin },
        unit: { value: unit },
      },
    });
    const mesh = new Mesh(geometry, material);
    // The shader has its own camera, so three.js cannot find the meshes out of view.
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  add(flatGeometry(), new Vector2(), 1);

  const chunks = new Map<number, Mesh | null>();
  let isGone = false;
  let request = 0;
  const draw = () => {
    if (isGone || request) return;
    request = requestAnimationFrame(() => {
      request = 0;
      renderer.render(scene, camera);
    });
  };
  const loadChunk = async (chunk: number) => {
    chunks.set(chunk, null);
    try {
      const geometry = geometryOf(await load(chunk));
      if (isGone) return;
      const origin = new Vector2(
        (chunk % CHUNK_COLUMNS) * CHUNK,
        Math.floor(chunk / CHUNK_COLUMNS) * CHUNK,
      );
      chunks.set(chunk, add(geometry, origin, 1 / UNITS));
      (loaded.image.data as Uint8Array)[chunk] = 255;
      ready(loaded);
      draw();
    } catch {
      // The flat image stays, and the next movement tries again.
      chunks.delete(chunk);
    }
  };

  return {
    /** Shows a part of the map. The corners are the points of the map at the corners of the frame. */
    show(
      view: View,
      lens: Lens,
      [width, height]: Position,
      corners: Position[],
    ) {
      const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
      if (
        shared.frame.value.x !== width ||
        shared.frame.value.y !== height ||
        shared.ratio.value !== ratio
      ) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        shared.frame.value.set(width, height);
        shared.ratio.value = ratio;
      }
      shared.view.value.set(view.x, view.y, view.scale);
      shared.lens.value.set(lens.sin, lens.cos, lens.near);
      const range = (axis: 0 | 1, count: number) => {
        const values = corners.map((corner) => corner[axis] / CHUNK);
        return [
          Math.max(0, Math.floor(Math.min(...values))),
          Math.min(count - 1, Math.floor(Math.max(...values) + 0.1)),
        ];
      };
      const [left, right] = range(0, CHUNK_COLUMNS);
      const [top, bottom] = range(1, CHUNK_ROWS);
      for (const [chunk, mesh] of chunks) {
        const column = chunk % CHUNK_COLUMNS;
        const row = Math.floor(chunk / CHUNK_COLUMNS);
        if (mesh)
          mesh.visible =
            column >= left && column <= right && row >= top && row <= bottom;
      }
      for (let row = top; row <= bottom; row++)
        for (let column = left; column <= right; column++) {
          const chunk = row * CHUNK_COLUMNS + column;
          if (!chunks.has(chunk)) loadChunk(chunk);
        }
      draw();
    },
    setDrawing(drawing: TerrainDrawing) {
      const { hasZones, hasRegions } = drawing;
      shared.layers.value.set(Number(hasZones), Number(hasRegions));
      shared.chosen.value.set(
        drawing.pointedZone,
        drawing.selectedZone,
        drawing.shownRegion,
      );
      draw();
    },
    heightAt([x, y]: Position) {
      if (x < 0 || y < 0 || x >= MAP_SIZE[0] || y >= MAP_SIZE[1]) return 0;
      const column = Math.floor(x / HEIGHT_STEP);
      const row = Math.floor(y / HEIGHT_STEP);
      const at = row * (MAP_SIZE[0] / HEIGHT_STEP) + column;
      return levels[at] / HEIGHT_UNITS;
    },
    dispose() {
      isGone = true;
      cancelAnimationFrame(request);
      scene.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        node.material.dispose();
      });
      for (const texture of textures) texture.dispose();
      release();
    },
  };
}
export type TerrainViewer = Awaited<ReturnType<typeof createTerrainViewer>>;
