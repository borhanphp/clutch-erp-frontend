/**
 * Code 128 encoding for printed barcodes. Every handheld scanner reads Code 128, it carries
 * letters and digits (SKUs, job numbers) and packs digit runs two to a symbol (EAN numbers,
 * IMEIs), so one symbology covers product labels, device tags and receipts.
 */

/** Bar/space widths of each symbol value, in modules. Index 106 is the stop pattern. */
const PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

const START_B = 104;
const START_C = 105;
const SWITCH_TO_C = 99;
const SWITCH_TO_B = 100;
const STOP = 106;

/** Quiet zone either side of the bars, in modules: scanners need the white margin. */
export const QUIET_ZONE = 10;

/** Length of the run of digits starting at `from`. */
function digitRun(text: string, from: number): number {
  let end = from;
  while (end < text.length && text.charCodeAt(end) >= 48 && text.charCodeAt(end) <= 57) end++;
  return end - from;
}

/** Whether Code C (two digits per symbol) pays off for the digit run starting here. */
function worthCodeC(text: string, from: number, atStart: boolean): boolean {
  const run = digitRun(text, from);
  const reachesEnd = from + run === text.length;
  // Switching costs a symbol each way, so short runs in the middle stay in Code B.
  return run >= (atStart || reachesEnd ? 4 : 6) || (atStart && reachesEnd && run >= 2 && run % 2 === 0);
}

/**
 * The symbol values for `text`, check symbol and stop included.
 * Accepts printable ASCII (space to ~); anything else is dropped.
 */
export function code128Values(text: string): number[] {
  const clean = Array.from(text).filter((char) => char.charCodeAt(0) >= 32 && char.charCodeAt(0) <= 126).join("");
  const values: number[] = [];
  let set: "B" | "C" = worthCodeC(clean, 0, true) && digitRun(clean, 0) % 2 === 0 ? "C" : "B";
  values.push(set === "C" ? START_C : START_B);

  let index = 0;
  while (index < clean.length) {
    if (set === "B") {
      const run = digitRun(clean, index);
      // An odd run starts with one digit in Code B, then the rest go in pairs.
      if (run >= 2 && run % 2 === 0 && worthCodeC(clean, index, false)) {
        values.push(SWITCH_TO_C);
        set = "C";
        continue;
      }
      values.push(clean.charCodeAt(index) - 32);
      index++;
    } else if (digitRun(clean, index) >= 2) {
      values.push(Number(clean.slice(index, index + 2)));
      index += 2;
    } else {
      values.push(SWITCH_TO_B);
      set = "B";
    }
  }

  const checksum = values.reduce((sum, value, position) => sum + value * Math.max(1, position), 0) % 103;
  values.push(checksum, STOP);
  return values;
}

/**
 * The barcode as alternating bar and space widths in modules, bars first, without quiet zones.
 */
export function code128Widths(text: string): number[] {
  return code128Values(text).flatMap((value) => Array.from(PATTERNS[value]).map(Number));
}
