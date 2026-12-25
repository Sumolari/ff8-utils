import { assetUrl } from '@/logic/asset-url';

interface PortraitProps {
  name: string;
  /** Without it, the image is only decoration: the name is next to it. */
  label?: string;
  class?: string;
}

/** The portraits of the disc have 32 × 48 pixels. */
export function Portrait({ name, label = '', class: look }: PortraitProps) {
  return (
    <img
      src={assetUrl(`/portraits/${name}.png`)}
      width={32}
      height={48}
      alt={label}
      title={label || undefined}
      class={look}
    />
  );
}
