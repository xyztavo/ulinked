// copied from scripts/recomp/web/qr.mjs of the game repository by scripts/isaac/sync.mjs (sha256:6f7c5ee30eae133d).
// Edit it there and run `npm run isaac:sync`; this copy is overwritten.
// qr.mjs -- small dependency-free QR Code encoder for the phone-pad invite.
//
// Byte mode, error correction level M, versions 1..10 (up to 213 UTF-8 bytes,
// well past a pad URL). The module matrix follows ISO/IEC 18004: Reed-Solomon
// over GF(256), block interleaving, all eight masks scored by the standard
// penalty rules, BCH format/version information. Render with renderQrSvg().

const ECC_M_FORMAT_BITS = 0b00;

// version -> [totalCodewords, eccPerBlock, [[blockCount, dataCodewordsPerBlock], ...]]
// (ECC level M; total codewords and the block layout are from the standard tables).
const VERSIONS = [
  null,
  [26, 10, [[1, 16]]],
  [44, 16, [[1, 28]]],
  [70, 26, [[1, 44]]],
  [100, 18, [[2, 32]]],
  [134, 24, [[2, 43]]],
  [172, 16, [[4, 27]]],
  [196, 18, [[4, 31]]],
  [242, 22, [[2, 38], [2, 39]]],
  [292, 22, [[3, 36], [2, 37]]],
  [346, 26, [[4, 43], [1, 44]]],
];
const MAX_VERSION = 10;
const ALIGN = [
  null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
];
const REMAINDER_BITS = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0];

// ---- GF(256) and Reed-Solomon (primitive polynomial 0x11D) -------------------------

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, eccLen) {
  const gen = rsGeneratorPoly(eccLen);
  const rem = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[eccLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < eccLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

// ---- data encoding ------------------------------------------------------------------

function versionDataCodewords(version) {
  const [, , groups] = VERSIONS[version];
  return groups.reduce((sum, [count, len]) => sum + count * len, 0);
}

export function qrByteCapacity(version) {
  const countBits = version <= 9 ? 8 : 16;
  return Math.floor((versionDataCodewords(version) * 8 - 4 - countBits) / 8);
}

export function pickQrVersion(byteLength) {
  for (let v = 1; v <= MAX_VERSION; v++) if (byteLength <= qrByteCapacity(v)) return v;
  throw new Error(`QR text too long (${byteLength} bytes; max ${qrByteCapacity(MAX_VERSION)})`);
}

function utf8Bytes(text) {
  if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(String(text)));
  return Array.from(Buffer.from(String(text), 'utf8'));
}

function buildCodewords(bytes, version) {  const [total, eccPerBlock, groups] = VERSIONS[version];
  const dataCap = versionDataCodewords(version);
  const bits = [];
  const push = (value, len) => { for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  push(0b0100, 4);
  push(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  const capacityBits = dataCap * 8;
  for (let i = 0; i < 4 && bits.length < capacityBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    data.push(b);
  }
  for (let pad = 0xec; data.length < dataCap; pad ^= 0xec ^ 0x11) data.push(pad);

  const dataBlocks = [], eccBlocks = [];
  let off = 0;
  for (const [count, len] of groups) {
    for (let i = 0; i < count; i++) {
      const block = data.slice(off, off + len);
      off += len;
      dataBlocks.push(block);
      eccBlocks.push(Array.from(rsRemainder(block, eccPerBlock)));
    }
  }
  const out = [];
  const maxData = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxData; i++) for (const block of dataBlocks) if (i < block.length) out.push(block[i]);
  for (let i = 0; i < eccPerBlock; i++) for (const block of eccBlocks) out.push(block[i]);
  if (out.length !== total) throw new Error(`QR codeword layout mismatch: ${out.length} != ${total}`);
  return out;
}

// ---- matrix -------------------------------------------------------------------------

function bchFormatBits(data) {
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
  return ((data << 10) | rem) ^ 0x5412;
}

function bchVersionBits(version) {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) if ((rem >>> i) & 1) rem ^= 0x1f25 << (i - 12);
  return (version << 12) | rem;
}

function maskBit(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function makeGrid(size) {
  return Array.from({ length: size }, () => new Uint8Array(size));
}

// Draws the function patterns into `base` (dark=1) and marks them in `func`.
function drawFunctionPatterns(base, func, version) {
  const size = base.length;
  const set = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    base[r][c] = dark ? 1 : 0;
    func[r][c] = 1;
  };
  const finder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr, c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(r, c, dark);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);

  // Timing patterns.
  for (let i = 0; i < size; i++) {
    const dark = i % 2 === 0;
    if (!func[6][i]) set(6, i, dark);
    if (!func[i][6]) set(i, 6, dark);
  }

  // Alignment patterns.
  const centers = ALIGN[version];
  for (const r of centers) {
    for (const c of centers) {
      const nearFinder = (r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8);
      if (nearFinder) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          set(r + dr, c + dc, dark);
        }
      }
    }
  }

  // Reserve format information areas (real bits written per mask).
  for (let i = 0; i <= 8; i++) {
    if (!func[8][i]) set(8, i, false);
    if (!func[i][8]) set(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    if (!func[8][size - 1 - i]) set(8, size - 1 - i, false);
    if (!func[size - 1 - i][8]) set(size - 1 - i, 8, false);
  }
  // Dark module.
  set(size - 8, 8, true);

  // Version information (versions 7 and up).
  if (version >= 7) {
    const bits = bchVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3), b = Math.floor(i / 3);
      set(b, a, bit);
      set(a, b, bit);
    }
  }
}

function drawFormatBits(base, func, mask) {
  const size = base.length;
  const bits = bchFormatBits((ECC_M_FORMAT_BITS << 3) | mask);
  const bit = (i) => ((bits >>> i) & 1) === 1;
  // Format information, both copies (ISO/IEC 18004 figure 25): bits 0-5 along
  // row 8 columns 0-5, bit 6 at (8,7), bit 7 at (8,8), bit 8 at (7,8), bits
  // 9-14 up column 8 from row 5 to row 0; the second copy runs down column 8
  // (bits 0-7) and along row 8 to the right of the top-right finder (bits 8-14).
  for (let i = 0; i <= 5; i++) base[8][i] = bit(i) ? 1 : 0;
  base[8][7] = bit(6) ? 1 : 0;
  base[8][8] = bit(7) ? 1 : 0;
  base[7][8] = bit(8) ? 1 : 0;
  for (let i = 9; i < 15; i++) base[14 - i][8] = bit(i) ? 1 : 0;
  for (let i = 0; i < 8; i++) base[size - 1 - i][8] = bit(i) ? 1 : 0;
  for (let i = 8; i < 15; i++) base[8][size - 15 + i] = bit(i) ? 1 : 0;
  // The dark module is always dark.
  base[size - 8][8] = 1;
}

function placeData(base, func, codewords, version, mask) {
  const size = base.length;
  const totalBits = VERSIONS[version][0] * 8 + REMAINDER_BITS[version];
  let bitIndex = 0;
  const dataBit = (i) => {
    if (i >= totalBits) return 0;
    const byte = codewords[i >> 3];
    return (byte >>> (7 - (i & 7))) & 1;
  };
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (func[r][c]) continue;
        let dark = dataBit(bitIndex++);
        if (maskBit(mask, r, c)) dark ^= 1;
        base[r][c] = dark;
      }
    }
    upward = !upward;
  }
}

function penaltyScore(m, size) {
  let score = 0;
  // Rule 1: runs of 5+ same-colour modules in rows or columns.
  for (let r = 0; r < size; r++) {
    let runColor = m[r][0], runLen = 1;
    for (let c = 1; c <= size; c++) {
      const cur = c < size ? m[r][c] : -1;
      if (cur === runColor) runLen++;
      else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = cur; runLen = 1;
      }
    }
  }
  for (let c = 0; c < size; c++) {
    let runColor = m[0][c], runLen = 1;
    for (let r = 1; r <= size; r++) {
      const cur = r < size ? m[r][c] : -1;
      if (cur === runColor) runLen++;
      else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = cur; runLen = 1;
      }
    }
  }
  // Rule 2: 2x2 blocks of one colour.
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = m[r][c];
      if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
    }
  }
  // Rule 3: 1:1:3:1:1 finder-like patterns with four light modules on either side.
  const pattern = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const rpattern = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  const matches = (get, start) => {
    for (let k = 0; k < 11; k++) if (get(start + k) !== pattern[k]) return false;
    return true;
  };
  const matchesR = (get, start) => {
    for (let k = 0; k < 11; k++) if (get(start + k) !== rpattern[k]) return false;
    return true;
  };
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - 11; c++) {
      const get = (i) => m[r][i];
      if (matches(get, c) || matchesR(get, c)) score += 40;
    }
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r <= size - 11; r++) {
      const get = (i) => m[i][c];
      if (matches(get, r) || matchesR(get, r)) score += 40;
    }
  }
  // Rule 4: deviation of the dark-module proportion from 50%.
  let dark = 0;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += m[r][c];
  const total = size * size;
  const k = Math.floor(Math.abs(dark * 20 - total * 10) / total);
  score += k * 10;
  return score;
}

// Return { version, size, modules, mask } where modules[row][col] === 1 is dark.
// The final codeword sequence for `text` (data blocks interleaved with their
// Reed-Solomon blocks). Exposed for the tests' known-answer vectors.
export function qrCodewords(text) {
  const bytes = utf8Bytes(text);
  const version = pickQrVersion(bytes.length);
  return buildCodewords(bytes, version);
}

export function qrMatrix(text) {
  const bytes = utf8Bytes(text);
  const version = pickQrVersion(bytes.length);
  const size = 17 + version * 4;
  const codewords = buildCodewords(bytes, version);
  const base = makeGrid(size);
  const func = makeGrid(size);
  drawFunctionPatterns(base, func, version);

  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const m = base.map((row) => Uint8Array.from(row));
    placeData(m, func, codewords, version, mask);
    drawFormatBits(m, func, mask);
    const score = penaltyScore(m, size);
    if (!best || score < best.score) best = { score, mask, modules: m };
  }
  return { version, size, mask: best.mask, modules: best.modules, text: String(text) };
}

// Render the QR as a crisp inline SVG element string. Each row's dark runs are
// merged into one path command, so the markup stays small.
export function renderQrSvg(text, { margin = 4, dark = '#1b120c', light = '#f4e7c8', title = 'QR code', moduleSize = 1 } = {}) {
  const { size, modules } = qrMatrix(text);
  const dim = (size + margin * 2) * moduleSize;
  let d = '';
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      if (!modules[r][c]) { c++; continue; }
      const start = c;
      while (c < size && modules[r][c]) c++;
      d += `M${(start + margin) * moduleSize} ${(r + margin) * moduleSize}h${(c - start) * moduleSize}v${moduleSize}h-${(c - start) * moduleSize}z`;
    }
  }
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges" role="img" aria-label="${esc(title)}">`
    + `<title>${esc(title)}</title>`
    + `<rect width="${dim}" height="${dim}" fill="${esc(light)}"/>`
    + `<path d="${d}" fill="${esc(dark)}"/>`
    + '</svg>';
}

export default { qrMatrix, renderQrSvg, pickQrVersion, qrByteCapacity };
