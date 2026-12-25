export type AssetHashes = Record<string, string>;

/** The build gives a value to this name (integrations/hashed-assets.ts). */
declare const __ASSET_HASHES__: AssetHashes;

export const hashedPath = (path: string, hashes: AssetHashes) => {
  const hash = hashes[path];
  return hash ? path.replace(/(?=\.[^.]+$)/, `.${hash}`) : path;
};

/** The address of a file of the folder public/. */
export const assetUrl = (path: string) => hashedPath(path, __ASSET_HASHES__);
