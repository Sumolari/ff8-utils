import type { ReadonlySignal } from '@preact/signals';
import type { CSSProperties } from 'preact';
import type { Position } from '@/logic/draw-points';
import { avifSources, imageSources } from '@/logic/image-sources';

interface Props {
  /** The name in public/pictures. */
  name: string;
  size: Position;
  /** The width of the image on the screen, with which the browser selects a version. */
  sizes: string | ReadonlySignal<string>;
  alt: string;
  loading?: 'lazy';
  class?: string;
  style?: CSSProperties;
}

/** An image of public/pictures. The browser selects its format and its version. */
export function VersionedImage({
  name,
  size,
  sizes,
  alt,
  loading,
  class: className,
  style,
}: Props) {
  const avif = avifSources(name, size);
  const image = (
    <img
      // The browser reads these two before it starts to load the image.
      loading={loading}
      sizes={sizes}
      {...imageSources(name, size)}
      width={size[0]}
      height={size[1]}
      alt={alt}
      draggable={false}
      decoding="async"
      class={className}
      style={style}
    />
  );
  if (!avif) return image;
  return (
    <picture>
      <source type="image/avif" sizes={sizes} srcset={avif} />
      {image}
    </picture>
  );
}
