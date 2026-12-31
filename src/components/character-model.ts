import { assetUrl } from '@/logic/asset-url';
import { modelPath } from '@/logic/edition';

/** The address of the 3D model of a person of the fields. */
export const characterModelUrl = (model: string) =>
  assetUrl(modelPath(`characters/${model}`));
