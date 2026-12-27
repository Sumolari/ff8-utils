// Decode the texts of the European and American PlayStation versions, which have one set of letters.
const GLYPHS = [
  ..." 0123456789%/:!?…+-=*&「」()·.,~”“‘#$'_ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
  ...'ÀÁÂÄÇÈÉÊËÌÍÎÏÑÒÓÔÖÙÚÛÜŒßàáâäçèéêëìíîïñòóôöùúûüœ',
];
const FIRST_GLYPH = 0x20;
const PAIRS =
  'in|e |ne|to|re|HP|l |ll|GF|nt|il|o |ef|on| w| r|wi|fi|EC|s |ar|FE| S|ag'.split(
    '|',
  );
const FIRST_PAIR = 0xe8;
const EXTRA: Record<number, string> = {
  169: '„',
  170: '“',
  174: '【',
  175: '】',
  181: ';',
  184: '×',
  186: '’',
  187: '↓',
  188: '°',
  189: '¡',
  190: '¿',
  191: '—',
  192: '«',
  193: '»',
  197: '↑',
};
const NEW_LINE = 2;
const NAME_CODE = 0x0e;
const FIRST_NAME = 0x20;
const UNKNOWN = '\ufffd';

export type Decode = (
  data: Uint8Array,
  offset?: number,
  names?: string[],
) => string;

/** A letter of a text and its number of bytes. */
interface Letter {
  text: string | undefined;
  size: number;
}

/** Read a text until its end. The function returns no letter if the byte is a control code. */
export function readText(
  data: Uint8Array,
  offset = 0,
  names: string[] = [],
  letterOf: (code: number, next: number) => Letter | undefined,
): string {
  let out = '';
  for (let i = offset; i < data.length && data[i]; i++) {
    const code = data[i];
    const letter = letterOf(code, data[i + 1]);
    if (letter) {
      out += letter.text ?? UNKNOWN;
      i += letter.size - 1;
    } else if (code === NEW_LINE) {
      out += '\n';
    } else if (code > NEW_LINE) {
      i++;
      out += code === NAME_CODE ? (names[data[i] - FIRST_NAME] ?? '') : '';
    }
  }
  return out;
}

export const decode: Decode = (data, offset, names) =>
  readText(data, offset, names, (code) =>
    code < FIRST_GLYPH
      ? undefined
      : {
          text:
            PAIRS[code - FIRST_PAIR] ??
            GLYPHS[code - FIRST_GLYPH] ??
            EXTRA[code],
          size: 1,
        },
  );
