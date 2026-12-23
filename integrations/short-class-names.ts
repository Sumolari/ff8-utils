import { createHash } from 'node:crypto';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const keyOf = new Map<string, string>();

/**
 * Short names for the classes of the CSS modules, such as `_k3J9a`. The default names, such as
 * `_commandLabel_119p2_5`, repeat in each row of the recipe table and make the HTML about 20 %
 * larger. The name is a hash of the file and the class, so it is the same in each build.
 */
export function shortClassName(name: string, filename: string) {
  const file = relative(projectRoot, filename.split('?')[0]);
  const key = `${file}:${name}`;
  const short = `_${createHash('sha256').update(key).digest('base64url').slice(0, 5)}`;
  const other = keyOf.get(short);
  if (other !== undefined && other !== key)
    throw new Error(
      `The CSS classes ${other} and ${key} have the same short name ${short}.`,
    );
  keyOf.set(short, key);
  return short;
}
