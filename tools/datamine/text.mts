// Decode the texts of the European PlayStation versions, which have one set of letters.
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

export function decode(
  data: Uint8Array,
  offset = 0,
  names: string[] = [],
): string {
  let out = '';
  for (let i = offset; i < data.length && data[i]; i++) {
    const code = data[i];
    if (code === NEW_LINE) {
      out += '\n';
    } else if (code > NEW_LINE && code < FIRST_GLYPH) {
      i++;
      out += code === NAME_CODE ? (names[data[i] - FIRST_NAME] ?? '') : '';
    } else {
      out +=
        PAIRS[code - FIRST_PAIR] ??
        GLYPHS[code - FIRST_GLYPH] ??
        EXTRA[code] ??
        UNKNOWN;
    }
  }
  return out;
}
