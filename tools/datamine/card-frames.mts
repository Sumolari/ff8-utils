// Draw the frames of the cards for large screens, and remove the small frames from the pictures of the disc.

/** The first card of each frame: monsters, bosses, Guardian Forces and characters. */
export const FRAME_GROUPS = [0, 55, 77, 99];
export const FRAME_SIZE = 496;

interface Input {
  /** The address of the image with all the cards. */
  source: string;
  groups: number[];
  count: number;
  columns: number;
  cell: number;
  size: number;
}

/**
 * It runs in the browser, so it cannot use anything from outside.
 * The coordinates are the 64 pixels of a card of the game, without the pixel at each edge.
 */
export async function drawCards({
  source,
  groups,
  count,
  columns,
  cell,
  size,
}: Input) {
  type Color = [red: number, green: number, blue: number];
  type Point = [x: number, y: number];
  type Draw = (context: CanvasRenderingContext2D) => void;
  type Metal = (light: number) => Color;

  const visible = cell - 2;
  // The frame is drawn at two times its size, for smooth edges.
  const width = 2 * size;
  const unit = width / visible;
  const pixels = width * width;

  const contextOf = (w: number, h: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d', {
      willReadFrequently: true,
    }) as CanvasRenderingContext2D;
  };

  // The colors of the metals, from the dark parts to the light ones.
  const metal = (stops: [at: number, color: Color][]): Metal => {
    return (light) => {
      const at = Math.max(0, Math.min(1, light));
      const next = Math.max(
        1,
        stops.findIndex(([stop]) => stop >= at),
      );
      const [start, from] = stops[next - 1];
      const [end, to] = stops[next];
      const part = (at - start) / (end - start);
      return from.map((value, i) => value + (to[i] - value) * part) as Color;
    };
  };
  const gold = metal([
    [0, [36, 18, 0]],
    [0.28, [110, 66, 0]],
    [0.52, [182, 127, 10]],
    [0.72, [233, 184, 42]],
    [0.88, [255, 228, 134]],
    [1, [255, 251, 226]],
  ]);
  const steel = metal([
    [0, [25, 26, 24]],
    [0.28, [76, 77, 71]],
    [0.52, [143, 140, 128]],
    [0.72, [198, 193, 174]],
    [0.88, [236, 231, 212]],
    [1, [255, 255, 255]],
  ]);
  const DARK: Color = [18, 11, 5];

  const maskOf = (draw: Draw) => {
    const context = contextOf(width, width);
    context.setTransform(unit, 0, 0, unit, -unit, -unit);
    context.fillStyle = '#fff';
    context.strokeStyle = '#fff';
    context.lineCap = 'round';
    context.lineJoin = 'round';
    draw(context);
    const { data } = context.getImageData(0, 0, width, width);
    return Uint8Array.from({ length: pixels }, (_, i) =>
      data[4 * i + 3] > 127 ? 1 : 0,
    );
  };

  /** The distance from each pixel of the mask to the nearest one out of it (Felzenszwalb and Huttenlocher). */
  const distances = (isIn: (index: number) => boolean) => {
    const FAR = 1e9;
    const result = Float64Array.from({ length: pixels }, (_, i) =>
      isIn(i) ? FAR : 0,
    );
    const line = new Float64Array(width);
    const nearest = new Int32Array(width);
    const limits = new Float64Array(width + 1);
    const pass = (start: number, step: number) => {
      for (let i = 0; i < width; i++) line[i] = result[start + i * step];
      let last = 0;
      nearest[0] = 0;
      limits[0] = -FAR;
      limits[1] = FAR;
      const crossing = (i: number) => {
        const other = nearest[last];
        return (
          (line[i] + i * i - line[other] - other * other) / (2 * (i - other))
        );
      };
      for (let i = 1; i < width; i++) {
        while (last > 0 && crossing(i) <= limits[last]) last--;
        const at = crossing(i);
        last++;
        nearest[last] = i;
        limits[last] = at;
        limits[last + 1] = FAR;
      }
      last = 0;
      for (let i = 0; i < width; i++) {
        while (limits[last + 1] < i) last++;
        result[start + i * step] =
          (i - nearest[last]) ** 2 + line[nearest[last]];
      }
    };
    for (let x = 0; x < width; x++) pass(x, width);
    for (let y = 0; y < width; y++) pass(y * width, 1);
    return result.map(Math.sqrt);
  };

  const paint = (
    target: CanvasRenderingContext2D,
    colorOf: (index: number) => [...Color, alpha: number] | null,
  ) => {
    const context = contextOf(width, width);
    const image = context.createImageData(width, width);
    for (let i = 0; i < pixels; i++) {
      const color = colorOf(i);
      if (color) image.data.set([...color.slice(0, 3), 255 * color[3]], 4 * i);
    }
    context.putImageData(image, 0, 0);
    target.drawImage(context.canvas, 0, 0);
  };

  const LINE = 0.5;
  const SHADOW = 0.9;
  /** A dark line and a soft shadow around the metal. */
  const paintShadow = (target: CanvasRenderingContext2D, mask: Uint8Array) => {
    const away = distances((i) => !mask[i]);
    paint(target, (i) => {
      const distance = away[i] / unit;
      if (distance < LINE) return [...DARK, 1];
      const strength = 1 - (distance - LINE) / SHADOW;
      return strength > 0 ? [...DARK, strength ** 2 / 2] : null;
    });
  };

  const ROUNDING = 0.4;
  /** The metal has round edges, and the light comes from the top left. */
  const paintMetal = (
    target: CanvasRenderingContext2D,
    mask: Uint8Array,
    colorOf: Metal,
  ) => {
    const radius = ROUNDING * unit;
    const height = distances((i) => mask[i] === 1).map((distance) =>
      Math.sqrt(radius ** 2 - (radius - Math.min(distance, radius)) ** 2),
    );
    const at = (x: number, y: number) =>
      height[
        Math.max(0, Math.min(width - 1, y)) * width +
          Math.max(0, Math.min(width - 1, x))
      ];
    const smooth = Float64Array.from({ length: pixels }, (_, i) => {
      if (!mask[i]) return 0;
      const [x, y] = [i % width, Math.floor(i / width)];
      let sum = 0;
      for (let down = -3; down <= 3; down++)
        for (let right = -3; right <= 3; right += 3)
          sum += at(x + right, y + down);
      return sum / 21;
    });
    const smoothAt = (x: number, y: number) =>
      smooth[
        Math.max(0, Math.min(width - 1, y)) * width +
          Math.max(0, Math.min(width - 1, x))
      ];
    paint(target, (i) => {
      if (!mask[i]) return null;
      const [x, y] = [i % width, Math.floor(i / width)];
      const right = (smoothAt(x + 2, y) - smoothAt(x - 2, y)) / 4;
      const down = (smoothAt(x, y + 2) - smoothAt(x, y - 2)) / 4;
      const facing =
        (0.5 * right + 0.68 * down + 0.54) / Math.hypot(right, down, 1);
      const sheen = 0.05 * Math.sin(((x + y) / width) * 7.5);
      const shine = Math.max(0, facing - 0.86) * 1.2;
      return [...colorOf(0.118 + 0.8 * facing + sheen + shine), 1];
    });
  };

  const ring: (outside: number, inside: number) => Draw =
    (outside, inside) => (context) => {
      context.beginPath();
      for (const at of [outside, inside])
        context.rect(at, at, cell - 2 * at, cell - 2 * at);
      context.fill('evenodd');
    };
  const dot = (context: CanvasRenderingContext2D, [x, y]: Point, r: number) => {
    context.beginPath();
    context.arc(x, y, r, 0, 2 * Math.PI);
    context.fill();
  };
  const shape = (context: CanvasRenderingContext2D, points: Point[]) => {
    context.beginPath();
    for (const [x, y] of points) context.lineTo(x, y);
    context.closePath();
    context.fill();
  };
  /** The same drawing in the four corners. */
  const inCorners: (draw: Draw) => Draw = (draw) => (context) => {
    for (const right of [false, true])
      for (const bottom of [false, true]) {
        context.save();
        context.translate(right ? cell : 0, bottom ? cell : 0);
        context.scale(right ? -1 : 1, bottom ? -1 : 1);
        draw(context);
        context.restore();
      }
  };

  const CURL: Point[] = [
    [3.6, 16],
    [4.1, 12],
    [6.2, 9.3],
    [9.3, 9],
    [11, 11],
    [10, 13.2],
    [7.9, 12.6],
    [8.1, 11.1],
  ];
  const CURL_STEPS = 60;
  /** A smooth line through the points, which is thicker in the middle. */
  const curl: Draw = (context) => {
    const points = [CURL[0], ...CURL, CURL.at(-1) as Point];
    const parts = CURL.length - 1;
    for (let part = 0; part < parts; part++)
      for (let step = 0; step <= CURL_STEPS; step++) {
        const t = step / CURL_STEPS;
        const [a, b, c, d] = points.slice(part, part + 4);
        const at = (axis: 0 | 1) =>
          0.5 *
          (2 * b[axis] +
            (c[axis] - a[axis]) * t +
            (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t ** 2 +
            (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3);
        const thickness = 0.6 + 0.5 * Math.sin((Math.PI * (part + t)) / parts);
        dot(context, [at(0), at(1)], thickness / 2);
      }
    dot(context, [8.3, 11.2], 0.55);
  };

  const MIDDLE = cell / 2;
  /** The thin lines and the corners of each frame. */
  const DETAILS: Draw[][] = [
    [ring(3.4, 3.7)],
    [
      ring(3.4, 3.9),
      inCorners((context) => {
        dot(context, [2.7, 2.7], 1);
      }),
    ],
    [
      inCorners((context) => {
        context.lineWidth = 0.6;
        context.beginPath();
        context.moveTo(3.6, MIDDLE);
        context.lineTo(3.6, 9);
        context.quadraticCurveTo(8, 8, 9, 3.6);
        context.lineTo(MIDDLE, 3.6);
        context.stroke();
        shape(context, [
          [4.6, 2.7],
          [6.5, 4.6],
          [4.6, 6.5],
          [2.7, 4.6],
        ]);
      }),
    ],
    [
      inCorners((context) => {
        context.lineWidth = 0.55;
        context.beginPath();
        context.moveTo(3.6, MIDDLE);
        context.lineTo(3.6, 16);
        context.moveTo(16, 3.6);
        context.lineTo(MIDDLE, 3.6);
        context.stroke();
        curl(context);
        context.save();
        context.transform(0, 1, 1, 0, 0, 0);
        curl(context);
        context.restore();
        shape(context, [
          [5.2, 2.6],
          [6.6, 5],
          [5.2, 7.2],
          [3.8, 5],
        ]);
      }),
    ],
  ];

  const drawFrame = (group: number) => {
    const target = contextOf(width, width);
    target.fillStyle = `rgb(${DARK})`;
    const edge = 1.3 * unit;
    target.rect(0, 0, width, width);
    target.rect(edge, edge, width - 2 * edge, width - 2 * edge);
    target.fill('evenodd');
    const mask = maskOf((context) => {
      ring(1.5, 2.2)(context);
      for (const draw of DETAILS[group]) draw(context);
    });
    paintShadow(target, mask);
    paintMetal(target, mask, group ? gold : steel);
    return target.canvas;
  };

  const frames = contextOf(size * groups.length, size);
  frames.imageSmoothingQuality = 'high';
  for (const group of groups.keys())
    frames.drawImage(drawFrame(group), group * size, 0, size, size);

  const image = new Image();
  image.src = source;
  await image.decode();
  const cards = contextOf(image.width, image.height);
  cards.drawImage(image, 0, 0);
  const area = (card: number) =>
    [
      (card % columns) * cell,
      Math.floor(card / columns) * cell,
      cell,
      cell,
    ] as const;

  const LAST = cell - 1;
  const BORDER = 4;
  const CORNER = 18;
  /** Almost all the cards of a group have the same color in the pixels of the frame. */
  const SAME_COLOR = 60;
  const VISIBLE = 100;
  const frameOf = (own: number[], group: number) => {
    const pictures = own.map((card) => cards.getImageData(...area(card)).data);
    return Array.from({ length: cell ** 2 }, (_, i) => {
      const [x, y] = [i % cell, Math.floor(i / cell)];
      const fromSide = Math.min(x, LAST - x);
      const fromTop = Math.min(y, LAST - y);
      if (Math.min(fromSide, fromTop) < BORDER) return true;
      // Only the frames of the Guardian Forces and of the characters have large corners.
      const isCorner = group > 1 && fromSide < CORNER && fromTop < CORNER;
      const isClasp = group === 3 && x >= 58 && y > 26 && y < 38;
      if (!isCorner && !isClasp) return false;
      const channels = [0, 1, 2, 3].map((channel) =>
        pictures.map((data) => data[4 * i + channel]).sort((a, b) => a - b),
      );
      const spread = channels.map(
        (values) =>
          values[Math.floor(values.length * 0.8)] -
          values[Math.floor(values.length * 0.2)],
      );
      const alpha = channels[3][Math.floor(own.length / 2)];
      return alpha > VISIBLE && Math.max(...spread) < SAME_COLOR;
    });
  };

  /** The nearest pixels of the picture replace the ones of the frame. */
  const removeFrame = (card: number, frame: boolean[]) => {
    const picture = cards.getImageData(...area(card));
    const { data } = picture;
    const missing = new Set(
      frame.flatMap((isFrame, i) => (isFrame ? [i] : [])),
    );
    while (missing.size) {
      const found: [number, number[]][] = [];
      for (const i of missing) {
        const [x, y] = [i % cell, Math.floor(i / cell)];
        const near = [-1, 0, 1]
          .flatMap((down) => [-1, 0, 1].map((right) => [x + right, y + down]))
          .filter(
            ([left, top]) => left >= 0 && top >= 0 && left < cell && top < cell,
          )
          .map(([left, top]) => top * cell + left)
          .filter((other) => !missing.has(other));
        if (near.length < 2) continue;
        const alphas = near.map((other) => data[4 * other + 3]);
        const total = alphas.reduce((a, b) => a + b, 0);
        const average = (channel: number) =>
          total
            ? near.reduce(
                (sum, other, k) => sum + data[4 * other + channel] * alphas[k],
                0,
              ) / total
            : 0;
        const isOpaque = total / near.length > 127;
        found.push([i, [...[0, 1, 2].map(average), isOpaque ? 255 : 0]]);
      }
      for (const [i, color] of found) {
        data.set(color, 4 * i);
        missing.delete(i);
      }
    }
    return picture;
  };

  const clean = groups.flatMap((first, group) => {
    const end = groups[group + 1] ?? count;
    const own = Array.from({ length: end - first }, (_, i) => first + i);
    const frame = frameOf(own, group);
    return own.map((card) => [card, removeFrame(card, frame)] as const);
  });
  for (const [card, picture] of clean) {
    const [x, y] = area(card);
    cards.putImageData(picture, x, y);
  }

  const small = contextOf(frames.canvas.width / 2, size / 2);
  small.imageSmoothingQuality = 'high';
  small.drawImage(frames.canvas, 0, 0, small.canvas.width, size / 2);
  const imagesOf = ({ canvas }: CanvasRenderingContext2D, quality: number) => ({
    webp: canvas.toDataURL('image/webp', quality),
    png: canvas.toDataURL('image/png'),
  });
  return {
    cards: imagesOf(cards, 0.9),
    frames: imagesOf(frames, 0.92),
    smallFrames: imagesOf(small, 0.92),
  };
}
