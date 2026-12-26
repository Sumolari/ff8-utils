import { assetUrl } from '@/logic/asset-url';

/** The address of the 3D model of a person of the fields. */
export const characterModelUrl = (model: string) =>
  assetUrl(`/models/characters/${model}.glb`);
