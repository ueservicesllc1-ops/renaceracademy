/**
 * Zero-dependency standards-compliant QR Code (ISO/IEC 18004, Version 4-L, Byte mode, up to 78 UTF-8 bytes)
 * SVG generator for canonical HTTPS credential verification URLs.
 * Never transmits verification URLs to third-party QR image servers and never encodes student PII.
 */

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

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount: number): number[] {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsComputeRemainder(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Array<number>(ecCount).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.shift();
    rem.push(0);
    if (factor !== 0) {
      for (let i = 0; i < ecCount; i++) {
        rem[i] ^= gfMul(gen[i + 1], factor);
      }
    }
  }
  return rem;
}

// Version 4-L parameters: size 33x33, 80 data codewords, 20 EC codewords (1 block), alignment at 26
const SIZE = 33;
const DATA_CODEWORDS = 80;
const EC_CODEWORDS = 20;

function encodeVersion4LCodewords(text: string): number[] {
  const utf8 = Array.from(new TextEncoder().encode(text)).slice(0, 78);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(utf8.length, 8);
  for (const b of utf8) pushBits(b, 8);

  const maxBits = DATA_CODEWORDS * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }

  let padToggle = 0;
  while (codewords.length < DATA_CODEWORDS) {
    codewords.push(padToggle % 2 === 0 ? 0xec : 0x11);
    padToggle++;
  }

  const ec = rsComputeRemainder(codewords, EC_CODEWORDS);
  return [...codewords, ...ec];
}

export function generateQrMatrix(url: string): boolean[][] {
  const codewords = encodeVersion4LCodewords(url);
  const modules: Array<Array<boolean | null>> = Array.from({ length: SIZE }, () =>
    Array<boolean | null>(SIZE).fill(null)
  );
  const reserved: boolean[][] = Array.from({ length: SIZE }, () =>
    Array<boolean>(SIZE).fill(false)
  );

  const setFixed = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
      modules[r][c] = val;
      reserved[r][c] = true;
    }
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFixed(r0 + r, c0 + c, inOuter && (onBorder || inCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, SIZE - 7);
  drawFinder(SIZE - 7, 0);

  // Alignment pattern at (26, 26) for Version 4
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dark = Math.max(Math.abs(r), Math.abs(c)) !== 1;
      setFixed(26 + r, 26 + c, dark);
    }
  }

  // Timing patterns
  for (let i = 8; i < SIZE - 8; i++) {
    if (!reserved[6][i]) setFixed(6, i, i % 2 === 0);
    if (!reserved[i][6]) setFixed(i, 6, i % 2 === 0);
  }

  // Dark module
  setFixed(SIZE - 8, 8, true);

  // Reserve format info bits (will populate for ECC L, mask 0 => 0x77c4)
  const formatBits = 0x77c4; // ECC-L (01), Mask 0 (000) BCH(15,5) + XOR 0x5412
  for (let i = 0; i < 15; i++) {
    const bit = Boolean((formatBits >> i) & 1);
    // Vertical + horizontal copies
    if (i < 6) setFixed(i, 8, bit);
    else if (i < 8) setFixed(i + 1, 8, bit);
    else setFixed(SIZE - 15 + i, 8, bit);

    if (i < 8) setFixed(8, SIZE - 1 - i, bit);
    else if (i < 9) setFixed(8, 15 - i, bit);
    else setFixed(8, 14 - i, bit);
  }

  // Place data bits with mask 0 ((r + c) % 2 === 0)
  const allBits: number[] = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = SIZE - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < SIZE; step++) {
      const row = upward ? SIZE - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[row][c]) {
          const rawBit = bitIdx < allBits.length ? allBits[bitIdx++] === 1 : false;
          const masked = (row + c) % 2 === 0 ? !rawBit : rawBit;
          modules[row][c] = masked;
        }
      }
    }
    upward = !upward;
  }

  return modules.map((row) => row.map((v) => Boolean(v)));
}

export function buildCanonicalVerificationUrl(
  verificationCode: string,
  baseUrl?: string
): string {
  const origin = (
    baseUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://renacermusicacademy.com"
  ).replace(/\/+$/, "");
  return `${origin}/verify/${encodeURIComponent(verificationCode.trim().toUpperCase())}`;
}
