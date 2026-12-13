/** At most 3 decimals (a micrometre), without trailing zeros or `-0`. */
export function formatNumber(value: number): string {
  const text = value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  return text === "-0" ? "0" : text;
}

/**
 * The most bytes a comment line takes: GRBL reads at most 80 a line (#718),
 * and a line number or a space may come before the comment.
 */
export const MAX_COMMENT_LINE = 72;
/** The text a comment line holds inside its `( )` or `; ` wrapper. */
export const COMMENT_WIDTH = MAX_COMMENT_LINE - 2;

const encoder = new TextEncoder();

/** How many bytes `text` takes in UTF-8, as a controller reads it. */
export function byteLength(text: string): number {
  return encoder.encode(text).length;
}

/**
 * `text` split at spaces into pieces of at most `width` bytes, a longer
 * word cut between characters.
 */
export function wrapText(text: string, width: number): string[] {
  const pieces: string[] = [];
  let current = "";
  for (const word of text.split(" ").filter(Boolean)) {
    if (current && byteLength(`${current} ${word}`) <= width) {
      current += ` ${word}`;
      continue;
    }
    if (current) pieces.push(current);
    current = "";
    for (const char of word) {
      if (current && byteLength(current + char) > width) {
        pieces.push(current);
        current = "";
      }
      current += char;
    }
  }
  return current || pieces.length === 0 ? [...pieces, current] : pieces;
}
