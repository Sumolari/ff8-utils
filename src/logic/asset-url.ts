/** The hash of the content of each folder, for example "/pictures/", or of a file that is in no folder. */
export type AssetHashes = Record<string, string>;

/** The build gives a value to this name (integrations/hashed-assets.ts). */
declare const __ASSET_HASHES__: AssetHashes;

export const hashedPath = (path: string, hashes: AssetHashes) => {
  const hash = hashes[path] ?? hashes[path.slice(0, path.lastIndexOf('/') + 1)];
  return hash ? path.replace(/(?=\.[^.]+$)/, `.${hash}`) : path;
};

/** The address of a file of the folder public/. */
export const assetUrl = (path: string) => hashedPath(path, __ASSET_HASHES__);
